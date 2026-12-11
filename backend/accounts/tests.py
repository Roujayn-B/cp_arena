from accounts.models import User
from config.apitest import PW, Base, rate_limit


def signup(client, **data):
    body = {"username": "u", "email": "u@x.com", "password": PW, "role": "PARTICIPANT", **data}
    return client.post("/api/auth/register/", body, format="json")


class AccountsTests(Base):
    def test_signup_login_me(self):
        r = signup(self.client, username="newclub", email="newclub@x.com", role="CLUB", club_name="New Club")
        self.assertEqual(r.status_code, 201, r.data)
        r = self.client.post("/api/auth/token/", {"email": "newclub@x.com", "password": PW}, format="json")
        self.assertEqual(r.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['access']}")
        me = self.client.get("/api/auth/me/").data
        self.assertEqual((me["role"], me["club_profile"]["name"]), ("CLUB", "New Club"))
        self.assertFalse(me["club_profile"]["is_verified"])     # an admin verifies real clubs
        self.assertNotIn("password", me)

    def test_wrong_password(self):
        r = self.client.post("/api/auth/token/", {"email": "alice@x.com", "password": "nope"}, format="json")
        self.assertEqual(r.status_code, 401)

    def test_participant_has_no_club_profile(self):
        signup(self.client, email="p@x.com")
        self.assertFalse(hasattr(User.objects.get(email="p@x.com"), "club_profile"))

    def test_cannot_self_promote_to_staff(self):
        signup(self.client, username="evil", email="evil@x.com", is_staff=True, is_superuser=True)
        u = User.objects.get(email="evil@x.com")
        self.assertFalse(u.is_staff or u.is_superuser)

    def test_password_is_hashed(self):
        signup(self.client, email="hash@x.com")
        u = User.objects.get(email="hash@x.com")
        self.assertNotEqual(u.password, PW)
        self.assertTrue(u.check_password(PW))

    def test_validation_errors(self):
        self.assertEqual(signup(self.client, role="CLUB").status_code, 400)          # no club_name
        self.assertEqual(signup(self.client, password="123").status_code, 400)       # weak password
        self.assertEqual(signup(self.client, role="ADMIN", club_name="x").status_code, 400)
        self.assertEqual(signup(self.client, email="alice@x.com").status_code, 400)  # taken

    def test_email_is_case_insensitive(self):
        r = signup(self.client, username="alice2", email="Alice@X.com")
        self.assertEqual(r.status_code, 400, "a second account was created for the same mailbox")
        signup(self.client, username="z", email="Zed@X.com")
        self.assertTrue(User.objects.filter(email="zed@x.com").exists())     # stored lowercase


class RateLimitTests(Base):
    def test_login_is_rate_limited(self):
        # every attempt from one address counts (different accounts: the per-account
        # limits on failed logins are tested in config/tests.py)
        limit = rate_limit("login")
        for i in range(limit):
            bad = {"email": f"u{i}@x.com", "password": "wrong"}
            self.assertEqual(self.client.post("/api/auth/token/", bad, format="json").status_code, 401)
        r = self.client.post("/api/auth/token/", {"email": "alice@x.com", "password": PW}, format="json")
        self.assertEqual(r.status_code, 429)         # even the right password waits
        self.assertIn("Retry-After", r)

    def test_browser_can_read_retry_after(self):
        # the React app runs on another origin: CORS must expose the header
        r = self.client.post("/api/auth/token/", {"email": "alice@x.com", "password": "wrong"},
                             format="json", HTTP_ORIGIN="http://localhost:5173")
        self.assertIn("retry-after", r["Access-Control-Expose-Headers"].lower())

    def test_signup_is_rate_limited(self):
        for i in range(rate_limit("signup")):
            self.assertEqual(signup(self.client, username=f"u{i}", email=f"u{i}@x.com").status_code, 201)
        self.assertEqual(signup(self.client, username="late", email="late@x.com").status_code, 429)

    def test_other_endpoints_are_not_limited(self):
        for _ in range(rate_limit("login") + 5):
            self.assertEqual(self.client.get("/api/events/").status_code, 200)
