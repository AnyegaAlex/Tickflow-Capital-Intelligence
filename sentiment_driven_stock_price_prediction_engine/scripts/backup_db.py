"""Database backup implementation used by the backup_db management command."""

import datetime
import gzip
import hashlib
import logging
import os
import re
import shutil
import subprocess
import tempfile
import zlib
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone
import dj_database_url

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = 'Create a PostgreSQL backup and enforce local/S3 retention'

    def add_arguments(self, parser):
        parser.add_argument('--local', action='store_true',
                            help='Keep the backup locally and do not upload it to S3')
        parser.add_argument('--retention-days', type=int, default=None,
                            help='Override BACKUP_RETENTION_DAYS (default: 30)')

    def handle(self, *args, **options):
        retention_days = options['retention_days']
        if retention_days is None:
            retention_days = int(os.getenv('BACKUP_RETENTION_DAYS', '30'))
        if retention_days < 1 or retention_days > 3650:
            raise CommandError('--retention-days must be between 1 and 3650')

        local_only = options['local']
        bucket = os.getenv('BACKUP_S3_BUCKET', '').strip()
        if not local_only and not bucket:
            raise CommandError(
                'BACKUP_S3_BUCKET is required for a cloud backup. Use --local only for an intentional local backup.'
            )

        backup_dir = Path(settings.BASE_DIR) / 'backups'
        backup_dir.mkdir(parents=True, exist_ok=True, mode=0o700)
        os.chmod(backup_dir, 0o700)
        timestamp = timezone.now().astimezone(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
        filename = f'tickflow_backup_{timestamp}.sql.gz'
        filepath = backup_dir / filename

        try:
            self._create_postgres_dump(filepath)
            self.stdout.write(f'Backup created: {filename}')

            if not local_only:
                client = self._get_s3_client()
                prefix = os.getenv('BACKUP_S3_PREFIX', 'backups/').strip('/')
                prefix = f'{prefix}/' if prefix else ''
                key = f'{prefix}{filename}'
                sse = os.getenv('BACKUP_S3_SERVER_SIDE_ENCRYPTION', 'AES256').strip()
                if sse not in ('AES256', 'aws:kms'):
                    raise CommandError('BACKUP_S3_SERVER_SIDE_ENCRYPTION must be AES256 or aws:kms.')
                extra_args = {'ServerSideEncryption': sse}
                if sse == 'aws:kms':
                    kms_key_id = os.getenv('BACKUP_S3_KMS_KEY_ID', '').strip()
                    if not kms_key_id:
                        raise CommandError('BACKUP_S3_KMS_KEY_ID is required when using aws:kms.')
                    extra_args['SSEKMSKeyId'] = kms_key_id
                self._upload_and_verify_s3_backup(
                    client=client,
                    filepath=filepath,
                    bucket=bucket,
                    key=key,
                    extra_args=extra_args,
                )
                logger.info('Database backup uploaded and integrity-verified in object storage.')
                self._delete_expired_s3_backups(client, bucket, prefix, retention_days)

            self._delete_expired_local_backups(backup_dir, retention_days)
            self.stdout.write(self.style.SUCCESS('Backup and retention completed.'))
        except CommandError:
            raise
        except Exception as exc:
            logger.error('Database backup failed (%s)', type(exc).__name__, exc_info=True)
            raise CommandError('Database backup or retention failed; inspect service logs.') from exc

    def _create_postgres_dump(self, filepath: Path):
        backup_database_url = os.getenv('BACKUP_DATABASE_URL', '').strip()
        if backup_database_url:
            db = dj_database_url.parse(
                backup_database_url,
                conn_max_age=0,
                ssl_require=True,
            )
        else:
            db = settings.DATABASES['default']

        if not db.get('ENGINE', '').endswith('postgresql'):
            raise CommandError('Database backups require PostgreSQL; the configured database is not PostgreSQL.')

        host = db.get('HOST')
        name = db.get('NAME')
        user = db.get('USER')
        if not host or not name or not user:
            raise CommandError('PostgreSQL host, database name and user must be configured.')
        if 'pooler' in str(host).lower():
            raise CommandError(
                'The backup connection points to a pooled PostgreSQL endpoint. '
                'Set BACKUP_DATABASE_URL to the provider direct connection string for pg_dump.'
            )

        command = [
            'pg_dump',
            '--host', str(host),
            '--port', str(db.get('PORT') or 5432),
            '--username', str(user),
            '--dbname', str(name),
            '--no-owner',
            '--no-privileges',
            '--format=plain',
        ]
        env = os.environ.copy()
        if db.get('PASSWORD'):
            env['PGPASSWORD'] = str(db['PASSWORD'])
        env['PGSSLMODE'] = str(db.get('OPTIONS', {}).get('sslmode', 'require'))
        env.setdefault('PGCONNECT_TIMEOUT', '10')

        try:
            # subprocess must write to a pipe, not directly to the gzip file
            # descriptor. Passing a gzip wrapper as subprocess stdout bypasses
            # its compression layer and produces plain SQL plus an empty gzip
            # trailer. Stream the pipe through Python's gzip writer instead.
            with tempfile.TemporaryFile() as stderr_output:
                with gzip.open(filepath, 'wb') as compressed_output:
                    process = subprocess.Popen(
                        command,
                        stdout=subprocess.PIPE,
                        stderr=stderr_output,
                        env=env,
                    )
                    try:
                        shutil.copyfileobj(process.stdout, compressed_output)
                        process.stdout.close()
                    except BaseException:
                        # A local write/compression failure must not leave pg_dump
                        # running or an unreaped child process behind.
                        try:
                            process.stdout.close()
                        finally:
                            self._terminate_and_reap(process)
                        raise
                    returncode = process.wait()

                if returncode != 0:
                    raise CommandError(
                        f'pg_dump exited with status {returncode}; no usable backup was produced.'
                    )

            os.chmod(filepath, 0o600)
            self._verify_gzip_backup(filepath)
        except FileNotFoundError as exc:
            filepath.unlink(missing_ok=True)
            raise CommandError('pg_dump is not installed in this runtime image.') from exc
        except Exception:
            filepath.unlink(missing_ok=True)
            raise

    @staticmethod
    def _terminate_and_reap(process):
        """Stop a still-running pg_dump and always wait for its process handle."""
        try:
            if process.poll() is None:
                process.terminate()
        except Exception:
            # If polling or graceful termination fails, force-stop before reaping.
            process.kill()

        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()

    @staticmethod
    def _verify_gzip_backup(filepath: Path):
        """Read the complete gzip stream so truncation and CRC errors fail closed."""
        try:
            with gzip.open(filepath, 'rb') as backup:
                while backup.read(1024 * 1024):
                    pass
        except (OSError, EOFError, zlib.error) as exc:
            raise CommandError(
                'Generated database backup failed gzip integrity verification.'
            ) from exc

    @staticmethod
    def _get_s3_client():
        try:
            import boto3
        except ImportError as exc:
            raise CommandError('boto3 is required for S3 backups; install the declared runtime dependency.') from exc

        region = os.getenv('AWS_REGION') or os.getenv('AWS_DEFAULT_REGION')
        if not region:
            raise CommandError('AWS_REGION must identify the backup bucket region.')
        return boto3.client('s3', region_name=region)

    @staticmethod
    def _sha256_file(filepath: Path) -> str:
        digest = hashlib.sha256()
        with filepath.open('rb') as source:
            for chunk in iter(lambda: source.read(1024 * 1024), b''):
                digest.update(chunk)
        return digest.hexdigest()

    def _upload_and_verify_s3_backup(self, client, filepath, bucket, key, extra_args):
        # Store a local SHA-256 in object metadata, then independently read the
        # object back and compare the complete byte stream before retention.
        expected_size = filepath.stat().st_size
        expected_sha256 = self._sha256_file(filepath)
        upload_args = dict(extra_args)
        metadata = dict(upload_args.get('Metadata', {}))
        metadata['sha256'] = expected_sha256
        upload_args['Metadata'] = metadata

        client.upload_file(str(filepath), bucket, key, ExtraArgs=upload_args)

        head = client.head_object(Bucket=bucket, Key=key)
        if head.get('ContentLength') != expected_size:
            raise CommandError('Uploaded S3 backup size does not match the local backup.')
        remote_metadata = head.get('Metadata') or {}
        if remote_metadata.get('sha256') != expected_sha256:
            raise CommandError('Uploaded S3 backup metadata checksum does not match.')

        response = client.get_object(Bucket=bucket, Key=key)
        body = response['Body']
        actual_digest = hashlib.sha256()
        actual_size = 0
        try:
            for chunk in iter(lambda: body.read(1024 * 1024), b''):
                actual_size += len(chunk)
                actual_digest.update(chunk)
        finally:
            body.close()

        if actual_size != expected_size or actual_digest.hexdigest() != expected_sha256:
            raise CommandError('Downloaded S3 backup failed its SHA-256 integrity check.')

    @staticmethod
    def _is_backup_object_key(key, prefix):
        if not isinstance(key, str):
            return False
        if prefix and not key.startswith(prefix):
            return False
        relative_key = key[len(prefix):] if prefix else key
        # Only keys generated by this command are eligible for retention.
        return re.fullmatch(r'tickflow_backup_[0-9]{8}T[0-9]{6}Z\.sql\.gz', relative_key) is not None

    def _delete_expired_s3_backups(self, client, bucket, prefix, retention_days):
        cutoff = timezone.now() - datetime.timedelta(days=retention_days)
        versioning = client.get_bucket_versioning(Bucket=bucket).get('Status')
        expired = []

        if versioning in ('Enabled', 'Suspended'):
            paginator = client.get_paginator('list_object_versions')
            for page in paginator.paginate(Bucket=bucket, Prefix=prefix):
                for item in page.get('Versions', []) + page.get('DeleteMarkers', []):
                    if (
                        self._is_backup_object_key(item.get('Key'), prefix)
                        and item.get('LastModified')
                        and item['LastModified'] < cutoff
                    ):
                        expired.append({'Key': item['Key'], 'VersionId': item['VersionId']})
        else:
            paginator = client.get_paginator('list_objects_v2')
            for page in paginator.paginate(Bucket=bucket, Prefix=prefix):
                for item in page.get('Contents', []):
                    if (
                        self._is_backup_object_key(item.get('Key'), prefix)
                        and item.get('LastModified')
                        and item['LastModified'] < cutoff
                    ):
                        expired.append({'Key': item['Key']})

        for offset in range(0, len(expired), 1000):
            response = client.delete_objects(
                Bucket=bucket,
                Delete={'Objects': expired[offset:offset + 1000], 'Quiet': True},
            )
            if response.get('Errors'):
                raise CommandError('S3 reported one or more errors while expiring old backup objects.')

        if expired:
            logger.info('Expired %s backup object/version(s) from the configured S3 prefix.', len(expired))

    @staticmethod
    def _delete_expired_local_backups(backup_dir: Path, retention_days: int):
        cutoff = timezone.now() - datetime.timedelta(days=retention_days)
        for path in backup_dir.glob('tickflow_backup_*.sql.gz'):
            modified = datetime.datetime.fromtimestamp(path.stat().st_mtime, tz=datetime.timezone.utc)
            if modified < cutoff:
                path.unlink()
                logger.info('Expired one local database backup file.')
