from datetime import timedelta
from unittest import mock

import requests
from django.core.management import call_command
from django.test import override_settings
from rest_framework.test import APITestCase

from config.apitest import NOW
from contests.models import ExternalContest


def fake_resp(payload):
    return mock.Mock(**{"json.return_value": payload, "raise_for_status.return_value": None})


CF = {"status": "OK", "result": [
    {"id": 9001, "name": "CF Round", "phase": "BEFORE",
     "startTimeSeconds": int((NOW + timedelta(days=2)).timestamp()), "durationSeconds": 7200},
    {"id": 9000, "name": "Old Round", "phase": "FINISHED", "startTimeSeconds": 1, "durationSeconds": 7200}]}
LC = {"data": {"upcomingContests": [
    {"title": "Weekly 1", "titleSlug": "weekly-1",
     "startTime": int((NOW + timedelta(days=3)).timestamp()), "duration": 5400}]}}
CLIST = {"objects": [{"id": 77, "event": "AtCoder Beginner Contest 999", "href": "https://atcoder.jp/contests/abc999",
                      "start": (NOW + timedelta(days=4)).strftime("%Y-%m-%dT%H:%M:%S"), "duration": 6000}]}

CODECHEF = {"objects": [{"id": 78, "event": "Starters 200", "href": "https://www.codechef.com/START200",
                         "start": (NOW + timedelta(days=5)).strftime("%Y-%m-%dT%H:%M:%S"), "duration": 7200}]}


def sync(**streams):
    call_command("sync_contests", stdout=streams.get("stdout", mock.MagicMock()),
                 stderr=streams.get("stderr", mock.MagicMock()))


class SyncContestsTests(APITestCase):
    """The sync_contests command, with every website mocked."""

    @override_settings(CLIST_USERNAME="user", CLIST_API_KEY="key")
    def test_sync_all_providers(self):
        with mock.patch("contests.providers.requests.get") as get, \
             mock.patch("contests.providers.requests.post", return_value=fake_resp(LC)):
            def answer(url, params=None, **kw):
                if "codeforces" in url:
                    return fake_resp(CF)
                return fake_resp(CODECHEF if params["host"] == "codechef.com" else CLIST)
            get.side_effect = answer
            sync()
            clist_calls = [c for c in get.call_args_list if "clist" in c.args[0]]
            self.assertEqual(clist_calls[0].kwargs["headers"]["Authorization"], "ApiKey user:key")
            sync()   # running it twice doesn't duplicate anything
        got = {(c.platform, c.name) for c in ExternalContest.objects.all()}
        self.assertEqual(got, {("codeforces", "CF Round"), ("leetcode", "Weekly 1"),
                               ("atcoder", "AtCoder Beginner Contest 999"),
                               ("codechef", "Starters 200")})
        ac = ExternalContest.objects.get(platform="atcoder")
        self.assertEqual(ac.start_at.utcoffset(), timedelta(0))
        data = self.client.get("/api/contests/?platform=atcoder").json()
        self.assertEqual([d["url"] for d in data], ["https://atcoder.jp/contests/abc999"])

    @override_settings(CLIST_USERNAME="", CLIST_API_KEY="")
    def test_no_clist_key_skips_clist(self):
        with mock.patch("contests.providers.requests.get", return_value=fake_resp(CF)) as get, \
             mock.patch("contests.providers.requests.post", return_value=fake_resp(LC)):
            sync()
        self.assertFalse(any("clist" in c.args[0] for c in get.call_args_list))

    @override_settings(CLIST_USERNAME="", CLIST_API_KEY="")
    def test_failure_isolation_and_cleanup(self):
        ExternalContest.objects.create(platform="x", external_id="1", name="old", url="https://e.com",
                                       start_at=NOW - timedelta(days=3), duration_seconds=1)
        err = mock.MagicMock()
        with mock.patch("contests.providers.requests.get", return_value=fake_resp(CF)), \
             mock.patch("contests.providers.requests.post", side_effect=requests.ConnectionError("down")):
            sync(stderr=err)
        self.assertIn("leetcode failed", str(err.write.call_args_list))
        self.assertEqual(list(ExternalContest.objects.values_list("name", flat=True)), ["CF Round"])

    def test_api_lists_only_upcoming(self):
        ExternalContest.objects.create(platform="codeforces", external_id="1", name="Past", url="https://e.com/1",
                                       start_at=NOW - timedelta(hours=1), duration_seconds=1)
        ExternalContest.objects.create(platform="codeforces", external_id="2", name="Soon", url="https://e.com/2",
                                       start_at=NOW + timedelta(hours=1), duration_seconds=1)
        self.assertEqual([c["name"] for c in self.client.get("/api/contests/").json()], ["Soon"])

    @override_settings(CLIST_USERNAME="user", CLIST_API_KEY="key")
    def test_unsafe_links_from_other_sites_are_skipped(self):
        start = (NOW + timedelta(days=4)).strftime("%Y-%m-%dT%H:%M:%S")
        clist = {"objects": [
            {"id": 1, "event": "Script", "href": "javascript:alert(1)", "start": start, "duration": 60},
            {"id": 2, "event": "Plain http", "href": "http://atcoder.jp/contests/x", "start": start, "duration": 60},
            {"id": 3, "event": "Good", "href": "https://atcoder.jp/contests/abc1", "start": start, "duration": 60}]}
        err = mock.MagicMock()
        with mock.patch("contests.providers.requests.get") as get, \
             mock.patch("contests.providers.requests.post", return_value=fake_resp({"data": {"upcomingContests": []}})):
            get.side_effect = lambda url, **kw: fake_resp({"status": "OK", "result": []}) if "codeforces" in url \
                else fake_resp(clist)
            sync(stderr=err)
        self.assertEqual(set(ExternalContest.objects.values_list("name", flat=True)), {"Good"})
        self.assertIn("unsafe link", str(err.write.call_args_list))
