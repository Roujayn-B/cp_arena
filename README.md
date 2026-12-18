# CP Arena

A web app for competitive-programming clubs. Clubs publish their contests, participants register
teams of one to three people, and everyone sees the upcoming Codeforces, LeetCode, AtCoder and
CodeChef rounds in one place.

## Features

- **Events:** clubs create events with a poster, rules, fee, deadline and a maximum number of teams.
  An event stays a private draft until the club publishes it.
- **Team registration:** one team per account and event. Codeforces handles are checked online, and
  the last spot can't be given to two teams.
- **Club dashboard:** confirm or cancel teams and download the registrations as a CSV file.
- **Sharing:** a ready-to-paste caption and a link that shows the title, date and poster in social posts.
- **Emails (optional):** members can be told when their team is registered, confirmed or cancelled.
  Off until an email service is configured.
- **Contest calendar:** refreshed by the site itself, shown in the visitor's time zone.

## How it is built

| Part | Technology | Hosted on (free plans) |
|---|---|---|
| Frontend | React 19, Vite, React Router, TanStack Query | Vercel |
| API | Django 6, Django REST Framework, JWT login | Render |
| Database | PostgreSQL (SQLite on a developer's computer) | Neon |
| Posters | Cloudinary (a local folder in development) | Cloudinary |
| Emails (optional) | any SMTP service (printed in the terminal in development) | none yet |

```
backend/    Django project: accounts, events, contests, config
frontend/   React app
docs/       deployment guide
render.yaml backend hosting settings
```

## Run it on your computer

You need Python 3.14 and Node.js. These commands are for Windows PowerShell.

```powershell
# backend: http://127.0.0.1:8000
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env        # then set DJANGO_SECRET_KEY in it; the file explains how
python manage.py migrate
python manage.py runserver

# frontend, in a second terminal: http://localhost:5173
cd frontend
copy .env.example .env
npm install
npm run dev
```

To fill the contest calendar locally, run `python manage.py sync_contests`.
CodeChef and AtCoder need a free [clist.by](https://clist.by/api/v4/doc/) key in `backend/.env`.

## Tests

```powershell
cd backend
python manage.py test        # no internet needed
```

## More

- [Put it online for free](docs/DEPLOYMENT.md)
- [Frontend structure, security rules and rate limits](frontend/README.md)
