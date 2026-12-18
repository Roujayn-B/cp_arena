# CP Arena — frontend

React (Vite) app for the CP Arena platform. It talks to the Django API in `../backend`.
See also the [main README](../README.md), the [architecture](../docs/ARCHITECTURE.md) and the
[deployment guide](../docs/DEPLOYMENT.md).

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
