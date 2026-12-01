# Account maintenance schedules

These GitHub Actions workflows define schedules only. They do not create or enable repository variables or secrets. Missing approval variables keep all jobs skipped, including manually dispatched runs.

| Workflow | Schedule | Gate | Work performed |
|---|---|---|---|
| `daily_maintenance.yml` | Daily at 02:15 East Africa Time (23:15 UTC) | `DAILY_MAINTENANCE_APPROVED=true` and `BACKUP_RESTORE_VERIFIED=true` | Runs `run_daily_maintenance`: backup first, then scheduled-account purge and audit-log retention. |
| `account_security_cleanup.yml` | Sessions/JWTs 02:30 EAT (23:30 UTC); API keys 03:00 EAT (00:00 UTC) | `ACCOUNT_SECURITY_CLEANUP_APPROVED=true` | Removes expired Django sessions and blacklisted JWTs older than 30 days; deactivates expired API keys. |

## Daily backup and retention prerequisites

Do not set either daily-maintenance gate until all of these are true:

1. PR 2's backup-first, fail-closed change is merged into `master`.
2. The production S3 bucket, region, prefix, encryption policy, credentials/role, and bucket permissions are verified.
3. A real production backup is downloaded and restored into a disposable, isolated PostgreSQL database.
4. The restored schema, table counts, and selected integrity checks pass.

The workflow also performs a source-level preflight check and refuses to run unless the orchestrator's task order is exactly `backup_db` followed by `run_retention_maintenance`. This prevents accidental activation against the pre-PR-2 implementation even if an approval variable is set prematurely.

The workflow requires these repository Actions variables:

- `DAILY_MAINTENANCE_APPROVED`
- `BACKUP_RESTORE_VERIFIED`
- `AWS_REGION`
- `BACKUP_S3_PREFIX` (defaults to `backups/`)
- `BACKUP_RETENTION_DAYS` (defaults to `30`)
- `BACKUP_S3_SERVER_SIDE_ENCRYPTION` (defaults to `AES256`)

And these repository Actions secrets:

- `DATABASE_URL`
- `BACKUP_DATABASE_URL` (direct, non-pooler PostgreSQL endpoint for `pg_dump`)
- `BACKUP_S3_BUCKET`
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `BACKUP_S3_KMS_KEY_ID` only when SSE-KMS is used

Use a dedicated AWS identity restricted to the backup bucket and prefix. Do not use account-wide administrator credentials. The workflow installs `postgresql-client` for `pg_dump` and `boto3` for S3 upload.

## Account-security cleanup

`ACCOUNT_SECURITY_CLEANUP_APPROVED` is the only schedule gate for the two account-security jobs. The jobs require `DATABASE_URL` and run the existing commands:

- `cleanup_sessions --token-retention-days 30`
- `cleanup_api_keys`

The schedule does not call `delete_unverified_users`, `purge_scheduled_accounts`, or any other account-deletion command. `delete_unverified_users` remains unscheduled until its retention policy is explicitly approved.

## Workflow safety

Both workflows use `contents: read`, per-workflow concurrency groups, `cancel-in-progress: false`, explicit job timeouts, full-SHA action pins, and checkout with credential persistence disabled. No production schedules or repository secrets/variables are enabled by this change. An authorized owner must review and set the relevant gate only after the applicable prerequisites are met.
