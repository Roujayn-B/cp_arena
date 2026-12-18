"""Production setup: database, static files, image hosting, contest refresh (docs/DEPLOYMENT.md).
No network: Cloudinary and the contest sites are mocked."""
import json
import os
import subprocess
import sys
from unittest import mock

import cloudinary
import cloudinary.exceptions
from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from django.test import override_settings

from config.apitest import Base, png_file
from config.tests import BACKEND, GOOD_KEY
from contests import sync
from events.models import Event

PG_URL = "postgresql://user:pw@db.example.com/cparena?sslmode=require"


def load(*names, **env):
    """(settings as a dict, stderr) from a fresh process with these environment variables."""
    code = ("import json; from django.conf import settings as s; "
            f"print(json.dumps({{n: getattr(s, n) for n in {list(names)!r}}}, default=str))")
    base = {"DJANGO_SETTINGS_MODULE": "config.settings", "DJANGO_SECRET_KEY": GOOD_KEY, "DJANGO_DEBUG": "",
            "DATABASE_URL": "", "CLOUDINARY_URL": "", "RENDER": "", "RENDER_EXTERNAL_HOSTNAME": ""}
    r = subprocess.run([sys.executable, "-c", code], cwd=BACKEND, capture_output=True, text=True, timeout=60,
                       env={**os.environ, **base, **env})
    return (json.loads(r.stdout) if r.returncode == 0 else None), r.stderr


class ProductionSettingsTests(Base):
    def test_postgresql_when_database_url_is_set(self):
        s, err = load("DATABASES", DATABASE_URL=PG_URL)
        db = s["DATABASES"]["default"]
        self.assertEqual((db["ENGINE"], db["HOST"], db["NAME"]),
                         ("django.db.backends.postgresql", "db.example.com", "cparena"))
        self.assertEqual(db["OPTIONS"], {"sslmode": "require"})      # encrypted, no SQLite-only options
        self.assertTrue(db["CONN_HEALTH_CHECKS"])

    def test_sqlite_without_database_url(self):
        s, err = load("DATABASES", DJANGO_DEBUG="True")
        self.assertEqual(s["DATABASES"]["default"]["ENGINE"], "django.db.backends.sqlite3")

    def test_render_refuses_to_start_on_its_temporary_disk(self):
        for missing in ("DATABASE_URL", "CLOUDINARY_URL"):
            env = {"DATABASE_URL": PG_URL, "CLOUDINARY_URL": "cloudinary://1:a@demo", missing: ""}
            s, err = load("DEBUG", RENDER="true", **env)
            self.assertIsNone(s)
            self.assertIn(f"{missing} is not set", err)

    def test_render_address_is_allowed(self):
        s, err = load("ALLOWED_HOSTS", "CSRF_TRUSTED_ORIGINS", RENDER_EXTERNAL_HOSTNAME="x.onrender.com")
        self.assertIn("x.onrender.com", s["ALLOWED_HOSTS"])
        self.assertIn("https://x.onrender.com", s["CSRF_TRUSTED_ORIGINS"])

    def test_emails_are_not_printed_in_production_logs(self):
        for env, backend in (({}, "dummy"), ({"DJANGO_DEBUG": "True"}, "console"),
                             ({"SMTP_HOST": "smtp.example.com"}, "smtp")):
            s, err = load("MAILERS", **{"SMTP_HOST": "", **env})
            self.assertIn(f".{backend}.", s["MAILERS"]["default"]["BACKEND"])

    def test_static_files_and_images(self):
        s, err = load("STORAGES", "MIDDLEWARE", "CONTESTS_AUTO_SYNC", CLOUDINARY_URL="cloudinary://1:a@demo")
        self.assertIn("whitenoise", s["STORAGES"]["staticfiles"]["BACKEND"])
        self.assertIn("whitenoise.middleware.WhiteNoiseMiddleware", s["MIDDLEWARE"])
        self.assertEqual(s["STORAGES"]["default"]["BACKEND"], "config.storage.CloudinaryStorage")
        self.assertTrue(s["CONTESTS_AUTO_SYNC"])
        s, err = load("STORAGES", "MIDDLEWARE", "CONTESTS_AUTO_SYNC", DJANGO_DEBUG="True")     # local
        self.assertNotIn("whitenoise", json.dumps(s))
        self.assertIn("FileSystemStorage", s["STORAGES"]["default"]["BACKEND"])
        self.assertFalse(s["CONTESTS_AUTO_SYNC"])


