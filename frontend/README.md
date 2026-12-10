# CP Events — frontend

React (Vite) app for the CP Events platform. It talks to the Django API in `../backend`.

## Run in development

```powershell
# 1. backend (in another terminal)
cd ..\backend
.venv\Scripts\Activate.ps1
python manage.py runserver

# 2. frontend
cd frontend
copy .env.example .env   # first time only
npm install              # first time only
npm run dev              # http://localhost:5173
```

The app must run on port 5173: the backend only accepts browser requests
from `http://localhost:5173` (`CORS_ALLOWED_ORIGINS` in `backend/config/settings.py`).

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
├── api/          client.js (axios + automatic token refresh), errors.js (DRF error messages)
├── context/      AuthProvider.jsx, useAuth.js, auth-context.js
├── components/   Navbar, ProtectedRoute, Field, ErrorList, ComingSoon
└── pages/        Home, Login, Signup, Events, Contests, ... and club/ pages
```
