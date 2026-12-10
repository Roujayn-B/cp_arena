import requests


def verify_cf_handles(handles):
    """Returns (ok, error_message). Never blocks registration if CF is down."""
    try:
        r = requests.get("https://codeforces.com/api/user.info",
                         params={"handles": ";".join(handles)}, timeout=8)
        data = r.json()
    except (requests.RequestException, ValueError):
        return True, None          # CF unreachable → don't punish the user
    if data.get("status") == "OK":
        return True, None
    return False, data.get("comment", "Invalid Codeforces handle.")