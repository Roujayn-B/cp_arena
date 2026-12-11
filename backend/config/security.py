"""Security helpers: security log, rate-limited admin login.

The "cparena.security" log never contains passwords or tokens. It records:
- failed logins (API and admin) with the address they came from,
- admin logins,
- refused (403) and rate-limited (429) API requests.

The rate limits themselves are in config/throttling.py.
"""
import logging
import unicodedata

from django.contrib import admin
from django.contrib.auth.signals import user_logged_in, user_login_failed
from django.dispatch import receiver
from django.http import HttpResponse
from rest_framework.views import exception_handler as drf_exception_handler

from .throttling import AdminLoginIpThrottle, FailedLogins, client_ip

log = logging.getLogger("cparena.security")


def log_safe(text):
    """Escape line breaks and other control characters so nobody can forge log lines."""
    return "".join(ch if unicodedata.category(ch)[0] != "C" and ch not in "\u2028\u2029"
                   else ch.encode("unicode_escape").decode("ascii") for ch in str(text))


def exception_handler(exc, context):
    response = drf_exception_handler(exc, context)
    if response is not None and response.status_code in (403, 429):
        request = context["request"]
        try:
            user = request.user.pk if request.user.is_authenticated else "anonymous"
        except Exception:  # noqa: BLE001 - logging must never break the response
            user = "unknown"
        log.warning("%s %s refused with %s (user=%s, ip=%s)",
                    request.method, log_safe(request.path), response.status_code, user, client_ip(request))
    return response


@receiver(user_login_failed)
def log_failed_login(sender, credentials, request=None, **kwargs):
    # Django has already replaced the password in `credentials` with stars
    who = credentials.get("email") or credentials.get("username") or "?"
    log.warning("failed login for %r (ip=%s)", who, client_ip(request) if request else "?")


@receiver(user_logged_in)
def log_admin_login(sender, request, user, **kwargs):
    if user.is_staff:
        log.info("staff login: user=%s (ip=%s)", user.pk, client_ip(request))


# ---- Django admin login, rate-limited -----------------------------------------
def _too_many(request, throttle):
    wait = int(throttle.wait() or 60)
    log.warning("admin login rate-limited (ip=%s)", client_ip(request))
    return HttpResponse(f"Too many login attempts. Try again in {wait} seconds.",
                        status=429, content_type="text/plain", headers={"Retry-After": str(wait)})


def admin_login(request, extra_context=None):
    """Django's admin login page, with the same kind of rate limit as the API login.
    Per username only FAILED attempts count, so a lockout needs many failed guesses from
    several addresses (see FailedLogins); restricting /admin/ by IP at the host is better still."""
    if request.method != "POST":
        return admin.site.login(request, extra_context)
    flood = AdminLoginIpThrottle()
    if not flood.allow_request(request, None):
        return _too_many(request, flood)
    failures = FailedLogins(request, request.POST.get("username", ""), "admin_login_user")
    refusing = failures.refusing()
    if refusing:
        return _too_many(request, refusing)
    response = admin.site.login(request, extra_context)
    if response.status_code == 200:          # the form is shown again: wrong credentials
        failures.record()
    return response
