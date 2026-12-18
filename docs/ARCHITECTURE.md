# Architecture

How CP Arena works, and why it is built this way.

## Data model

```mermaid
erDiagram
    User ||--o| ClubProfile : "club account"
    ClubProfile ||--o{ Event : publishes
    Event ||--o{ Team : receives
    User ||--o{ Team : registers
    Team ||--|{ TeamMember : "1 to 3"
    ExternalContest {
        string platform
        string name
        datetime start_at
    }
```

- A **User** logs in with an email and is either a participant or a club.
- A **ClubProfile** must be verified by an administrator before the club can publish events.
- A **Team** is pending, confirmed or cancelled. Its name is unique within an event, ignoring upper and lower
  case; the database enforces this. Cancelled teams are kept, but free their name and their spot.
- **ExternalContest** holds the Codeforces, LeetCode, AtCoder and CodeChef rounds.

## API

| Method and path | Who | Purpose |
|---|---|---|
| `POST /api/auth/register/` | anyone | create an account |
| `POST /api/auth/token/`, `/token/refresh/`, `/logout/` | anyone | log in, renew the session, log out |
| `GET /api/auth/me/` | logged in | current account |
| `GET /api/events/`, `/api/events/<id>/` | anyone | published events; `search`, `upcoming=1`, `past=1`, `mine=1` |
| `POST /api/events/` | verified club | create an event |
| `PUT`, `PATCH`, `DELETE /api/events/<id>/` | owning club | change or delete it |
| `POST /api/events/<id>/register/` | participant | register a team |
| `GET /api/events/<id>/registrations/` and `.../export/` | owning club | teams, or a CSV file |
| `POST /api/events/<id>/registrations/<team>/status/` | owning club | confirm, set to pending or cancel |
| `GET /api/my-registrations/`, `POST .../<id>/cancel/` | participant | own teams |
| `GET /api/contests/` | anyone | upcoming online contests |
| `GET /share/events/<id>/` | anyone | small HTML page for link previews |

## Key decisions

**Registering for the last spot.** Two teams can ask for the last spot at the same moment. The server locks the
event's row, then checks the limit, the team name and the "one team per account" rule again before saving. Other
events aren't affected. The Codeforces check can take seconds, so it runs before the lock.

**PostgreSQL online, SQLite locally.** SQLite needs no installation, but allows only one writer at a time and
lives on the server's disk, which free hosting wipes. PostgreSQL locks a single row and runs on its own server.

**Contest refresh without a scheduled job.** When someone opens the list and it is more than 6 hours old, a
background thread refreshes it. The visitor gets the current list straight away. After a failure, the next
attempt is 10 minutes later. One platform failing doesn't stop the others.

**Share pages from Django.** Social networks don't run JavaScript, so they can't read a React page.
`/share/events/<id>/` returns the Open Graph tags (title, date, poster), then sends people to the React page.

**Posters on Cloudinary.** The host's disk is temporary. Files get random names, so uploads never overwrite each other.

## Privacy

- The person registering a team must confirm that every member agrees to share their details with the club. The
  server refuses registrations without it and records when it was given.
- Only the organising club and the person who registered the team can see its members.
- Emails to members are optional and off until an SMTP service is configured. When they are on, each account and the
  whole site have daily limits, because members' addresses aren't verified.

## Security

- **Sessions:** access tokens last 30 minutes. Each refresh token works once, and logging out revokes it.
- **Rate limits:** signups, logins, failed logins per account, registrations and admin logins are limited. The
  counters are stored in the database, so every server process shares them. An IPv6 /64 network counts as one address.
- **Input:** team, member and university names can't contain links. Posters must be real images of at most 5 MB
  and 6000 × 6000 pixels. Contest links must use HTTPS and lead to a known platform.
- **CSV export:** cells that a spreadsheet could run as formulas are neutralised.
- **Browser:** a Content Security Policy is added at build time (`frontend/vite.config.js`); the other security
  headers are in `frontend/vercel.json`. A new outside service must be added to the policy.
- **Configuration:** secrets come only from environment variables. In production, the server refuses to start
  with a weak secret key. Debug mode is off unless it is turned on explicitly.
- **Logs:** failed logins and refused requests are logged, never passwords or tokens.

Limits and their values are in `DEFAULT_THROTTLE_RATES` in `backend/config/settings.py`.

## Before a release

```bash
cd backend
python manage.py test
python manage.py makemigrations --check
python -m pip list --outdated

cd ../frontend
npm run lint
npm audit
```
