from django.apps import AppConfig


class AccountsConfig(AppConfig):
    name = 'accounts'

    def ready(self):
        # security log: failed logins and admin logins (signal receivers)
        import config.security  # noqa: F401
