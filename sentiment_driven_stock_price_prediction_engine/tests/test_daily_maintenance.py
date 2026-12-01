from unittest.mock import patch

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError


@pytest.mark.django_db
def test_daily_maintenance_creates_backup_before_retention():
    calls = []

    def fake_call_command(name, **kwargs):
        calls.append(name)

    with patch(
        'authentication.management.commands.run_daily_maintenance.call_command',
        side_effect=fake_call_command,
    ):
        call_command('run_daily_maintenance')

    assert calls == ['backup_db', 'run_retention_maintenance']


@pytest.mark.django_db
def test_daily_maintenance_stops_before_retention_when_backup_fails():
    calls = []

    def fake_call_command(name, **kwargs):
        calls.append(name)
        if name == 'backup_db':
            raise RuntimeError('backup unavailable')

    with patch(
        'authentication.management.commands.run_daily_maintenance.call_command',
        side_effect=fake_call_command,
    ):
        with pytest.raises(CommandError, match='backup_db failed'):
            call_command('run_daily_maintenance')

    assert calls == ['backup_db']


@pytest.mark.django_db
def test_daily_maintenance_reports_retention_failure_after_successful_backup():
    calls = []

    def fake_call_command(name, **kwargs):
        calls.append(name)
        if name == 'run_retention_maintenance':
            raise RuntimeError('retention unavailable')

    with patch(
        'authentication.management.commands.run_daily_maintenance.call_command',
        side_effect=fake_call_command,
    ):
        with pytest.raises(CommandError, match='run_retention_maintenance failed'):
            call_command('run_daily_maintenance')

    assert calls == ['backup_db', 'run_retention_maintenance']
