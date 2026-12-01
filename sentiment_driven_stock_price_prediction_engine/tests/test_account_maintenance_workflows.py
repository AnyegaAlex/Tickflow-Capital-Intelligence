from pathlib import Path
import re


WORKFLOWS = Path(__file__).resolve().parents[2] / ".github" / "workflows"


def _workflow(name):
    return (WORKFLOWS / name).read_text()


def test_daily_maintenance_is_off_until_backup_restore_and_approval():
    workflow = _workflow("daily_maintenance.yml")
    assert '"15 23 * * *"' in workflow
    assert "vars.DAILY_MAINTENANCE_APPROVED == 'true'" in workflow
    assert "vars.BACKUP_RESTORE_VERIFIED == 'true'" in workflow
    assert "python manage.py run_daily_maintenance" in workflow
    assert "Verify backup-first maintenance implementation" in workflow
    assert '("backup_db", "run_retention_maintenance")' in workflow
    assert "BACKUP_DATABASE_URL: ${{ secrets.BACKUP_DATABASE_URL }}" in workflow
    assert "BACKUP_S3_BUCKET: ${{ secrets.BACKUP_S3_BUCKET }}" in workflow
    assert "postgresql-client" in workflow
    assert "boto3" in workflow


def test_account_security_cleanup_has_separate_daily_times_and_one_approval_gate():
    workflow = _workflow("account_security_cleanup.yml")
    assert '"30 23 * * *"' in workflow
    assert '"0 0 * * *"' in workflow
    assert "github.event.schedule == '30 23 * * *'" in workflow
    assert "github.event.schedule == '0 0 * * *'" in workflow
    assert "vars.ACCOUNT_SECURITY_CLEANUP_APPROVED == 'true'" in workflow
    assert "python manage.py cleanup_sessions --token-retention-days 30" in workflow
    assert "python manage.py cleanup_api_keys" in workflow


def test_unverified_user_deletion_is_not_scheduled_in_any_workflow():
    assert all(
        "delete_unverified_users" not in path.read_text()
        for path in WORKFLOWS.glob("*.yml")
    )


def test_new_maintenance_workflows_have_least_privilege_and_serialization():
    for name in ("daily_maintenance.yml", "account_security_cleanup.yml"):
        workflow = _workflow(name)
        assert "permissions:\n  contents: read" in workflow
        assert "concurrency:" in workflow
        assert "cancel-in-progress: false" in workflow
        assert re.search(r"timeout-minutes:\s*\d+", workflow)
        assert "persist-credentials: false" in workflow


def test_external_actions_in_new_maintenance_workflows_are_sha_pinned():
    for name in ("daily_maintenance.yml", "account_security_cleanup.yml"):
        for line in _workflow(name).splitlines():
            if "uses:" not in line:
                continue
            action_ref = line.split("uses:", 1)[1].strip().split()[0]
            assert re.search(r"@[0-9a-f]{40}$", action_ref), action_ref


def test_daily_backup_configuration_has_safe_defaults_and_explicit_region():
    workflow = _workflow("daily_maintenance.yml")
    assert "vars.BACKUP_S3_PREFIX || 'backups/'" in workflow
    assert "vars.BACKUP_RETENTION_DAYS || '30'" in workflow
    assert "vars.BACKUP_S3_SERVER_SIDE_ENCRYPTION || 'AES256'" in workflow
    assert "AWS_REGION: ${{ vars.AWS_REGION }}" in workflow
    assert "AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}" in workflow
    assert "AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}" in workflow
