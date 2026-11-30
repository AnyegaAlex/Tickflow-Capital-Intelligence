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
