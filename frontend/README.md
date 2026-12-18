# CP Arena — frontend

React (Vite) app for the CP Arena platform. It talks to the Django API in `../backend`.
To put both online, follow [docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md).

## Run in development

```powershell
# 1. backend (in another terminal)
cd ..\backend
.venv\Scripts\Activate.ps1
copy .env.example .env   # first time only, then set DJANGO_SECRET_KEY in it (see below)
python manage.py migrate
python manage.py runserver

# 2. frontend
cd frontend
copy .env.example .env   # first time only
npm install              # first time only
npm run dev              # http://localhost:5173
```

The app must run on port 5173: the backend only accepts browser requests
from `http://localhost:5173` (`CORS_ALLOWED_ORIGINS` in `backend/.env`, default in `backend/config/settings.py`).

The backend refuses to start without `DJANGO_SECRET_KEY` in `backend/.env`. Generate one with
`python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"`
and keep `DJANGO_DEBUG=True` on your own computer only.

## Design

All styles are in `src/index.css`. Colours, fonts and shadows are CSS variables at the top
of the file. The fonts (Big Shoulders Display, Martian Mono, Schibsted Grotesk) are npm
packages imported in `src/main.jsx`, so no font CDN is needed. Animations are turned off
for people who ask their system for reduced motion.

## Share links (link previews)

Clubs share events from **Dashboard → Share**, which gives them a ready-to-paste caption and
a share link such as `http://127.0.0.1:8000/share/events/5/`. That page is served by Django:
it carries the Open Graph tags (title, date, poster) that Facebook, Instagram and WhatsApp read,
then sends visitors on to the React page at `FRONTEND_URL` (set in `backend/.env`, see
`backend/.env.example`). Social networks can only read the preview once the backend is online
at a public address; on `127.0.0.1` the link works, but no preview is shown.

## Privacy, emails and rate limits

- **Consent:** the team form has a required box where the person registering confirms that every
  member agrees to share their details with the organising club. The backend refuses registrations
  without it and records when it was given (`consent_at`). The privacy note is at `/privacy`.
- **Emails (optional):** with an SMTP service, each team member gets an email when the team is registered,
  confirmed or cancelled. Until `SMTP_HOST` is set (see `backend/.env.example`), they are only printed in the
  terminal when DEBUG is on, and not sent or logged in production. Member addresses aren't verified, so there are caps: one account
  can trigger at most 9 registration emails a day, and the whole site sends at most `EMAIL_DAILY_LIMIT`
  (400) a day. Over a cap, the registration still works; the skipped emails are logged.
- **Confirming teams:** on **Dashboard → Registrations**, a club can confirm a team (for example once
  the fee is paid), put it back to pending, or cancel it.
- **Rate limits** (`DEFAULT_THROTTLE_RATES` in `backend/config/settings.py`, code in
  `backend/config/throttling.py`). Over a limit, the forms show "Too many attempts. Try again in N
  seconds/minutes."
  - Login: 20 attempts a minute per address, and failed logins per account: 50 an hour from all
    addresses together, 10 per 15 minutes from one address. An IPv6 /64 counts as one address.
  - Signup: 50 an hour per address. Team registration: 10 successful a day and 30 attempts an hour
    per account. Django admin login: like the API login.
  - Behind a hosting proxy, set `DJANGO_NUM_PROXIES` (the deployment guide shows how to find the value) so the limits count real visitor addresses.
    Only then: without a proxy in front, anyone could fake their address.

## Security

- **One team per account and event**, and no links in team, member or university names (they are copied
  into emails). Anything that looks like a domain counts (`evil.com`, `Code.dev`, `Node.js`): the error
  message suggests a space after the dot.
- **Codeforces handles** are checked online before the database is locked, so a slow Codeforces
  never holds up other users.
- **Log out** revokes the refresh token on the server (`POST /api/auth/logout/`); each refresh token
  works only once. Run `python manage.py flushexpiredtokens` now and then to clean old entries.
- **CSV export:** cells that start with `= + - @` are prefixed with `'` so spreadsheets do not run them.
- **Posters:** images only, at most 5 MB and 6000 × 6000 pixels.
- **Logs:** failed logins, admin logins and refused requests (403/429) are printed by the backend
  (`cparena.security` logger). Passwords are never logged.
- **Content Security Policy:** the built site only runs its own scripts and only talks to the API in
  `VITE_API_URL` (`vite.config.js`). A new outside service must be added there. The other security
  headers are in `vercel.json`.
- **Production:** see the "Production only" block in `backend/.env.example`, then run
  `python manage.py check --deploy`. On every deploy, before starting the server:
  `python manage.py migrate` and `python manage.py createcachetable` (both safe to repeat).
  Without DEBUG, the rate-limit counters are kept in the database so every server process shares them.
  Also: limit request bodies to about 10 MB at the host/proxy (Django reads an upload in full before
  the 5 MB poster check), and if you can, allow `/admin/` only from your own IP address: the admin
  login can still be locked for an hour by failed guesses from 5+ different addresses.

## Before a release

```powershell
cd frontend; npm audit; npm outdated
cd ..\backend; python -m pip list --outdated   # install patch releases (x.y.Z), then run the tests
```

## Backend tests

```powershell
cd ..\backend
python manage.py test        # accounts, events and contests; no internet needed
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run lint` | Check the code with ESLint |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |

## Structure

```
src/
├── api/          client.js (axios + automatic token refresh), errors.js (DRF error messages),
│                 events.js (events, teams, contests)
├── context/      AuthProvider.jsx, useAuth.js, auth-context.js
├── components/   Navbar, NextUp (contest ticker), Footer, PageHeader, EventCard, ContestTable, ...
├── hooks/        useNow.js (ticking clock for countdowns)
├── utils/        format.js (dates, fees), caption.js (post captions), clipboard.js
└── pages/        Home, Login, Signup, Events, Contests, ... and club/ pages (incl. ShareEvent)
```
