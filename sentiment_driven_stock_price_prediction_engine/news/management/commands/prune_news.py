# news/management/commands/prune_news.py
import logging
from datetime import timedelta

from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction
from django.utils import timezone

from news.models import ProcessedNews

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = "Prune old news articles and run VACUUM ANALYZE on PostgreSQL."

    def add_arguments(self, parser):
        parser.add_argument('--days', type=int, default=14,
                            help='Days of data to keep (default: 14; allowed: 1-3650)')
        parser.add_argument('--dry-run', action='store_true',
                            help='Simulate deletion without changing data')

    def handle(self, *args, **options):
        days_to_keep = options['days']
        dry_run = options['dry_run']
        if not 1 <= days_to_keep <= 3650:
            raise CommandError('--days must be between 1 and 3650')

        cutoff_date = timezone.now() - timedelta(days=days_to_keep)
        queryset = ProcessedNews.objects.filter(published_at__lt=cutoff_date)
        total_to_delete = queryset.count()
        self.stdout.write(
            f'Starting prune: keeping articles published after {cutoff_date.isoformat()} '
            f'({days_to_keep} days); eligible={total_to_delete}.'
        )

        if dry_run:
            self.stdout.write(self.style.WARNING(
                f'Dry run: {total_to_delete} article(s) would be deleted; no database changes made.'
            ))
            return

        deleted_count = 0
        if total_to_delete:
            try:
                with transaction.atomic():
                    deleted_count, _ = queryset.delete()
            except Exception as exc:
                logger.exception('News pruning deletion failed')
                raise CommandError('News pruning deletion failed.') from exc

        logger.info('Pruned %s news rows older than %s days', deleted_count, days_to_keep)
        self.stdout.write(self.style.SUCCESS(f'Successfully deleted {deleted_count} record(s).'))

        if connection.vendor == 'postgresql':
            try:
                # Django connections use autocommit by default; VACUUM cannot run
                # inside an atomic transaction.
                with connection.cursor() as cursor:
                    cursor.execute('VACUUM ANALYZE news_processednews;')
            except Exception as exc:
                logger.exception('VACUUM ANALYZE failed after news pruning')
                raise CommandError(
                    'News rows were deleted, but VACUUM ANALYZE failed; inspect database logs.'
                ) from exc
            self.stdout.write(self.style.SUCCESS('Database vacuumed successfully.'))

        self.stdout.write(self.style.SUCCESS('Pruning process complete.'))
