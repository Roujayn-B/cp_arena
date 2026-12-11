from datetime import datetime, timedelta
from datetime import timezone as dt_timezone
from unittest import mock

import requests
from django.core import mail
from django.db import IntegrityError, transaction
from django.test import override_settings

from config.apitest import NOW, Base, iso, member, meta, png_file, rate_limit, team
from events.models import Event, Team, TeamMember


# ------------------------------------------------------------------ events
class EventTests(Base):
    def test_requested_fields_exist(self):
        eid = self.make_event(max_teams=5, social_post_url="https://facebook.com/x/posts/1")
        d = self.client.get(f"/api/events/{eid}/").data
        for f in ["start_at", "location", "fee", "fee_details", "description", "club_name",
                  "registration_deadline", "max_teams", "social_post_url", "poster"]:
            self.assertIn(f, d)

    def test_permissions(self):
        p = self.event_payload()
        self.assertEqual(self.as_(self.unverified).post("/api/events/", p, format="json").status_code, 403)
        self.assertEqual(self.as_(self.alice).post("/api/events/", p, format="json").status_code, 403)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post("/api/events/", p, format="json").status_code, 401)
        eid = self.make_event()
        self.assertEqual(self.as_(self.club2).patch(f"/api/events/{eid}/", {"title": "x"}, format="json").status_code, 403)
        self.assertEqual(self.as_(self.club2).delete(f"/api/events/{eid}/").status_code, 403)
        self.assertEqual(self.as_(self.club).patch(f"/api/events/{eid}/", {"title": "New"}, format="json").status_code, 200)

    def test_club_cannot_be_spoofed(self):
        r = self.as_(self.club).post("/api/events/", self.event_payload(club=self.club2.club_profile.id), format="json")
        self.assertEqual(Event.objects.get(id=r.data["id"]).club, self.club.club_profile)

    def test_poster_upload(self):
        r = self.as_(self.club).post("/api/events/", {**self.event_payload(), "poster": png_file()}, format="multipart")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertIn("/media/posters/", r.data["poster"])

    def test_deadline_after_start_rejected(self):
        r = self.as_(self.club).post("/api/events/", self.event_payload(
            registration_deadline=iso(NOW + timedelta(days=11))), format="json")
        self.assertEqual(r.status_code, 400)

    def test_start_in_the_past_rejected(self):
        r = self.as_(self.club).post("/api/events/", self.event_payload(
            start_at=iso(NOW - timedelta(days=2)), registration_deadline=iso(NOW - timedelta(days=3))), format="json")
        self.assertEqual(r.status_code, 400)

    def test_negative_fee_and_zero_max_teams_rejected(self):
        self.assertEqual(self.as_(self.club).post("/api/events/", self.event_payload(fee="-10.00"),
                                                  format="json").status_code, 400)
        self.assertEqual(self.as_(self.club).post("/api/events/", self.event_payload(max_teams=0),
                                                  format="json").status_code, 400)

    def test_past_event_still_editable(self):
        eid = self.make_event()
        Event.objects.filter(id=eid).update(start_at=NOW - timedelta(days=1), registration_deadline=NOW - timedelta(days=2))
        r = self.as_(self.club).patch(f"/api/events/{eid}/", {"social_post_url": "https://instagram.com/p/x"}, format="json")
        self.assertEqual(r.status_code, 200, r.data)


