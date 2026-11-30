import datetime
import hashlib
import io
from unittest.mock import Mock

import pytest
from django.core.management.base import CommandError
from django.utils import timezone

from scripts.backup_db import Command


class StreamingBody:
    def __init__(self, value):
        self.stream = io.BytesIO(value)
        self.closed = False

    def read(self, size=-1):
        return self.stream.read(size)

    def close(self):
        self.closed = True
        self.stream.close()


def test_s3_upload_is_read_back_and_verified(tmp_path):
    payload = b"compressed database backup bytes"
    filepath = tmp_path / "tickflow_backup_20261130T120000Z.sql.gz"
    filepath.write_bytes(payload)
    body = StreamingBody(payload)
    digest = hashlib.sha256(payload).hexdigest()
    client = Mock()
    client.head_object.return_value = {
        "ContentLength": len(payload),
        "Metadata": {"sha256": digest},
    }
    client.get_object.return_value = {"Body": body}

    Command()._upload_and_verify_s3_backup(
        client, filepath, "tickflow-backups", "backups/" + filepath.name,
        {"ServerSideEncryption": "AES256"},
    )

    client.upload_file.assert_called_once()
    assert client.upload_file.call_args.kwargs["ExtraArgs"]["Metadata"]["sha256"] == digest
    client.head_object.assert_called_once_with(
        Bucket="tickflow-backups", Key="backups/" + filepath.name
    )
    client.get_object.assert_called_once_with(
        Bucket="tickflow-backups", Key="backups/" + filepath.name
    )
    assert body.closed is True


@pytest.mark.parametrize(
    "head",
    [
        {"ContentLength": 1, "Metadata": {"sha256": "wrong"}},
        {"ContentLength": 1000, "Metadata": {"sha256": "wrong"}},
    ],
)
def test_s3_upload_verification_fails_closed_on_head_mismatch(tmp_path, head):
    filepath = tmp_path / "backup.sql.gz"
    filepath.write_bytes(b"backup")
    client = Mock()
    client.head_object.return_value = head

    with pytest.raises(CommandError, match="does not match"):
        Command()._upload_and_verify_s3_backup(
            client, filepath, "bucket", "backups/" + filepath.name, {}
        )

    client.get_object.assert_not_called()


def test_s3_upload_verification_fails_closed_on_readback_corruption(tmp_path):
    filepath = tmp_path / "backup.sql.gz"
    filepath.write_bytes(b"original backup")
    client = Mock()
    client.head_object.return_value = {
        "ContentLength": len(b"original backup"),
        "Metadata": {"sha256": hashlib.sha256(b"original backup").hexdigest()},
    }
    body = StreamingBody(b"corrupted backup")
    client.get_object.return_value = {"Body": body}

    with pytest.raises(CommandError, match="SHA-256 integrity check"):
        Command()._upload_and_verify_s3_backup(
            client, filepath, "bucket", "backups/" + filepath.name, {}
        )

    assert body.closed is True


@pytest.mark.parametrize(
    "key,prefix,expected",
    [
        ("backups/tickflow_backup_20261130T120000Z.sql.gz", "backups/", True),
        ("backups/diagnostics/old.txt", "backups/", False),
        ("backups/other_backup_20261130T120000Z.sql.gz", "backups/", False),
        ("backups/tickflow_backup_latest.sql.gz", "backups/", False),
        ("other/tickflow_backup_20261130T120000Z.sql.gz", "backups/", False),
        ("backups/nested/tickflow_backup_20261130T120000Z.sql.gz", "backups/", False),
        ("tickflow_backup_20261130T120000Z.sql.gz", "", True),
    ],
)
def test_only_exact_generated_backup_keys_are_retention_candidates(key, prefix, expected):
    assert Command._is_backup_object_key(key, prefix) is expected


def test_versioned_s3_retention_only_deletes_expired_backup_versions():
    old = timezone.now() - datetime.timedelta(days=45)
    client = Mock()
    paginator = Mock()
    paginator.paginate.return_value = [{
        "Versions": [
            {"Key": "backups/tickflow_backup_20261001T120000Z.sql.gz", "VersionId": "old-backup", "LastModified": old},
            {"Key": "backups/diagnostics/old.txt", "VersionId": "diagnostic", "LastModified": old},
            {"Key": "backups/tickflow_backup_20261130T120000Z.sql.gz", "VersionId": "new-backup", "LastModified": timezone.now()},
        ],
        "DeleteMarkers": [
            {"Key": "backups/other-object.txt", "VersionId": "marker", "LastModified": old},
        ],
    }]
    client.get_bucket_versioning.return_value = {"Status": "Enabled"}
    client.get_paginator.return_value = paginator
    client.delete_objects.return_value = {"Errors": []}

    Command()._delete_expired_s3_backups(client, "bucket", "backups/", 30)

    client.delete_objects.assert_called_once_with(
        Bucket="bucket",
        Delete={
            "Objects": [{
                "Key": "backups/tickflow_backup_20261001T120000Z.sql.gz",
                "VersionId": "old-backup",
            }],
            "Quiet": True,
        },
    )
