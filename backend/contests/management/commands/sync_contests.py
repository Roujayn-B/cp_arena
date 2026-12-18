from django.core.management.base import BaseCommand

from contests.sync import sync_contests


class Command(BaseCommand):
    help = "Fetch upcoming contests from external platforms"

    def handle(self, *args, **options):
        sync_contests(info=lambda text: self.stdout.write(self.style.SUCCESS(text)),
                      error=self.stderr.write)