class EventListTests(Base):
    def test_drafts_and_mine(self):
        pub = self.make_event(title="Public Cup")
        draft = self.make_event(title="Draft Cup", is_published=False)
        titles = [e["title"] for e in self.client.get("/api/events/").data["results"]]
        self.assertEqual(titles, ["Public Cup"])
        self.assertEqual(self.client.get(f"/api/events/{draft}/").status_code, 404)
        mine = [e["id"] for e in self.as_(self.club).get("/api/events/?mine=1").data["results"]]
        self.assertCountEqual(mine, [pub, draft])
        self.assertEqual(self.as_(self.club2).get(f"/api/events/{draft}/").status_code, 404)

    def test_sorted_by_start(self):
        late = self.make_event(title="Late", start_at=iso(NOW + timedelta(days=30)), registration_deadline=iso(NOW + timedelta(days=29)))
        early = self.make_event(title="Early", start_at=iso(NOW + timedelta(days=5)), registration_deadline=iso(NOW + timedelta(days=4)))
        ids = [e["id"] for e in self.client.get("/api/events/").data["results"]]
        self.assertEqual(ids, [early, late])
        ids = [e["id"] for e in self.client.get("/api/events/?ordering=-start_at").data["results"]]
        self.assertEqual(ids, [late, early])

    def test_past_and_upcoming_filters(self):
        future = self.make_event(title="Future")
        old1 = Event.objects.create(club=self.club.club_profile, title="Old 1", description="d", location="x",
                                    start_at=NOW - timedelta(days=30), registration_deadline=NOW - timedelta(days=31))
        old2 = Event.objects.create(club=self.club.club_profile, title="Old 2", description="d", location="x",
                                    start_at=NOW - timedelta(days=5), registration_deadline=NOW - timedelta(days=6))
        ids = lambda q: [e["id"] for e in self.client.get(f"/api/events/?{q}").data["results"]]  # noqa: E731
        self.assertEqual(ids("upcoming=1"), [future])
        self.assertEqual(ids("past=1"), [old2.id, old1.id])            # most recent first
        self.assertCountEqual(ids(""), [future, old1.id, old2.id])
        self.assertEqual(ids("past=1&ordering=start_at"), [old1.id, old2.id])   # explicit ordering still wins
        self.assertEqual([e["id"] for e in self.as_(self.club).get("/api/events/?mine=1&past=1").data["results"]],
                         [old2.id, old1.id])


