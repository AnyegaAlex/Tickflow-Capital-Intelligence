from datetime import timedelta
from io import StringIO

import pytest
from django.contrib.sessions.models import Session
from django.core.management import call_command
from django.core.management.base import CommandError
from django.utils import timezone
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

from authentication.models import AuditLog, User, UserAPIKey
from tests.factories import AuditLogFactory, UserFactory


@pytest.mark.django_db
def test_cleanup_api_keys_deactivates_only_expired_active_keys():
    user = UserFactory()
    expired, _ = UserAPIKey.create_key(user, 'expired')
    expired.expires_at = timezone.now() - timedelta(days=1)
    expired.save(update_fields=['expires_at'])
    current, _ = UserAPIKey.create_key(user, 'current')
    current.expires_at = timezone.now() + timedelta(days=1)
    current.save(update_fields=['expires_at'])

    call_command('cleanup_api_keys', stdout=StringIO())
    expired.refresh_from_db()
    current.refresh_from_db()
    assert expired.is_active is False
    assert current.is_active is True


@pytest.mark.django_db
def test_cleanup_api_keys_dry_run_does_not_deactivate():
    user = UserFactory()
    key, _ = UserAPIKey.create_key(user, 'expired-dry-run')
    key.expires_at = timezone.now() - timedelta(days=1)
    key.save(update_fields=['expires_at'])

    call_command('cleanup_api_keys', '--dry-run', stdout=StringIO())
    key.refresh_from_db()
    assert key.is_active is True


@pytest.mark.django_db
def test_cleanup_sessions_deletes_expired_sessions_and_old_blacklisted_tokens():
    now = timezone.now()
    expired_session = Session.objects.create(
        session_key='expired-session-key', session_data='', expire_date=now - timedelta(days=1)
    )
    valid_session = Session.objects.create(
        session_key='valid-session-key', session_data='', expire_date=now + timedelta(days=1)
    )
    user = UserFactory()
    token = OutstandingToken.objects.create(
        user=user, jti='old-jti', token='old-token', expires_at=now - timedelta(days=40)
    )
    blacklisted = BlacklistedToken.objects.create(token=token)
    BlacklistedToken.objects.filter(pk=blacklisted.pk).update(blacklisted_at=now - timedelta(days=40))

    call_command('cleanup_sessions', stdout=StringIO())
    assert not Session.objects.filter(pk=expired_session.pk).exists()
    assert Session.objects.filter(pk=valid_session.pk).exists()
    assert not BlacklistedToken.objects.filter(pk=blacklisted.pk).exists()


@pytest.mark.django_db
def test_cleanup_sessions_dry_run_does_not_delete():
    session = Session.objects.create(
        session_key='expired-dry-run', session_data='', expire_date=timezone.now() - timedelta(days=1)
    )
    call_command('cleanup_sessions', '--dry-run', stdout=StringIO())
    assert Session.objects.filter(pk=session.pk).exists()


@pytest.mark.parametrize('days', [0, -1, 3651])
def test_cleanup_sessions_rejects_unsafe_retention(days):
    with pytest.raises(CommandError, match='between 1 and 3650'):
        call_command('cleanup_sessions', token_retention_days=days)


@pytest.mark.django_db
def test_delete_unverified_users_removes_only_old_active_unverified_users():
    old_user = UserFactory(email_verified=False)
    User.objects.filter(pk=old_user.pk).update(created_at=timezone.now() - timedelta(days=10))
    recent_user = UserFactory(email_verified=False)
    verified_user = UserFactory(email_verified=True)
    inactive_user = UserFactory(email_verified=False, is_active=False)
    User.objects.filter(pk=inactive_user.pk).update(created_at=timezone.now() - timedelta(days=10))

    call_command('delete_unverified_users', stdout=StringIO())
    assert not User.objects.filter(pk=old_user.pk).exists()
    assert User.objects.filter(pk=recent_user.pk).exists()
    assert User.objects.filter(pk=verified_user.pk).exists()
    assert User.objects.filter(pk=inactive_user.pk).exists()


@pytest.mark.django_db
def test_delete_unverified_users_dry_run_preserves_users():
    user = UserFactory(email_verified=False)
    User.objects.filter(pk=user.pk).update(created_at=timezone.now() - timedelta(days=10))
    call_command('delete_unverified_users', '--dry-run', stdout=StringIO())
    assert User.objects.filter(pk=user.pk).exists()


@pytest.mark.parametrize('days', [0, -1, 3651])
def test_delete_unverified_users_rejects_unsafe_grace_period(days):
    with pytest.raises(CommandError, match='between 1 and 3650'):
        call_command('delete_unverified_users', days=days)


@pytest.mark.django_db
def test_cleanup_audit_logs_deletes_old_logs_and_keeps_recent_logs():
    old_log = AuditLogFactory()
    recent_log = AuditLogFactory()
    AuditLog.objects.filter(pk=old_log.pk).update(timestamp=timezone.now() - timedelta(days=100))

    call_command('cleanup_audit_logs', stdout=StringIO())
    assert not AuditLog.objects.filter(pk=old_log.pk).exists()
    assert AuditLog.objects.filter(pk=recent_log.pk).exists()


@pytest.mark.django_db
def test_cleanup_audit_logs_dry_run_preserves_old_logs():
    log = AuditLogFactory()
    AuditLog.objects.filter(pk=log.pk).update(timestamp=timezone.now() - timedelta(days=100))
    call_command('cleanup_audit_logs', '--dry-run', stdout=StringIO())
    assert AuditLog.objects.filter(pk=log.pk).exists()


@pytest.mark.parametrize('days', [0, -1, 3651])
def test_cleanup_audit_logs_rejects_unsafe_retention(days):
    with pytest.raises(CommandError, match='between 1 and 3650'):
        call_command('cleanup_audit_logs', days=days)


@pytest.mark.parametrize('days', [0, -1, 3651])
def test_retention_orchestrator_rejects_unsafe_audit_retention(days):
    with pytest.raises(CommandError, match='between 1 and 3650'):
        call_command('run_retention_maintenance', audit_retention_days=days)
