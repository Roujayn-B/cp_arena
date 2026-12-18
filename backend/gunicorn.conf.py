"""Production web server settings. gunicorn reads this file by itself when it starts here:
    gunicorn config.wsgi
It listens on the port the host gives in the PORT variable."""
workers = 2             # processes: fits the 512 MB of a free instance
threads = 4             # per process: a slow request (Codeforces, email) doesn't block the others
timeout = 60            # seconds before a stuck worker is restarted
max_requests = 1000     # restart workers now and then, so memory can't grow forever
max_requests_jitter = 100
accesslog = "-"         # to the host's log page
