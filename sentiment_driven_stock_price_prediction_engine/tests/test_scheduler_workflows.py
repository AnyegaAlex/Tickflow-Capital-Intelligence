from pathlib import Path
import re


WORKFLOWS = Path(__file__).resolve().parents[2] / ".github" / "workflows"


def _workflow(name):
    return (WORKFLOWS / name).read_text()


def test_news_ingestion_requires_explicit_approval_and_app_gate():
    workflow = _workflow("data_pipeline.yml")
    assert "vars.NEWS_INGESTION_APPROVED == 'true'" in workflow
    assert 'NEWS_INGESTION_ENABLED: "true"' in workflow
    assert "permissions:\n  contents: read" in workflow


def test_news_retention_has_an_independent_off_by_default_gate():
    workflow = _workflow("db_maintenance.yml")
    assert "vars.NEWS_RETENTION_ENABLED == 'true'" in workflow
    assert "vars.NEWS_INGESTION_ENABLED" not in workflow


def test_prediction_generation_requires_both_explicit_gates():
    workflow = _workflow("prediction_pipeline.yml")
    assert "vars.PREDICTION_PIPELINE_ENABLED == 'true'" in workflow
    assert "vars.PREDICTION_GENERATION_APPROVED == 'true'" in workflow
    assert 'PREDICTION_GENERATION_ENABLED: "true"' in workflow
    assert "prune_predictions" not in workflow


def test_prediction_pruning_is_separate_and_independently_gated():
    workflow = _workflow("prediction_pruning.yml")
    assert "vars.PREDICTION_PRUNING_ENABLED == 'true'" in workflow
    assert "python manage.py prune_predictions --max-per-symbol 500" in workflow
    assert "generate_predictions" not in workflow


def test_scheduled_data_workflows_have_permissions_concurrency_and_timeouts():
    for name in (
        "data_pipeline.yml",
        "db_maintenance.yml",
        "prediction_pipeline.yml",
        "prediction_pruning.yml",
    ):
        workflow = _workflow(name)
        assert "permissions:\n  contents: read" in workflow
        assert "concurrency:" in workflow
        assert "cancel-in-progress: false" in workflow
        assert re.search(r"timeout-minutes:\s*\d+", workflow)


def test_external_github_actions_are_pinned_to_full_commit_shas():
    for path in WORKFLOWS.glob("*.yml"):
        for line in path.read_text().splitlines():
            if "uses:" not in line or "./.github/" in line:
                continue
            action_ref = line.split("uses:", 1)[1].strip().split()[0]
            assert re.search(r"@[0-9a-f]{40}$", action_ref), (
                f"{path.name} has an unpinned action reference: {action_ref}"
            )
