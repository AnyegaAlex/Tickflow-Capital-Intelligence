from django.apps import AppConfig


class AuthenticationConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'authentication'

    def ready(self):
        # Ensure the legal-configuration system check is registered for `manage.py check`.
        from . import legal  # noqa: F401
