"""Emails to team members (Phase 8).

One message per member, so nobody sees the others' addresses. Sending never
breaks the request: if the mail server is down, the error is logged and the
registration or status change still goes through.
"""
import logging

from django.conf import settings
from django.core.cache import cache
from django.core.mail import EmailMessage, mailers
from django.utils import timezone

from .models import Team
from .share import format_when

logger = logging.getLogger(__name__)


def _event_lines(event):
    return [
        f"Event:    {event.title}",
        f"Club:     {event.club.name}",
        f"When:     {format_when(event)}",
        f"Where:    {event.location}",
        f"Details:  {settings.FRONTEND_URL}/events/{event.pk}",
    ]


def _counter(name):
    return f"emails:{name}:{timezone.localdate().isoformat()}"


def _within_caps(team, count, account):
    """False (and a log line) if sending `count` more emails today would pass a cap."""
    caps = [(_counter("all"), settings.EMAIL_DAILY_LIMIT, "daily email limit")]
    if account is not None:
        caps.append((_counter(f"account:{account.pk}"), settings.EMAILS_PER_ACCOUNT_PER_DAY,
                     f"email limit of account {account.pk}"))
    for key, limit, label in caps:
        if cache.get(key, 0) + count > limit:
            logger.warning("Not sending %d emails for team %s: %s reached", count, team.pk, label)
            return False
    return True


def _count(count, account):
    keys = [_counter("all")] + ([_counter(f"account:{account.pk}")] if account is not None else [])
    for key in keys:
        cache.set(key, cache.get(key, 0) + count, 2 * 24 * 3600)


def _send(team, subject, intro, outro, account=None):
    """account: who made the site send this (registrations), counted against their daily cap."""
    event = team.event
    members = list(team.members.all())
    if not _within_caps(team, len(members), account):
        return
    roster = ", ".join(f"{m.first_name} {m.last_name}" for m in members)
    messages = []
    for m in members:
        body = "\n".join([
            f"Hi {m.first_name},",
            "",
            intro,
            "",
            f"Team:     {team.name} ({roster})",
            *_event_lines(event),
            "",
            outro,
            "",
            "CP Arena",
        ])
        messages.append(EmailMessage(subject, body, to=[m.email]))
    try:
        mailers.default.send_messages(messages)
    except Exception:   # noqa: BLE001 - a mail problem must not undo the registration
        logger.exception("Could not send %r to team %s", subject, team.pk)
        return
    _count(len(messages), account)


def send_registration_emails(team):
    _send(
        team,
        subject=f"Registered: {team.name} for {team.event.title}",
        intro=f"Your team is registered for {team.event.title}. "
              "The organising club will confirm it (for example once the fee is paid).",
        outro="You get this email because you are listed as a member of this team. "
              "If that's a mistake, contact the organising club.",
        account=team.registered_by,
    )


def send_status_email(team):
    """After a club changes a team's status. Only confirmed and cancelled are worth an email."""
    if team.status == Team.Status.CONFIRMED:
        subject = f"Confirmed: {team.name} for {team.event.title}"
        intro = f"Good news: {team.event.club.name} confirmed your team. See you at the contest!"
    elif team.status == Team.Status.CANCELLED:
        subject = f"Cancelled: {team.name} for {team.event.title}"
        intro = f"{team.event.club.name} cancelled your team's registration."
    else:
        return
    _send(team, subject, intro, outro="Questions? Contact the organising club.")