# ------------------------------------------------------------------ registration
class RegistrationTests(Base):
    def setUp(self):
        super().setUp()
        self.eid = self.make_event(max_teams=3)

    def test_sizes_1_2_3_and_all_member_fields_saved(self):
        for i, n in enumerate([1, 2, 3]):
            ms = [member(f"M{i}{j}", f"h{i}{j}", is_club_member=(j == 0)) for j in range(n)]
            r = self.register(self.participant(f"p{i}"), self.eid, team(f"Team{n}", *ms))
            self.assertEqual(r.status_code, 201, r.data)
        m = TeamMember.objects.get(codeforces_handle="h20")
        self.assertEqual((m.first_name, m.last_name, m.university, m.email, m.phone, m.is_club_member),
                         ("M20", "Surname", "Uni", "m20@x.com", "+21612345678", True))
        self.assertEqual(Team.objects.get(name="Team3").members.count(), 3)

    def test_size_mismatch_rejected(self):
        r = self.register(self.alice, self.eid, team("T", member("A", "h1"), member("B", "h2"), size=3))
        self.assertEqual(r.status_code, 400)
        r = self.register(self.alice, self.eid, {"name": "T", "size": 0, "members": [], "consent": True})
        self.assertEqual(r.status_code, 400)
        r = self.register(self.alice, self.eid, team("T", *[member(f"M{i}", f"h{i}") for i in range(4)]))
        self.assertEqual(r.status_code, 400)     # at most 3

    def test_member_field_validation(self):
        for bad in [{"email": "not-an-email"}, {"phone": "abc"}, {"last_name": ""}, {"university": ""},
                    {"codeforces_handle": ""}]:
            r = self.register(self.alice, self.eid, team("T", member("A", "h1", **bad)))
            self.assertEqual(r.status_code, 400, bad)

    def test_whitespace_trimmed(self):
        self.register(self.alice, self.eid, team("  Spaced  ", member("A", "  tourist  ")))
        self.assertTrue(TeamMember.objects.filter(codeforces_handle="tourist").exists())
        self.assertTrue(Team.objects.filter(name="Spaced").exists())

    def test_duplicates(self):
        self.assertEqual(self.register(self.alice, self.eid, team("Alpha", member("A", "tourist"))).status_code, 201)
        r = self.register(self.bob, self.eid, team("ALPHA", member("B", "petr")))       # name, any case
        self.assertEqual(r.status_code, 400)
        self.assertIn("name", r.data)
        self.assertEqual(self.register(self.bob, self.eid, team("Beta", member("B", "Tourist"))).status_code, 400)
        self.assertEqual(self.register(self.bob, self.eid, team("Beta", member("B", "x"), member("C", "X"))).status_code, 400)

    def test_db_blocks_duplicate_active_names(self):
        ev = Event.objects.get(id=self.eid)
        Team.objects.create(event=ev, registered_by=self.alice, name="Dup", size=1)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Team.objects.create(event=ev, registered_by=self.bob, name="DUP", size=1)

    def test_full_event_and_cancel(self):
        users = [self.alice, self.participant("p1"), self.participant("p2")]
        for i, user in enumerate(users):
            self.assertEqual(self.register(user, self.eid, team(f"T{i}", member("A", f"h{i}"))).status_code, 201)
        r = self.register(self.bob, self.eid, team("Late", member("B", "late")))
        self.assertEqual(r.status_code, 400)
        self.assertIn("full", str(r.data))
        tid = Team.objects.get(name="T0").id
        self.assertEqual(self.as_(self.bob).post(f"/api/my-registrations/{tid}/cancel/").status_code, 404)
        self.assertEqual(self.as_(self.alice).post(f"/api/my-registrations/{tid}/cancel/").status_code, 200)
        self.assertEqual(self.register(self.bob, self.eid, team("Late", member("B", "h0"))).status_code, 201)

    def test_reuse_name_of_cancelled_team(self):
        self.register(self.alice, self.eid, team("Phoenix", member("A", "h1")))
        tid = Team.objects.get(name="Phoenix").id
        self.as_(self.alice).post(f"/api/my-registrations/{tid}/cancel/")
        r = self.register(self.alice, self.eid, team("Phoenix", member("A", "h1")))
        self.assertEqual(r.status_code, 201, r.data)

    def test_after_deadline_and_permissions(self):
        self.assertEqual(self.register(self.club, self.eid, team("C", member("A", "h1"))).status_code, 403)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post(f"/api/events/{self.eid}/register/", team("C", member("A", "h1")),
                                          format="json").status_code, 401)
        draft = self.make_event(is_published=False)
        self.assertEqual(self.register(self.alice, draft, team("D", member("A", "h1"))).status_code, 404)
        Event.objects.filter(id=self.eid).update(registration_deadline=NOW - timedelta(hours=1))
        r = self.register(self.alice, self.eid, team("E", member("A", "h1")))
        self.assertEqual(r.status_code, 400)
        self.assertIn("closed", str(r.data))

    def test_codeforces_down_does_not_block(self):
        with mock.patch("events.codeforces.requests.get", side_effect=requests.ConnectionError):
            r = self.as_(self.alice).post(f"/api/events/{self.eid}/register/",
                                          team("Offline", member("A", "h1")), format="json")
        self.assertEqual(r.status_code, 201)

    def test_codeforces_unknown_handle(self):
        fake = mock.Mock(**{"json.return_value": {"status": "FAILED", "comment": "handles: User with handle zz not found"}})
        with mock.patch("events.codeforces.requests.get", return_value=fake):
            r = self.as_(self.alice).post(f"/api/events/{self.eid}/register/", team("Z", member("A", "zz")), format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("not found", str(r.data))

    def test_club_views_and_privacy(self):
        self.register(self.alice, self.eid, team("Alpha", member("Ali", "tourist")))
        self.assertEqual(len(self.as_(self.club).get(f"/api/events/{self.eid}/registrations/").data), 1)
        csv = self.as_(self.club).get(f"/api/events/{self.eid}/registrations/export/")
        self.assertEqual(csv.status_code, 200)
        self.assertIn("tourist", csv.content.decode("utf-8-sig"))
        for u in (self.alice, self.club2):
            self.assertEqual(self.as_(u).get(f"/api/events/{self.eid}/registrations/").status_code, 403)
            self.assertEqual(self.as_(u).get(f"/api/events/{self.eid}/registrations/export/").status_code, 403)
        self.client.force_authenticate(None)
        public = str(self.client.get(f"/api/events/{self.eid}/").data)
        self.assertNotIn("tourist", public)                      # no personal data on public pages
        self.assertEqual(self.as_(self.bob).get("/api/my-registrations/").data["count"], 0)


class ConsentTests(Base):
    def setUp(self):
        super().setUp()
        self.eid = self.make_event()

    def test_consent_is_required(self):
        for consent in (None, False):
            r = self.register(self.alice, self.eid, team("T", member("A", "h1"), consent=consent))
            self.assertEqual(r.status_code, 400, consent)
            self.assertIn("consent", r.data)
        self.assertFalse(Team.objects.exists())

    def test_consent_time_is_recorded(self):
        r = self.register(self.alice, self.eid, team("T", member("A", "h1")))
        self.assertEqual(r.status_code, 201, r.data)
        self.assertNotIn("consent", r.data)           # write-only
        consent_at = Team.objects.get().consent_at
        self.assertIsNotNone(consent_at)
        self.assertLess(abs((consent_at - datetime.now(dt_timezone.utc)).total_seconds()), 60)
        self.assertIsNotNone(self.as_(self.club).get(f"/api/events/{self.eid}/registrations/").data[0]["consent_at"])

    def test_consent_at_cannot_be_forged(self):
        body = {**team("T", member("A", "h1")), "consent_at": "2000-01-01T00:00:00Z"}
        self.register(self.alice, self.eid, body)
        self.assertGreater(Team.objects.get().consent_at.year, 2000)


# ------------------------------------------------------------------ club confirms teams
class TeamStatusTests(Base):
    def setUp(self):
        super().setUp()
        self.eid = self.make_event(max_teams=2)
        self.register(self.alice, self.eid, team("Alpha", member("Ali", "h1"), member("Sami", "h2")))
        self.team = Team.objects.get(name="Alpha")
        self.url = f"/api/events/{self.eid}/registrations/{self.team.id}/status/"

    def set_status(self, user, status):
        with self.captureOnCommitCallbacks(execute=True):
            return self.as_(user).post(self.url, {"status": status}, format="json")

    def test_owner_confirms_and_members_are_emailed(self):
        mail.outbox.clear()
        r = self.set_status(self.club, "CONFIRMED")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data["status"], "CONFIRMED")
        self.assertEqual(len(r.data["members"]), 2)
        self.team.refresh_from_db()
        self.assertEqual(self.team.status, "CONFIRMED")
        self.assertEqual(sorted(m.to[0] for m in mail.outbox), ["ali@x.com", "sami@x.com"])
        self.assertTrue(all(m.subject.startswith("Confirmed: Alpha") for m in mail.outbox))
        # the participant sees it too
        mine = self.as_(self.alice).get("/api/my-registrations/").data["results"]
        self.assertEqual(mine[0]["status"], "CONFIRMED")

    def test_same_status_or_back_to_pending_sends_nothing(self):
        self.set_status(self.club, "CONFIRMED")
        mail.outbox.clear()
        self.assertEqual(self.set_status(self.club, "CONFIRMED").status_code, 200)
        self.assertEqual(self.set_status(self.club, "PENDING").data["status"], "PENDING")
        self.assertEqual(mail.outbox, [])

    def test_cancel_frees_the_spot_and_cannot_be_undone(self):
        self.register(self.bob, self.eid, team("Beta", member("Bo", "h3")))
        carol = self.participant("carol")
        self.assertEqual(self.register(carol, self.eid, team("Gamma", member("Ga", "h4"))).status_code, 400)  # full
        mail.outbox.clear()
        self.assertEqual(self.set_status(self.club, "CANCELLED").status_code, 200)
        self.assertTrue(mail.outbox[0].subject.startswith("Cancelled: Alpha"))
        self.assertEqual(self.client.get(f"/api/events/{self.eid}/").data["teams_count"], 1)
        self.assertEqual(self.register(carol, self.eid, team("Gamma", member("Ga", "h4"))).status_code, 201)
        for status in ("PENDING", "CONFIRMED"):
            r = self.set_status(self.club, status)
            self.assertEqual(r.status_code, 400)
            self.assertIn("status", r.data)

    def test_invalid_status(self):
        for body in ({"status": "WINNER"}, {}):
            r = self.as_(self.club).post(self.url, body, format="json")
            self.assertEqual(r.status_code, 400, body)

    def test_only_the_owning_club(self):
        self.assertEqual(self.set_status(self.club2, "CONFIRMED").status_code, 403)
        self.assertEqual(self.set_status(self.alice, "CONFIRMED").status_code, 403)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post(self.url, {"status": "CONFIRMED"}, format="json").status_code, 401)
        self.team.refresh_from_db()
        self.assertEqual(self.team.status, "PENDING")

    def test_team_must_belong_to_the_event(self):
        other = self.make_event(title="Other")
        r = self.as_(self.club).post(f"/api/events/{other}/registrations/{self.team.id}/status/",
                                     {"status": "CONFIRMED"}, format="json")
        self.assertEqual(r.status_code, 404)
        r = self.as_(self.club).post(f"/api/events/{self.eid}/registrations/99999/status/",
                                     {"status": "CONFIRMED"}, format="json")
        self.assertEqual(r.status_code, 404)


