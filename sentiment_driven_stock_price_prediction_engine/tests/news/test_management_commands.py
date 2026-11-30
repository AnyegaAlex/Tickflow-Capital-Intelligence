from datetime import timedelta
from io import StringIO
from unittest.mock import patch

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.utils import timezone

from news.models import ProcessedNews
from news.services.providers import ProviderManager
from tests.factories import ProcessedNewsFactory


@pytest.mark.django_db
class TestFetchNewsCommand:
    def test_disabled_ingestion_does_not_construct_provider(self, settings):
        settings.NEWS_INGESTION_ENABLED = False
        with patch('news.management.commands.fetch_news.ProviderManager') as provider:
            output = StringIO()
            call_command('fetch_news', stdout=output)
        provider.assert_not_called()
        assert 'disabled' in output.getvalue().lower()

    def test_blank_symbol_is_rejected(self, settings):
        settings.NEWS_INGESTION_ENABLED = True
        with pytest.raises(CommandError, match='cannot be blank'):
            call_command('fetch_news', symbol='   ')

    def test_empty_provider_response_is_not_a_failure(self, settings):
        settings.NEWS_INGESTION_ENABLED = True
        with patch('news.management.commands.fetch_news.ProviderManager') as provider:
            provider.return_value.fetch.return_value = []
            provider.return_value.last_failures = []
            output = StringIO()
            call_command('fetch_news', symbol='AAPL', stdout=output)
        assert 'empty=1' in output.getvalue()
        assert 'failed=0' in output.getvalue()

    def test_provider_failures_raise_command_error(self, settings):
        settings.NEWS_INGESTION_ENABLED = True
        with patch('news.management.commands.fetch_news.ProviderManager') as provider:
            provider.return_value.fetch.return_value = []
            provider.return_value.last_failures = ['Finnhub', 'RapidAPI']
            with pytest.raises(CommandError, match='failed=1'):
                call_command('fetch_news', symbol='AAPL', stdout=StringIO(), stderr=StringIO())

    def test_provider_manager_exposes_failed_provider_names(self):
        manager = ProviderManager()
        with patch.object(manager, '_fetch_finnhub', side_effect=RuntimeError('provider down')), patch.object(
            manager, '_fetch_yahoo_rapidapi', return_value=[]
        ), patch.object(manager, '_fetch_alpha_vantage', return_value=[]):
            assert manager.fetch('AAPL') == []
        assert manager.last_failures == ['Finnhub']

    def test_ingestion_failure_raises_command_error(self, settings):
        settings.NEWS_INGESTION_ENABLED = True
        with patch('news.management.commands.fetch_news.ProviderManager') as provider, patch(
            'news.management.commands.fetch_news.IngestionService.process_and_save',
            side_effect=RuntimeError('database unavailable'),
        ):
            provider.return_value.fetch.return_value = [{'title': 'A headline'}]
            provider.return_value.last_failures = []
            with pytest.raises(CommandError, match='failed=1'):
                call_command('fetch_news', symbol='AAPL', stdout=StringIO(), stderr=StringIO())


@pytest.mark.django_db
class TestPruneNewsCommand:
    def test_dry_run_does_not_delete_old_articles(self):
        old = ProcessedNewsFactory(published_at=timezone.now() - timedelta(days=30))
        output = StringIO()
        call_command('prune_news', '--dry-run', stdout=output)
        assert ProcessedNews.objects.filter(pk=old.pk).exists()
        assert 'would be deleted' in output.getvalue()

    def test_prune_deletes_old_articles_and_keeps_recent(self):
        old = ProcessedNewsFactory(published_at=timezone.now() - timedelta(days=30))
        recent = ProcessedNewsFactory(published_at=timezone.now() - timedelta(days=2))
        call_command('prune_news', stdout=StringIO())
        assert not ProcessedNews.objects.filter(pk=old.pk).exists()
        assert ProcessedNews.objects.filter(pk=recent.pk).exists()

    @pytest.mark.parametrize('days', [0, -1, 3651])
    def test_prune_rejects_unsafe_retention_period(self, days):
        with pytest.raises(CommandError, match='between 1 and 3650'):
            call_command('prune_news', days=days)

    def test_prune_database_delete_failure_is_nonzero(self, monkeypatch):
        old = ProcessedNewsFactory(published_at=timezone.now() - timedelta(days=30))
        queryset = ProcessedNews.objects.filter(pk=old.pk)
        monkeypatch.setattr(queryset, 'delete', lambda: (_ for _ in ()).throw(RuntimeError('db failure')))
        with patch('news.management.commands.prune_news.ProcessedNews.objects.filter', return_value=queryset):
            with pytest.raises(CommandError, match='deletion failed'):
                call_command('prune_news', stdout=StringIO(), stderr=StringIO())


@pytest.mark.django_db
def test_clean_duplicates_reports_clean_database():
    ProcessedNewsFactory()
    output = StringIO()
    call_command('clean_duplicates', stdout=output)
    assert 'No duplicate news articles' in output.getvalue()
