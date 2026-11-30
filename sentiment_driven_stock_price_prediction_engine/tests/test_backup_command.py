import gzip
import hashlib
import io
from pathlib import Path
from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import patch

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import override_settings
from django.utils import timezone

from scripts.backup_db import Command


POSTGRES_SETTINGS = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': 'tickflow',
        'USER': 'tickflow_user',
        'PASSWORD': 'test-db-password',
        'HOST': 'ep-example.ap-southeast-1.aws.neon.tech',
        'PORT': '5432',
        'OPTIONS': {'sslmode': 'require'},
    }
}


def _fake_pg_dump(captured, payload=b'-- PostgreSQL database dump\nSELECT 1;\n', returncode=0):
    def popen(command, stdout, stderr, env):
        captured['command'] = command
        captured['env'] = env
        captured['stdout'] = stdout
        return SimpleNamespace(stdout=io.BytesIO(payload), wait=lambda: returncode)
    return popen


@pytest.mark.django_db
def test_local_backup_uses_configured_database_host_and_is_gzipped(tmp_path):
    captured = {}
    with override_settings(BASE_DIR=tmp_path, DATABASES=POSTGRES_SETTINGS):
        with patch('scripts.backup_db.subprocess.Popen', side_effect=_fake_pg_dump(captured)):
            call_command('backup_db', '--local')

    backups = list((tmp_path / 'backups').glob('tickflow_backup_*.sql.gz'))
    assert len(backups) == 1
    with gzip.open(backups[0], 'rb') as backup:
        restored_bytes = backup.read()
    assert b'PostgreSQL database dump' in restored_bytes
    assert restored_bytes.startswith(b'-- PostgreSQL')
    assert captured['stdout'] == -1  # subprocess.PIPE
    command = captured['command']
    assert command[command.index('--host') + 1] == POSTGRES_SETTINGS['default']['HOST']
    assert command[command.index('--port') + 1] == '5432'
    assert captured['env']['PGPASSWORD'] == 'test-db-password'
    assert captured['env']['PGSSLMODE'] == 'require'


@pytest.mark.django_db
def test_failed_pg_dump_removes_partial_compressed_backup(tmp_path):
    captured = {}
    with override_settings(BASE_DIR=tmp_path, DATABASES=POSTGRES_SETTINGS):
        with patch(
            'scripts.backup_db.subprocess.Popen',
            side_effect=_fake_pg_dump(captured, returncode=1),
        ):
            with pytest.raises(CommandError, match='pg_dump exited with status 1'):
                call_command('backup_db', '--local')

    assert list((tmp_path / 'backups').glob('tickflow_backup_*.sql.gz')) == []


@pytest.mark.django_db
def test_streaming_failure_terminates_and_reaps_pg_dump(tmp_path):
    captured = {}

    class FakeProcess:
        def __init__(self):
            self.stdout = io.BytesIO(b'partial dump')
            self.terminated = False
            self.waited = False
        def poll(self):
            return None if not self.terminated else 1
        def terminate(self):
            self.terminated = True
        def kill(self):
            self.terminated = True
        def wait(self, timeout=None):
            self.waited = True
            return 1

    process = FakeProcess()
    with override_settings(BASE_DIR=tmp_path, DATABASES=POSTGRES_SETTINGS):
        with patch('scripts.backup_db.subprocess.Popen', return_value=process):
            with patch('scripts.backup_db.shutil.copyfileobj', side_effect=OSError('disk full')):
                with pytest.raises(CommandError, match='Database backup or retention failed'):
                    call_command('backup_db', '--local')

    assert process.terminated is True
    assert process.waited is True
    assert list((tmp_path / 'backups').glob('tickflow_backup_*.sql.gz')) == []


def test_gzip_integrity_verification_rejects_truncated_backup(tmp_path):
    backup = tmp_path / 'truncated.sql.gz'
    backup.write_bytes(gzip.compress(b'-- PostgreSQL database dump\\nSELECT 1;\\n')[:-5])

    with pytest.raises(CommandError, match='gzip integrity verification'):
        Command._verify_gzip_backup(backup)


