"""Helpers shared by the test suites of every app (accounts, events, contests).

Run all tests with:  python manage.py test
Nothing here touches the network: Codeforces, LeetCode and clist.by are mocked.
"""
import io
import logging
import re
import shutil
import tempfile
from datetime import timedelta
from html import unescape
from unittest import mock

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from PIL import Image
from rest_framework.test import APITestCase

from accounts.models import ClubProfile, User

PW = "StrongPass123!"
NOW = timezone.now()


def iso(dt):
    return dt.isoformat().replace("+00:00", "Z")


def member(first, handle, **kw):
    """One team member as the registration form sends it."""
    m = {"first_name": first, "last_name": "Surname", "codeforces_handle": handle,
         "university": "Uni", "email": f"{first.lower()}@x.com", "phone": "+21612345678",
         "is_club_member": False}
    m.update(kw)
    return m


def team(name, *members, size=None, consent=True):
    """A team registration body. consent=None leaves the field out."""
    body = {"name": name, "size": size or len(members), "members": list(members)}
    if consent is not None:
        body["consent"] = consent
    return body


def png_file(name="poster.png"):
    buf = io.BytesIO()
    Image.new("RGB", (40, 30), "blue").save(buf, "PNG")
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")


def meta(html, prop):
    """Value of <meta property|name="prop" content="..."> (unescaped), or None."""
    m = re.search(r'<meta (?:property|name)="%s" content="([^"]*)">' % re.escape(prop), html)
    return unescape(m.group(1)) if m else None


def rate_limit(scope):
    """How many requests the throttle scope allows, e.g. "20/minute" -> 20."""
    from django.conf import settings
    return int(settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"][scope].split("/")[0])


# Keep the test output readable: the security log still works (assertLogs captures it)
# but doesn't print every refused request the tests make on purpose.
logging.getLogger("cparena.security").handlers = [logging.NullHandler()]


# Registration checks the Codeforces handles online: pretend they all exist.
CF_OK = mock.patch("events.serializers.verify_cf_handles", return_value=(True, None))


# a fast password hasher: the suite creates hundreds of users
@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class Base(APITestCase):
    """Two verified clubs, one unverified club, two participants. Uploads go to a temp folder."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls._media = tempfile.mkdtemp()
        cls._media_settings = override_settings(MEDIA_ROOT=cls._media)
        cls._media_settings.enable()

    @classmethod
    def tearDownClass(cls):
        cls._media_settings.disable()
        shutil.rmtree(cls._media, ignore_errors=True)
        super().tearDownClass()

    def setUp(self):
        cache.clear()   # rate-limit counters live in the cache: start every test at zero
        self.club = self.make_user("club@x.com", "CLUB", club_name="Club A", verified=True)
        self.club2 = self.make_user("club2@x.com", "CLUB", club_name="Club B", verified=True)
        self.unverified = self.make_user("club3@x.com", "CLUB", club_name="Club C", verified=False)
        self.alice = self.make_user("alice@x.com", "PARTICIPANT")
        self.bob = self.make_user("bob@x.com", "PARTICIPANT")

    def make_user(self, email, role, club_name=None, verified=False):
        u = User.objects.create_user(username=email.split("@")[0], email=email, password=PW, role=role)
        if club_name:
            ClubProfile.objects.create(user=u, name=club_name, is_verified=verified)
        return u

    def participant(self, name):
        """One more participant account (each account can register one team per event)."""
        return self.make_user(f"{name}@x.com", "PARTICIPANT")

    def as_(self, user):
        self.client.force_authenticate(user)
        return self.client

    def event_payload(self, **kw):
        p = {"title": "Cup", "description": "details", "start_at": iso(NOW + timedelta(days=10)),
             "registration_deadline": iso(NOW + timedelta(days=8)), "location": "Amphi A",
             "fee": "10.00", "fee_details": "per team"}
        p.update(kw)
        return p

    def make_event(self, owner=None, **kw):
        r = self.as_(owner or self.club).post("/api/events/", self.event_payload(**kw), format="json")
        assert r.status_code == 201, r.data
        self.client.force_authenticate(None)
        return r.data["id"]

    def register(self, user, eid, body):
        with CF_OK:
            return self.as_(user).post(f"/api/events/{eid}/register/", body, format="json")
