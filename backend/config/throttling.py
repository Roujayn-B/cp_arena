"""Rate limits (settings.py: DEFAULT_THROTTLE_RATES).

- ScopedThrottle: DRF's per-address/per-user limits (throttle_scope on a view), with a whole
  IPv6 /64 counted as one address.
- RecordedAttempts / FailedLogins: limits that only count what we record: failed logins per
  account (from all addresses together, and per address), successful registrations per user.

Kept apart from config/security.py: DRF imports this module while it is starting up.
"""
import hashlib
import ipaddress
import re
import unicodedata

from rest_framework.throttling import BaseThrottle, ScopedRateThrottle, SimpleRateThrottle


def client_ip(request):
    """The visitor's address, trusting X-Forwarded-For only as far as NUM_PROXIES says."""
    return BaseThrottle().get_ident(request)


def address_bucket(ident):
    """One IPv6 connection gets a whole /64 (2^64 addresses): count the /64, not each address."""
    try:
        addr = ipaddress.ip_address(ident)
    except ValueError:
        return ident
    if addr.version == 6:
        if addr.ipv4_mapped:
            return str(addr.ipv4_mapped)
        return f"{ipaddress.ip_network(f'{addr}/64', strict=False).network_address}/64"
    return ident


class AddressBucketMixin:
    def get_ident(self, request):
        return address_bucket(super().get_ident(request))


class ScopedThrottle(AddressBucketMixin, ScopedRateThrottle):
    """DRF's ScopedRateThrottle (DEFAULT_THROTTLE_CLASSES), counting an IPv6 /64 as one address."""


def normalize_login(value):
    """An email or username the way Django compares it: NFKC (ａ -> a), trimmed, lower-case."""
    if not isinstance(value, str):
        return ""
    return unicodedata.normalize("NFKC", value).strip().lower()


def request_field(request, name):
    """request.data[name] (API) or request.POST[name] (forms), "" if the body isn't a dict."""
    data = getattr(request, "data", None)
    if data is None:
        data = request.POST
    getter = getattr(data, "get", None)
    return getter(name, "") if getter else ""


class RecordedAttempts(SimpleRateThrottle):
    """A limit that only counts what we record (failed logins, successful registrations).
    allow_request() checks without counting; record() adds one."""

    def __init__(self, scope, ident):
        self.scope = scope
        super().__init__()
        # hashed: no emails in cache keys, and always a short, safe key
        digest = hashlib.sha256(ident.encode("utf-8")).hexdigest()[:32] if ident else None
        self.key = self.cache_format % {"scope": scope, "ident": digest} if digest else None

    def get_cache_key(self, request, view):
        return self.key

    def parse_rate(self, rate):
        """Like DRF's ("10/hour"), plus a number of units: "10/15m" = 10 per 15 minutes."""
        if rate is None:
            return (None, None)
        num, period = rate.split("/")
        count, unit = re.fullmatch(r"(\d*)([smhd])\w*", period).groups()
        return int(num), int(count or 1) * {"s": 1, "m": 60, "h": 3600, "d": 86400}[unit]

    def _history(self):
        self.now = self.timer()
        return [t for t in self.cache.get(self.key, []) if t > self.now - self.duration]

    def allow_request(self, request=None, view=None):
        if self.rate is None or self.key is None:
            return True
        self.history = self._history()
        return len(self.history) < self.num_requests

    def record(self):
        if self.rate is None or self.key is None:
            return
        history = self._history()
        self.cache.set(self.key, [self.now, *history], self.duration)


class FailedLogins:
    """Failed logins for one account: from every address together, and from this address.
    Successful logins don't count. Over either limit, even the right password waits."""

    def __init__(self, request, account, scope):
        account = normalize_login(account)
        address = address_bucket(client_ip(request))
        self.limits = [RecordedAttempts(scope, account),
                       RecordedAttempts(f"{scope}_address", f"{account}|{address}" if account else "")]

    def refusing(self):
        """The limit that refuses this attempt, or None."""
        return next((limit for limit in self.limits if not limit.allow_request()), None)

    def record(self):
        for limit in self.limits:
            limit.record()


class AdminLoginIpThrottle(AddressBucketMixin, SimpleRateThrottle):
    """Every POST from one address (failed or not): stops floods."""
    scope = "admin_login"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}
