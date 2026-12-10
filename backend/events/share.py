"""Share pages with link previews (Phase 7).

The React app is a single index.html, so a pasted link to any of its pages shows
the same generic preview on Facebook, Instagram, WhatsApp, Discord...
/share/events/<id>/ returns a small HTML page with Open Graph tags for one event
(title, date, location, poster), then sends visitors on to the React event page.
Link-preview bots don't run JavaScript, so they stay on this page and read the tags.
"""
from zoneinfo import ZoneInfo

from django.conf import settings
from django.shortcuts import get_object_or_404, render
from django.utils.text import Truncator

from .models import Event


def format_fee(event):
    """Same text as formatFee() in the frontend: "Free", "10" or "12.50 · per team"."""
    fee = event.fee
    if not fee:
        return "Free"
    text = str(int(fee)) if fee == fee.to_integral_value() else f"{fee:.2f}"
    return f"{text} · {event.fee_details}" if event.fee_details else text


def format_when(event):
    """e.g. "Sun 20 Dec 2026, 14:00 UTC", in settings.DISPLAY_TIME_ZONE."""
    start = event.start_at.astimezone(ZoneInfo(settings.DISPLAY_TIME_ZONE))
    return f"{start:%a} {start.day} {start:%b %Y, %H:%M %Z}"


def share_event(request, pk):
    # drafts can't be shared: a 404 until the club publishes the event
    event = get_object_or_404(Event.objects.select_related("club"), pk=pk, is_published=True)

    when = format_when(event)
    about = Truncator(" ".join(event.description.split())).chars(160)
    summary = f"{when} · {event.location} · Fee: {format_fee(event)}"

    return render(request, "events/share.html", {
        "event": event,
        "when": when,
        "description": f"{summary}. {about}" if about else summary,
        # without the query string: Facebook adds ?fbclid=... to shared links
        "share_url": request.build_absolute_uri(request.path),
        "image_url": request.build_absolute_uri(event.poster.url) if event.poster else "",
        "event_url": f"{settings.FRONTEND_URL}/events/{event.pk}",
    })