@pytest.mark.django_db
def test_cloud_backup_uploads_and_deletes_expired_s3_versions(tmp_path):
    now = timezone.now()
    cutoff = now - timedelta(days=30)

    class Paginator:
        def paginate(self, **kwargs):
            return [{
                'Versions': [
                    {'Key': f"backups/tickflow_backup_{(cutoff - timedelta(days=1)).strftime('%Y%m%dT%H%M%SZ')}.sql.gz", 'VersionId': 'old-v1', 'LastModified': cutoff - timedelta(hours=1)},
                    {'Key': f"backups/tickflow_backup_{now.strftime('%Y%m%dT%H%M%SZ')}.sql.gz", 'VersionId': 'new-v1', 'LastModified': now},
                ],
                'DeleteMarkers': [],
            }]

    class FakeS3:
        def __init__(self):
            self.uploads = []
            self.deletions = []
            self.uploaded_path = None
            self.uploaded_metadata = {}
        def upload_file(self, path, bucket, key, ExtraArgs=None):
            self.uploads.append((path, bucket, key, ExtraArgs))
            self.uploaded_path = path
            self.uploaded_metadata = (ExtraArgs or {}).get('Metadata', {})
        def head_object(self, **kwargs):
            from pathlib import Path
            return {
                'ContentLength': Path(self.uploaded_path).stat().st_size,
                'Metadata': self.uploaded_metadata,
            }
        def get_object(self, **kwargs):
            from pathlib import Path
            return {'Body': io.BytesIO(Path(self.uploaded_path).read_bytes())}
        def get_bucket_versioning(self, **kwargs):
            return {'Status': 'Enabled'}
        def get_paginator(self, name):
            assert name == 'list_object_versions'
            return Paginator()
        def delete_objects(self, **kwargs):
            self.deletions.append(kwargs)
            return {'Deleted': kwargs['Delete']['Objects']}

    fake_s3 = FakeS3()
    captured = {}
    with override_settings(BASE_DIR=tmp_path, DATABASES=POSTGRES_SETTINGS):
        with patch('scripts.backup_db.subprocess.Popen', side_effect=_fake_pg_dump(captured)):
            with patch.object(Command, '_get_s3_client', return_value=fake_s3):
                with patch.dict('os.environ', {
                    'BACKUP_S3_BUCKET': 'tickflow-private-backups',
                    'BACKUP_S3_PREFIX': 'backups/',
                    'BACKUP_RETENTION_DAYS': '30',
                }, clear=False):
                    call_command('backup_db')

    assert len(fake_s3.uploads) == 1
    assert fake_s3.uploads[0][1] == 'tickflow-private-backups'
    assert fake_s3.uploads[0][2].startswith('backups/tickflow_backup_')
    extra_args = fake_s3.uploads[0][3]
    assert extra_args['ServerSideEncryption'] == 'AES256'
    assert extra_args['Metadata']['sha256'] == hashlib.sha256(
        Path(fake_s3.uploads[0][0]).read_bytes()
    ).hexdigest()
    assert fake_s3.deletions[0]['Delete']['Objects'] == [
        {'Key': f"backups/tickflow_backup_{(cutoff - timedelta(days=1)).strftime('%Y%m%dT%H%M%SZ')}.sql.gz", 'VersionId': 'old-v1'}
    ]


@pytest.mark.django_db
def test_backup_prefers_direct_backup_database_url(tmp_path):
    captured = {}
    direct_url = 'postgresql://backup_user:backup_password@ep-example.ap-southeast-1.aws.neon.tech/tickflow?sslmode=require'
    with override_settings(BASE_DIR=tmp_path, DATABASES=POSTGRES_SETTINGS):
        with patch('scripts.backup_db.subprocess.Popen', side_effect=_fake_pg_dump(captured)):
            with patch.dict('os.environ', {'BACKUP_DATABASE_URL': direct_url}, clear=False):
                call_command('backup_db', '--local')

    command = captured['command']
    assert command[command.index('--host') + 1] == 'ep-example.ap-southeast-1.aws.neon.tech'
    assert command[command.index('--username') + 1] == 'backup_user'
    assert captured['env']['PGPASSWORD'] == 'backup_password'


@pytest.mark.django_db
def test_backup_rejects_neon_pooler_connection(tmp_path):
    pooled = {
        'default': {
            **POSTGRES_SETTINGS['default'],
            'HOST': 'ep-example-pooler.ap-southeast-1.aws.neon.tech',
        }
    }
    with override_settings(BASE_DIR=tmp_path, DATABASES=pooled):
        with patch('scripts.backup_db.subprocess.Popen') as run:
            with pytest.raises(CommandError, match='pooled'):
                call_command('backup_db', '--local')
            run.assert_not_called()


@pytest.mark.django_db
def test_cloud_backup_requires_bucket_before_running_pg_dump(tmp_path):
    with override_settings(BASE_DIR=tmp_path, DATABASES=POSTGRES_SETTINGS):
        with patch('scripts.backup_db.subprocess.Popen') as run:
            with patch.dict('os.environ', {'BACKUP_S3_BUCKET': ''}, clear=False):
                with pytest.raises(CommandError, match='BACKUP_S3_BUCKET'):
                    call_command('backup_db')
            run.assert_not_called()


@pytest.mark.django_db
def test_backup_rejects_non_postgresql_database(tmp_path):
    with override_settings(BASE_DIR=tmp_path, DATABASES={
        'default': {'ENGINE': 'django.db.backends.sqlite3', 'NAME': str(tmp_path / 'db.sqlite3')}
    }):
        with pytest.raises(CommandError, match='require PostgreSQL'):
            call_command('backup_db', '--local')
