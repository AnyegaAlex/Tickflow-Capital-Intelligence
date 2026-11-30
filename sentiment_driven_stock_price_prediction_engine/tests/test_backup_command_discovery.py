from django.core.management import get_commands


def test_backup_db_is_registered_as_a_django_management_command():
    assert get_commands()["backup_db"] == "authentication"
