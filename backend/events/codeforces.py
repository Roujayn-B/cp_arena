import requests


def verify_cf_handles(handles):
    """Returns (ok, error_message). Never blocks registration if CF is down or busy.

    Runs outside any database transaction (see EventViewSet.register): this call can be slow.
    """
    try:
        r = requests.get("https://codeforces.com/api/user.info",
                         params={"handles": ";".join(handles)}, timeout=(3, 5))  # connect, read
        data = r.json()
    except (requests.RequestException, ValueError):
        return True, None          # CF unreachable → don't punish the user
    if data.get("status") == "OK":
        return True, None
    comment = str(data.get("comment", ""))
    if comment.startswith("handles:"):     # "handles: User with handle xyz not found"
        return False, comment
    # anything else is a problem on Codeforces' side ("Call limit exceeded"...): same as unreachable
    return True, None
