from datetime import timedelta
from urllib.parse import urlsplit

from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand
from django.core.validators import URLValidator
from django.utils import timezone

from contests.models import ExternalContest
from contests.providers import PROVIDERS


# links from other websites are shown on our pages: only https:// links to the contest sites
https_url = URLValidator(schemes=["https"])
CONTEST_SITES = ("codeforces.com", "leetcode.com", "atcoder.jp")


def is_safe_url(url):
    try:
        https_url(url)
    except ValidationError:
        return False
    host = (urlsplit(url).hostname or "").lower()
    return any(host == site or host.endswith("." + site) for site in CONTEST_SITES)


class Command(BaseCommand):
    help = "Fetch upcoming contests from external platforms"

    def handle(self, *args, **options):
        for name, fetch in PROVIDERS.items():
            try:
                n = 0
                for c in fetch():
                    if not is_safe_url(c["url"]):
                        self.stderr.write(f"{name}: skipped {c['name']!r}, unsafe link {c['url']!r}")
                        continue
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