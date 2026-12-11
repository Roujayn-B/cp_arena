"""Server-side input checks (the frontend's checks are only a convenience)."""
import re
import unicodedata

from rest_framework import serializers

# Anything an email program could turn into a link: "scheme://", "www." or a domain name
# (evil.com, bit.ly/x, prize.ga, пример.рф ...): a word, a dot, then 2+ letters. Any ending
# counts, not a list of them: new domain endings appear all the time.
LINK = re.compile(r"[a-z][a-z0-9+.-]*://|\bwww\.|[\w-]\.[^\W\d_]{2,}", re.IGNORECASE)

# Characters that look like a dot (full-width, ideographic...): browsers treat them as dots.
DOT_LOOKALIKES = str.maketrans({"\u3002": ".", "\uff61": ".", "\ufe12": ".", "\ufe52": ".",
                                "\uff0e": ".", "\u2024": "."})

# Codeforces handles: Latin letters, digits, underscore, dash and dot
CF_HANDLE = re.compile(r"^[A-Za-z0-9_.\-]{1,24}$")

MAX_POSTER_BYTES = 5 * 1024 * 1024        # 5 MB
MAX_POSTER_PIXELS = 6000 * 6000


def no_control_characters(value):
    """No line breaks (also Unicode's line/paragraph separators), tabs or other invisible
    control characters: they break email headers."""
    if any(unicodedata.category(ch) in ("Cc", "Cf", "Zl", "Zp") for ch in value):
        raise serializers.ValidationError("Line breaks and invisible characters are not allowed.")
    return value


def plain_name(value):
    """Team, member and university names: no links (they're copied into emails) and no control characters."""
    no_control_characters(value)
    if LINK.search(unicodedata.normalize("NFKC", value).translate(DOT_LOOKALIKES)):
        raise serializers.ValidationError(
            "Links are not allowed here. If it isn't a link, put a space after the dot.")
    return value


def codeforces_handle(value):
    if not CF_HANDLE.match(value):
        raise serializers.ValidationError(
            "A Codeforces handle has only Latin letters, digits, _ - and . (24 characters at most).")
    return value


def poster_image(image):
    if image.size > MAX_POSTER_BYTES:
        raise serializers.ValidationError("The poster must be 5 MB or smaller.")
    pillow_image = getattr(image, "image", None)       # set by the image check that already ran
    if pillow_image is not None:
        width, height = pillow_image.size
        if width * height > MAX_POSTER_PIXELS:
            raise serializers.ValidationError("The poster is too large (at most 6000 × 6000 pixels).")
    return image
