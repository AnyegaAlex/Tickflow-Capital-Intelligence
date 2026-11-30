# GitHub Actions scheduler and feature gates

All scheduler controls below are GitHub repository **Actions variables**, not secrets. A missing variable, empty value, or value other than the exact string `true` leaves its job skipped. `NEWS_INGESTION_APPROVED` and `PREDICTION_GENERATION_APPROVED` are new, explicit approval switches, so any pre-existing operational variables cannot independently activate those jobs. `workflow_dispatch` does not bypass a job gate. Do not set these variables until the named approval/review is complete.

| Workflow | Cadence | Required repository variable | Purpose / approval boundary |
|---|---|---|---|
| `data_pipeline.yml` | Every 30 minutes | `NEWS_INGESTION_APPROVED=true` | Provider news ingestion. Keep off until provider licensing, permitted use, and ingestion approval are confirmed. After the approval variable is enabled, the workflow explicitly passes `NEWS_INGESTION_ENABLED=true` to Django. |
| `db_maintenance.yml` | Sunday 00:00 UTC | `NEWS_RETENTION_ENABLED=true` | Deletes old news via `prune_news`. Separate approval from ingestion; keep off until retention policy and backup/restore controls are approved. |
| `prediction_pipeline.yml` | Every 2 hours | Both `PREDICTION_PIPELINE_ENABLED=true` and `PREDICTION_GENERATION_APPROVED=true` | Resolves and generates price-derived predictions. Keep both off until provider terms, datasets, model/output storage, and generation approval are confirmed. `PREDICTION_GENERATION_ENABLED=true` is passed to Django only after both workflow-level approval variables are enabled. |
| `prediction_pruning.yml` | Every 2 hours | `PREDICTION_PRUNING_ENABLED=true` | Independently prunes prediction history. Does not require generation to run and does not run generation. Keep off until retention policy and pruning approval are confirmed. |

## Safety properties

- Scheduled jobs have `contents: read` only, explicit timeouts, and per-workflow/ref concurrency groups. Scheduled jobs are not cancelled mid-run by a newer run.
- Third-party actions use full commit-SHA references. Local composite actions remain repository-relative.
- Checkout does not persist the repository token credentials.
- Prediction generation and prediction pruning are separate workflows with independent gates.
- News ingestion and news retention are separate gates. The Django news ingestion setting also defaults to false when not supplied.
- The daily backup/retention orchestrator is intentionally not scheduled here. Do not schedule destructive account/audit retention until the backup S3 configuration and isolated restore drill are verified and the backup-retention change is approved.

## Enabling policy

Do not set any of the variables as part of this PR. An authorized project owner should change one variable at a time after the corresponding review, then verify the first manually dispatched run and its logs before relying on its cron schedule. Prediction generation requires the existing pipeline switch plus the new approval switch; pruning remains independently controlled.
