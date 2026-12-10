from datetime import datetime, timezone

import requests
from django.conf import settings

UTC = timezone.utc


def fetch_codeforces():
    """Official API. Upcoming contests have phase == 'BEFORE'."""
    r = requests.get("https://codeforces.com/api/contest.list",
                     params={"gym": "false"}, timeout=15)
    r.raise_for_status()
    for c in r.json()["result"]:
        if c["phase"] != "BEFORE":
            continue
        yield {
            "platform": "codeforces",
            "external_id": str(c["id"]),
            "name": c["name"],
            "url": f"https://codeforces.com/contests/{c['id']}",
            "start_at": datetime.fromtimestamp(c["startTimeSeconds"], tz=UTC),
            "duration_seconds": c["durationSeconds"],
        }


def fetch_leetcode():
    """Unofficial GraphQL endpoint: may change without notice."""
    query = "query { upcomingContests { title titleSlug startTime duration } }"
    r = requests.post("https://leetcode.com/graphql", json={"query": query},
                      headers={"Referer": "https://leetcode.com/contest/"}, timeout=15)
    r.raise_for_status()
    for c in r.json()["data"]["upcomingContests"]:
        yield {
            "platform": "leetcode",
            "external_id": c["titleSlug"],
            "name": c["title"],
            "url": f"https://leetcode.com/contest/{c['titleSlug']}",
            "start_at": datetime.fromtimestamp(c["startTime"], tz=UTC),
            "duration_seconds": c["duration"],
        }


# clist.by host -> our platform name
CLIST_HOSTS = {"atcoder.jp": "atcoder", "codechef.com": "codechef"}


def fetch_clist():
    """AtCoder, CodeChef... via clist.by. Needs CLIST_USERNAME / CLIST_API_KEY in .env."""
    if not settings.CLIST_API_KEY:
        return
    headers = {"Authorization": f"ApiKey {settings.CLIST_USERNAME}:{settings.CLIST_API_KEY}"}
    for host, platform in CLIST_HOSTS.items():
        r = requests.get("https://clist.by/api/v4/contest/", headers=headers, timeout=15,
                         params={"upcoming": "true", "host": host, "order_by": "start"})
        r.raise_for_status()
        for c in r.json()["objects"]:
            yield {
                "platform": platform,
                "external_id": str(c["id"]),
                "name": c["event"],
                "url": c["href"],
                "start_at": datetime.fromisoformat(c["start"]).replace(tzinfo=UTC),
                "duration_seconds": c["duration"],
            }


PROVIDERS = {
    "codeforces": fetch_codeforces,
    "leetcode": fetch_leetcode,
    "clist": fetch_clist,
}