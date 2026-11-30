# news/management/commands/fetch_news.py
import logging

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from news.models import StockSymbol
from news.services import IngestionService, ProviderManager

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = "Fetch news articles, analyze sentiment, and save them to the database"

    def add_arguments(self, parser):
        parser.add_argument('--symbol', type=str, help='Specific symbol to fetch (e.g. AAPL)')

    def handle(self, *args, **options):
        if not getattr(settings, 'NEWS_INGESTION_ENABLED', False):
            self.stdout.write(self.style.WARNING(
                'News ingestion is disabled (NEWS_INGESTION_ENABLED is not set). No provider calls made.'
            ))
            return

        symbol_arg = options.get('symbol')
        if symbol_arg is not None and not symbol_arg.strip():
            raise CommandError('--symbol cannot be blank')

        symbols = (
            [symbol_arg.strip().upper()]
            if symbol_arg and symbol_arg.strip()
            else list(StockSymbol.objects.filter(is_active=True).values_list('symbol', flat=True))
        )
        if not symbols:
            self.stdout.write(self.style.WARNING('No active symbols found in DB.'))
            return

        manager = ProviderManager()
        totals = {'symbols': 0, 'new': 0, 'duplicates': 0, 'empty': 0, 'failed': 0}

        for symbol in symbols:
            totals['symbols'] += 1
            self.stdout.write(f'Processing {symbol}...')
            try:
                raw_articles = manager.fetch(symbol)
                provider_failures = list(getattr(manager, 'last_failures', []))
                if not raw_articles:
                    if provider_failures:
                        totals['failed'] += 1
                        logger.error('News providers failed for symbol=%s providers=%s', symbol, ','.join(provider_failures))
                        self.stderr.write(self.style.ERROR(
                            f'  -> {symbol}: all provider attempts failed ({len(provider_failures)} provider failure(s)).'
                        ))
                    else:
                        totals['empty'] += 1
                        self.stdout.write(self.style.WARNING(f'  -> {symbol}: providers returned no articles.'))
                    continue

                new_count, duplicate_count = IngestionService.process_and_save(symbol, raw_articles)
                totals['new'] += new_count
                totals['duplicates'] += duplicate_count
                self.stdout.write(self.style.SUCCESS(
                    f'  -> {symbol}: {new_count} new, {duplicate_count} duplicates.'
                ))
                if provider_failures:
                    logger.warning('News fallback succeeded with provider failures for symbol=%s providers=%s', symbol, ','.join(provider_failures))
            except Exception as exc:
                totals['failed'] += 1
                logger.exception('News pipeline failed for symbol=%s', symbol)
                self.stderr.write(self.style.ERROR(f'  -> {symbol}: processing failed ({type(exc).__name__}).'))

        summary = (
            f"News fetch complete: symbols={totals['symbols']}, new={totals['new']}, "
            f"duplicates={totals['duplicates']}, empty={totals['empty']}, failed={totals['failed']}."
        )
        if totals['failed']:
            logger.error(summary)
            raise CommandError(summary)

        logger.info(summary)
        self.stdout.write(self.style.SUCCESS(summary))
