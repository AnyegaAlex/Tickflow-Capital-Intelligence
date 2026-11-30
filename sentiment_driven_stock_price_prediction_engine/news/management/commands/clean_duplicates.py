"""Remove legacy duplicate news rows while retaining the earliest article."""

import logging

from django.core.management.base import BaseCommand, CommandError
from django.db import models, transaction

from news.models import ProcessedNews

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = 'Remove legacy duplicate articles, keeping the earliest published row'

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true', help='Report duplicates without deleting')

    def handle(self, *args, **options):
        duplicates = (
            ProcessedNews.objects.values('title_hash', 'symbol')
            .annotate(row_count=models.Count('pk'))
            .filter(row_count__gt=1)
            .order_by('symbol', 'title_hash')
        )
        duplicate_groups = list(duplicates)
        if not duplicate_groups:
            self.stdout.write(self.style.SUCCESS('No duplicate news articles found.'))
            return

        if options['dry_run']:
            duplicate_rows = sum(group['row_count'] - 1 for group in duplicate_groups)
            self.stdout.write(self.style.WARNING(
                f'Dry run: {len(duplicate_groups)} duplicate group(s), {duplicate_rows} row(s) would be deleted.'
            ))
            return

        deleted = 0
        try:
            with transaction.atomic():
                for group in duplicate_groups:
                    matching = ProcessedNews.objects.filter(
                        title_hash=group['title_hash'], symbol=group['symbol']
                    ).order_by('published_at', 'created_at', 'pk')
                    keep_pk = matching.values_list('pk', flat=True).first()
                    if keep_pk is not None:
                        count, _ = matching.exclude(pk=keep_pk).delete()
                        deleted += count
        except Exception as exc:
            logger.exception('Duplicate news cleanup failed')
            raise CommandError('Duplicate news cleanup failed; transaction rolled back.') from exc

        logger.info('Removed %s duplicate news rows across %s groups', deleted, len(duplicate_groups))
        self.stdout.write(self.style.SUCCESS(
            f'Duplicate cleanup complete: groups={len(duplicate_groups)}, deleted={deleted}.'
        ))
