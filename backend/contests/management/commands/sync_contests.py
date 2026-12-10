from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from contests.models import ExternalContest
from contests.providers import PROVIDERS


class Command(BaseCommand):
    help = "Fetch upcoming contests from external platforms"

    def handle(self, *args, **options):
        for name, fetch in PROVIDERS.items():
            try:
                n = 0
                for c in fetch():
                    ExternalContest.objects.update_or_create(
                        platform=c["platform"], external_id=c["external_id"], defaults=c)
                    n += 1
                self.stdout.write(self.style.SUCCESS(f"{name}: {n} contests"))
            except Exception as e:  # one platform failing must not stop the others
                self.stderr.write(f"{name} failed: {e}")

        deleted, _ = ExternalContest.objects.filter(
            start_at__lt=timezone.now() - timedelta(days=1)).delete()
        if deleted:
            self.stdout.write(f"removed {deleted} finished contests")