class CloudinaryTests(Base):
    def setUp(self):
        super().setUp()
        cloudinary.config(cloud_name="demo", api_key="1", api_secret="s")
        self.addCleanup(cloudinary.reset_config)
        storages = {**settings.STORAGES, "default": {"BACKEND": "config.storage.CloudinaryStorage"}}
        override = override_settings(STORAGES=storages)
        override.enable()
        self.addCleanup(override.disable)

    def create(self, name="My poster.PNG"):
        return self.as_(self.club).post(
            "/api/events/", self.event_payload(poster=png_file(name), is_published=True), format="multipart")

    def test_poster_goes_to_cloudinary(self):
        with mock.patch("cloudinary.uploader.upload",
                        side_effect=lambda f, public_id, **kw: {"public_id": public_id, "format": "png"}) as upload:
            first, second = self.create(), self.create()
        self.assertEqual(first.status_code, 201, first.data)
        self.assertRegex(first.data["poster"],
                         r"^https://res\.cloudinary\.com/demo/image/upload/v1/posters/[0-9a-f]{32}\.png$")
        self.assertNotEqual(first.data["poster"], second.data["poster"])      # same file name, two images
        self.assertEqual(upload.call_args.kwargs["resource_type"], "image")
        page = self.client.get(f"/share/events/{first.data['id']}/").content.decode()
        self.assertIn(first.data["poster"], page)                             # link preview

    def test_cloudinary_down(self):
        with mock.patch("cloudinary.uploader.upload", side_effect=cloudinary.exceptions.Error("secret detail")), \
             self.assertLogs("events", "ERROR"):
            r = self.create()
        self.assertEqual(r.status_code, 503)
        self.assertNotIn("secret detail", str(r.data))
        transaction.set_rollback(False)       # the failed save marked the test's own transaction as broken
        self.assertFalse(Event.objects.exists())

    def test_bad_posters_are_refused_before_the_upload(self):
        from django.core.files.uploadedfile import SimpleUploadedFile
        svg = SimpleUploadedFile("x.svg", b"<svg onload='alert(1)'/>", content_type="image/svg+xml")
        with mock.patch("cloudinary.uploader.upload") as upload:
            r = self.as_(self.club).post("/api/events/", self.event_payload(poster=svg), format="multipart")
        self.assertEqual(r.status_code, 400)
        upload.assert_not_called()


class ContestRefreshTests(Base):
    """The site refreshes an old contest list by itself, once, without making the visitor wait."""

    def test_off_by_default_locally(self):
        with mock.patch("contests.sync.threading.Thread") as thread:
            self.client.get("/api/contests/")
        thread.assert_not_called()

    @override_settings(CONTESTS_AUTO_SYNC=True)
    def test_one_refresh_for_many_visitors(self):
        with mock.patch("contests.sync.threading.Thread") as thread:
            for _ in range(20):
                self.assertEqual(self.client.get("/api/contests/").status_code, 200)
        thread.assert_called_once()
        self.assertEqual(thread.call_args.kwargs["target"], sync._refresh)

    def refresh(self, **kw):
        with mock.patch("contests.sync.sync_contests", **kw), mock.patch("contests.sync.connections.close_all"), \
             mock.patch("contests.sync.cache.set") as cache_set:
            sync._refresh()
        return cache_set

    def test_fresh_for_hours_only_if_every_site_answered(self):
        self.refresh(return_value=True).assert_called_once_with(sync.FRESH_KEY, True, sync.FRESH_FOR)
        self.refresh(return_value=False).assert_not_called()     # the 10-minute mark stays: try again soon
        with self.assertLogs("contests", "ERROR"):
            self.refresh(side_effect=RuntimeError("boom")).assert_not_called()

    def test_retried_after_the_mark_expires(self):
        with override_settings(CONTESTS_AUTO_SYNC=True), mock.patch("contests.sync.threading.Thread") as thread:
            sync.refresh_if_stale()
            cache.delete(sync.FRESH_KEY)
            sync.refresh_if_stale()
        self.assertEqual(thread.call_count, 2)