# ------------------------------------------------------------------ emails
@override_settings(DISPLAY_TIME_ZONE="Africa/Tunis", FRONTEND_URL="https://cp.example.com")
class RegistrationEmailTests(Base):
    def setUp(self):
        super().setUp()
        # 13:00 UTC = 14:00 in Tunisia (UTC+1 all year)
        start = (NOW + timedelta(days=30)).replace(hour=13, minute=0, second=0, microsecond=0)
        self.when = f"{start:%a} {start.day} {start:%b %Y}, 14:00 CET"
        self.event = Event.objects.create(
            club=self.club.club_profile, title="Winter Cup", description="d", location="Amphi A",
            start_at=start, registration_deadline=start - timedelta(days=2))
        mail.outbox.clear()

    def register_team(self, body):
        with self.captureOnCommitCallbacks(execute=True):
            return self.register(self.alice, self.event.id, body)

    def test_each_member_gets_their_own_email(self):
        r = self.register_team(team("Alpha", member("Ali", "h1", phone="+21611111111"), member("Sami", "h2")))
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual([m.to for m in mail.outbox], [["ali@x.com"], ["sami@x.com"]])
        msg = mail.outbox[0]
        self.assertEqual(msg.subject, "Registered: Alpha for Winter Cup")
        self.assertIn("Hi Ali,", msg.body)
        self.assertIn("Alpha (Ali Surname, Sami Surname)", msg.body)
        self.assertIn(self.when, msg.body)       # Tunisia time
        self.assertIn("Amphi A", msg.body)
        self.assertIn(f"https://cp.example.com/events/{self.event.id}", msg.body)
        self.assertNotIn("sami@x.com", msg.body)       # no one else's contact details
        self.assertNotIn("+216", msg.body)

    def test_no_email_when_registration_fails(self):
        self.register_team(team("Alpha", member("Ali", "h1"), consent=False))
        self.assertEqual(mail.outbox, [])

    def test_mail_server_down_does_not_block_registration(self):
        broken = mock.Mock()
        broken.default.send_messages.side_effect = OSError("SMTP down")
        with mock.patch("events.emails.mailers", broken), self.assertLogs("events.emails", "ERROR"):
            r = self.register_team(team("Alpha", member("Ali", "h1")))
        self.assertEqual(r.status_code, 201)
        self.assertTrue(Team.objects.filter(name="Alpha").exists())


