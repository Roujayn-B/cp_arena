<div align="center">

# CP Arena

**The home of competitive-programming clubs: publish contests, register teams, and never miss an online round.**

[**Live site**](https://cparena.vercel.app) · [Architecture](docs/ARCHITECTURE.md) · [Deployment guide](docs/DEPLOYMENT.md) · [Security](SECURITY.md)

[![tests](https://github.com/Roujayn-B/cp_arena/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/Roujayn-B/cp_arena/actions/workflows/tests.yml)
![Python 3.14](https://img.shields.io/badge/Python-3.14-3776AB?logo=python&logoColor=white)
![Django 6](https://img.shields.io/badge/Django-6-092E20?logo=django&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
[![MIT license](https://img.shields.io/badge/License-MIT-D4EE4B)](LICENSE)

<img src="docs/images/home.png" alt="CP Arena home page: the headline 'Assemble your team' next to a card written like a Codeforces problem" width="900">

</div>

## About

Programming clubs often announce contests on social media and collect registrations in spreadsheets.
CP Arena gives them one place to publish an event, register teams and manage who is coming.
Participants also get a calendar of the upcoming Codeforces, LeetCode, AtCoder and CodeChef rounds.

> The live site runs on free hosting. After a quiet period, the first visit can take about a minute to load its data.

## Features

**For participants**
- Browse events and register a team of one to three people
- Codeforces handles are checked online during registration
- Follow the team's status: pending, confirmed or cancelled
- See upcoming online contests in your own time zone and add them to your calendar

**For clubs**
- Create events with a poster, rules, a fee, a deadline and a limited number of teams
- Confirm or cancel teams, and export the registrations to CSV
- Share events with a ready-made caption and a link that previews the title, date and poster
- Clubs are verified by an administrator before they can publish

| Event page | Club dashboard |
|---|---|
| ![Event page with a poster, date, location and fee](docs/images/event.png) | ![Registrations page with team counts, status filters and a CSV export button](docs/images/registrations.png) |

<details>
<summary>Contest calendar</summary>

![Table of upcoming contests with platform filters](docs/images/contests.png)

</details>

## Tech stack

| Part | Technology | Hosting |
|---|---|---|
| Frontend | React 19, Vite, React Router, TanStack Query, React Hook Form | Vercel |
| Backend | Django 6, Django REST Framework, JWT authentication | Render |
| Database | PostgreSQL in production, SQLite for development | Neon |
| Images | Cloudinary in production, local folder for development | Cloudinary |

```mermaid
flowchart LR
    Browser -->|pages| Vercel["React app<br>(Vercel)"]
    Browser -->|JSON + JWT| API["Django REST API<br>(Render)"]
    Browser -->|posters| Cloudinary
    API --> DB[("PostgreSQL<br>(Neon)")]
    API -->|uploads| Cloudinary
    API -->|contests, handles| Judges["Codeforces, LeetCode,<br>clist.by"]
```

## Engineering highlights

- **The last spot is never sold twice.** Registration locks the event's row and checks the limit again inside the
  transaction. With 20 simultaneous registrations for 3 spots on PostgreSQL, exactly 3 succeed.
- **Slow services don't block the site.** Codeforces is called before the lock is taken, never while holding it.
- **Fresh contests without a scheduler.** When the list is old, the first visitor starts one background refresh;
  an atomic cache key stops the others from starting it too.
- **Careful with accounts.** Refresh tokens rotate and are revoked on logout, and failed logins are limited per
  account and per address.
- **Strict in the browser.** A Content Security Policy only allows the site's own scripts and its own API.

The reasons behind these choices are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Getting started

You need **Python 3.14** and **Node.js 22.13 or newer**.

```bash
git clone https://github.com/Roujayn-B/cp_arena.git
cd cp_arena
```

**Backend**, on http://127.0.0.1:8000

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env             # then set DJANGO_SECRET_KEY; the file explains how
python manage.py migrate
python manage.py createsuperuser # admin account, used to verify clubs
python manage.py runserver
```

**Frontend**, in a second terminal, on http://localhost:5173

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

To try the club side, sign up as a club, then tick **Is verified** under **Club profiles** at
http://127.0.0.1:8000/admin/. To fill the contest calendar, run `python manage.py sync_contests`.
AtCoder and CodeChef also need a free [clist.by](https://clist.by/api/v4/doc/) API key in `backend/.env`.

## Tests

```bash
cd backend
python manage.py test            # more than 130 tests, no internet needed

cd ../frontend
npm run lint
```

GitHub runs both on every push, with the backend tests on PostgreSQL like the live site
([workflow](.github/workflows/tests.yml)).

## Project structure

```
backend/
├── accounts/    users, clubs, login
├── events/      events, teams, CSV export, share pages
├── contests/    external contests and their refresh
└── config/      settings, rate limits, security log, image storage
frontend/
└── src/         pages, components, API client
docs/            architecture and deployment
render.yaml      backend hosting settings
```

## License

[MIT](LICENSE) © 2026 [Roujayn-B](https://github.com/Roujayn-B)
