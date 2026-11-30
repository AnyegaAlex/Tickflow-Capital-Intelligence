"""Create a database backup before running destructive retention maintenance."""

import logging

from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = 'Create a database backup, then run account and audit-log retention'

    def handle(self, *args, **options):
        # Retention can permanently delete user accounts and audit records.
        # Never start it unless the backup command has completed successfully.
        tasks = ('backup_db', 'run_retention_maintenance')
        for name in tasks:
            try:
                call_command(name, stdout=self.stdout, stderr=self.stderr)
            except Exception as exc:
                logger.exception(
                    'Daily maintenance stopped because %s failed (%s)',
                    name,
                    type(exc).__name__,
                )
                raise CommandError(
                    f'Daily maintenance stopped: {name} failed; subsequent tasks were not run.'
                ) from exc

        self.stdout.write(
            self.style.SUCCESS('Daily backup and retention maintenance completed.')
        )
