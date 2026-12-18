"""Fetching the external contests: by hand (manage.py sync_contests), or by the site itself
when a visitor opens the list and it is old (refresh_if_stale), so no scheduled job is needed."""
import logging
import threading
from datetime import timedelta
from urllib.parse import urlsplit

from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.validators import URLValidator
from django.db import connections
from django.utils import timezone

from .models import ExternalContest
from .providers import PROVIDERS

logger = logging.getLogger("contests")

# links from other websites are shown on our pages: only https:// links to the contest sites
https_url = URLValidator(schemes=["https"])
CONTEST_SITES = ("codeforces.com", "leetcode.com", "atcoder.jp", "codechef.com")


def is_safe_url(url):
    try:
        https_url(url)
    except ValidationError:
        return False
    host = (urlsplit(url).hostname or "").lower()
    return any(host == site or host.endswith("." + site) for site in CONTEST_SITES)


def sync_contests(info=logger.info, error=logger.error):
    """Update the contests of every platform. Returns True if all of them answered."""
    all_ok = True
    for name, fetch in PROVIDERS.items():
        try:
            n = 0
            for c in fetch():
                if not is_safe_url(c["url"]):
                    error(f"{name}: skipped {c['name']!r}, unsafe link {c['url']!r}")
                    continue
                ExternalContest.objects.update_or_create(
                    platform=c["platform"], external_id=c["external_id"], defaults=c)
                n += 1
            info(f"{name}: {n} contests")
        except Exception as e:  # one platform failing must not stop the others
            all_ok = False
            error(f"{name} failed: {e}")

    deleted, _ = ExternalContest.objects.filter(
        start_at__lt=timezone.now() - timedelta(days=1)).delete()
    if deleted:
        info(f"removed {deleted} finished contests")
    return all_ok


# ---- refresh by the site itself -------------------------------------------------
FRESH_KEY = "contests:fresh"
FRESH_FOR = 6 * 3600        # the list is refreshed at most every 6 hours...
RETRY_AFTER = 10 * 60       # ...or 10 minutes after a failure


def refresh_if_stale():
    """Start a refresh in the background if the last one is old. The visitor doesn't wait:
    they get the current list, the next one gets the new list."""
    # cache.add is atomic: of many visitors (and server processes) only one starts the refresh
    if settings.CONTESTS_AUTO_SYNC and cache.add(FRESH_KEY, True, RETRY_AFTER):
        threading.Thread(target=_refresh, name="contest-sync", daemon=True).start()


def _refresh():
    try:
        if sync_contests():
            cache.set(FRESH_KEY, True, FRESH_FOR)
    except Exception:
        logger.exception("Contest refresh failed")
    finally:
        connections.close_all()      # this thread's own database connection