class RegistrationRateLimitTests(Base):
    def test_registrations_are_rate_limited_per_user(self):
        limit = rate_limit("team_register")
        events = [self.make_event(title=f"Cup {i}") for i in range(limit + 1)]
        for i in range(limit):
            r = self.register(self.alice, events[i], team(f"T{i}", member("A", f"a{i}")))
            self.assertEqual(r.status_code, 201, r.data)
        r = self.register(self.alice, events[limit], team("Late", member("A", "late")))
        self.assertEqual(r.status_code, 429)
        self.assertEqual(self.register(self.bob, events[limit], team("Bob", member("B", "b1"))).status_code, 201)


# ------------------------------------------------------------------ share pages (Phase 7)
@override_settings(FRONTEND_URL="http://localhost:5173", DISPLAY_TIME_ZONE="UTC")
class ShareTests(Base):
    def fixed_event(self, **kw):
        fields = dict(club=self.club.club_profile, title="Winter Cup", description="ICPC style.\n\nTeams of 3.",
                      location="Amphi A", fee="10.00", fee_details="per team",
                      start_at=datetime(2027, 1, 17, 13, 0, tzinfo=dt_timezone.utc),
                      registration_deadline=datetime(2027, 1, 15, 22, 0, tzinfo=dt_timezone.utc))
        fields.update(kw)
        return Event.objects.create(**fields)

    def share(self, eid, query=""):
        return self.client.get(f"/share/events/{eid}/{query}")

    def test_published_event_has_open_graph_tags(self):
        e = self.fixed_event()
        r = self.share(e.id)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r["Content-Type"], "text/html; charset=utf-8")
        html = r.content.decode()
        self.assertEqual(meta(html, "og:title"), "Winter Cup")
        self.assertEqual(meta(html, "og:type"), "website")
        self.assertEqual(meta(html, "og:site_name"), "CP Arena")
        self.assertEqual(meta(html, "og:url"), f"http://testserver/share/events/{e.id}/")
        self.assertEqual(meta(html, "og:description"),
                         "Sun 17 Jan 2027, 13:00 UTC · Amphi A · Fee: 10 · per team. ICPC style. Teams of 3.")
        self.assertEqual(meta(html, "description"), meta(html, "og:description"))
        self.assertIsNone(meta(html, "og:image"))
        self.assertEqual(meta(html, "twitter:card"), "summary")
        self.assertIn(f'href="http://localhost:5173/events/{e.id}"', html)
        self.assertIn("window.location.replace", html)
        self.assertNotIn('http-equiv="refresh"', html)   # bots must stay on this page

    def test_query_string_not_in_og_url(self):
        e = self.fixed_event()
        html = self.share(e.id, "?fbclid=abc123").content.decode()
        self.assertEqual(meta(html, "og:url"), f"http://testserver/share/events/{e.id}/")

    def test_draft_and_missing_events_404(self):
        draft = self.fixed_event(is_published=False)
        self.assertEqual(self.share(draft.id).status_code, 404)
        self.assertEqual(self.as_(self.club).get(f"/share/events/{draft.id}/").status_code, 404)  # even the owner
        self.assertEqual(self.share(99999).status_code, 404)

    def test_past_published_event_still_shareable(self):
        e = self.fixed_event(start_at=NOW - timedelta(days=3), registration_deadline=NOW - timedelta(days=4))
        self.assertEqual(self.share(e.id).status_code, 200)

    def test_html_is_escaped(self):
        e = self.fixed_event(title='<script>alert(1)</script> & "Cup"', location="A <b>", description='x" onload="y')
        html = self.share(e.id).content.decode()
        self.assertNotIn("<script>alert(1)", html)
        self.assertNotIn("<b>", html)
        self.assertNotIn('onload="y', html)
        self.assertEqual(meta(html, "og:title"), '<script>alert(1)</script> & "Cup"')
        self.assertEqual(html.count("<script>"), 1)       # only the redirect script

    @override_settings(DISPLAY_TIME_ZONE="Africa/Tunis", FRONTEND_URL="https://cp.example.com")
    def test_time_zone_and_frontend_url_settings(self):
        e = self.fixed_event()
        html = self.share(e.id).content.decode()
        self.assertTrue(meta(html, "og:description").startswith("Sun 17 Jan 2027, 14:00 CET · "))
        self.assertIn(f'href="https://cp.example.com/events/{e.id}"', html)

    def test_fee_formats(self):
        cases = [("0", "", "Free"), ("0", "free!", "Free"), ("12.50", "", "12.50"), ("7.00", "", "7"),
                 ("15", "per person", "15 · per person")]
        for fee, details, expected in cases:
            e = self.fixed_event(fee=fee, fee_details=details)
            desc = meta(self.share(e.id).content.decode(), "og:description")
            self.assertIn(f"· Fee: {expected}", desc, (fee, details))

    def test_long_description_truncated_and_empty_description(self):
        e = self.fixed_event(description="word " * 200)
        desc = meta(self.share(e.id).content.decode(), "og:description")
        self.assertTrue(desc.endswith("…"))
        self.assertLess(len(desc), 260)
        e2 = self.fixed_event(description="   ")
        self.assertEqual(meta(self.share(e2.id).content.decode(), "og:description"),
                         "Sun 17 Jan 2027, 13:00 UTC · Amphi A · Fee: 10 · per team")

    def test_poster_gives_absolute_og_image(self):
        r = self.as_(self.club).post("/api/events/", {**self.event_payload(), "is_published": "true", "poster": png_file()},
                                     format="multipart")
        self.assertEqual(r.status_code, 201, r.data)
        self.client.force_authenticate(None)
        html = self.share(r.data["id"]).content.decode()
        self.assertRegex(meta(html, "og:image"), r"^http://testserver/media/posters/poster\w*\.png$")
        self.assertEqual(meta(html, "twitter:card"), "summary_large_image")

    def test_share_url_in_api(self):
        eid = self.make_event()
        url = f"http://testserver/share/events/{eid}/"
        self.assertEqual(self.client.get(f"/api/events/{eid}/").data["share_url"], url)
        self.assertEqual(self.client.get("/api/events/").data["results"][0]["share_url"], url)
        r = self.as_(self.club).post("/api/events/", self.event_payload(title="Other"), format="json")
        self.assertEqual(r.data["share_url"], f"http://testserver/share/events/{r.data['id']}/")
        r = self.as_(self.club).patch(f"/api/events/{eid}/", {"title": "Renamed"}, format="json")
        self.assertEqual(r.data["share_url"], url)

    def test_share_url_is_read_only(self):
        eid = self.make_event()
        r = self.as_(self.club).patch(f"/api/events/{eid}/", {"share_url": "http://evil.example/"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["share_url"], f"http://testserver/share/events/{eid}/")

    def test_link_post_on_past_event_by_owner_only(self):
        e = self.fixed_event(start_at=NOW - timedelta(days=3), registration_deadline=NOW - timedelta(days=4))
        post = "https://www.facebook.com/cpclub/posts/123"
        r = self.as_(self.club).patch(f"/api/events/{e.id}/", {"social_post_url": post}, format="multipart")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data["social_post_url"], post)
        e.refresh_from_db()
        self.assertTrue(e.is_published)      # a multipart PATCH without is_published keeps it published
        self.assertEqual(self.share(e.id).status_code, 200)
        r = self.as_(self.club).patch(f"/api/events/{e.id}/", {"social_post_url": "not a url"}, format="multipart")
        self.assertEqual(r.status_code, 400)
        self.assertIn("social_post_url", r.data)
        r = self.as_(self.club).patch(f"/api/events/{e.id}/", {"social_post_url": ""}, format="multipart")
        self.assertEqual((r.status_code, r.data["social_post_url"]), (200, ""))
        r = self.as_(self.club2).patch(f"/api/events/{e.id}/", {"social_post_url": post}, format="multipart")
        self.assertEqual(r.status_code, 403)
        r = self.as_(self.alice).patch(f"/api/events/{e.id}/", {"social_post_url": post}, format="multipart")
        self.assertEqual(r.status_code, 403)
