# Put CP Arena online for free

The site uses five free accounts. Follow the steps in order: each one gives a value the next ones need.

| Service | Used for | Free plan limits to know |
|---|---|---|
| [Neon](https://neon.com) | PostgreSQL database | 1 GB, 100 compute hours a month; sleeps when unused |
| [Cloudinary](https://cloudinary.com) | Event posters | 25 credits a month |
| [Brevo](https://www.brevo.com) | Emails | 300 a day |
| [Render](https://render.com) | Django API | Sleeps after 15 minutes without visitors; the next visit takes about a minute |
| [Vercel](https://vercel.com) | React site | Non-commercial projects only |

Limits change: check each pricing page. If a service asks for a paid plan, stop and pick the free one.

**Keep the secrets secret.** Steps 1 to 4 give you passwords and keys. Keep them in a password manager and
paste them only into Render. Never put them in git, in a chat or in a screenshot.

## 1. Database (Neon)

1. Create a project. Choose the **Frankfurt** region, the same as Render in `render.yaml`.
2. Click **Connect** and turn **Connection pooling off**: the address must not contain `-pooler`.
3. Copy the connection string. It starts with `postgresql://`. This is `DATABASE_URL`.

## 2. Posters (Cloudinary)

Open the **API Keys** page of your account and copy the API environment variable. Fill in the real key and
secret if it shows placeholders. Keep only the part after `CLOUDINARY_URL=`; it starts with `cloudinary://`.

## 3. Emails (Brevo)

1. Under **Senders**, add the address the emails should come from and confirm it with the code you receive.
2. Under **SMTP & API**, create an **SMTP key** (not an API key).
3. Note three values: the SMTP login (`SMTP_USER`), the SMTP key (`SMTP_PASSWORD`), and
   `CP Arena <your confirmed address>` (`DEFAULT_FROM_EMAIL`).

The first emails may land in spam, especially if the sender is a Gmail address. A sender on your own domain
fixes that later.

## 4. Secret key

On your computer, in `backend` with the virtual environment active:

```powershell
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

This is `DJANGO_SECRET_KEY`. Use a new one, not the one in your own `.env`.

## 5. API (Render)

1. Push the code to GitHub.
2. In Render, choose **New > Blueprint** and select the repository. Render reads `render.yaml`.
3. Fill in the values it asks for:

   | Name | Value |
   |---|---|
   | `DJANGO_SECRET_KEY` | from step 4 |
   | `DATABASE_URL` | from step 1 |
   | `CLOUDINARY_URL` | from step 2 |
   | `SMTP_USER`, `SMTP_PASSWORD`, `DEFAULT_FROM_EMAIL` | from step 3 |
   | `CLIST_USERNAME`, `CLIST_API_KEY` | your clist.by account |
   | `CORS_ALLOWED_ORIGINS`, `FRONTEND_URL` | `http://localhost:5173` for now; step 6 changes them |

4. Check that the plan is **Free**, then deploy. The build also creates the database tables.
5. Open `https://<your-service>.onrender.com/api/events/`. You should see an empty list of results.

## 6. Site (Vercel)

1. Choose **Add New > Project** and import the repository.
2. Set **Root Directory** to `frontend`.
3. Add the environment variable `VITE_API_URL` = `https://<your-service>.onrender.com/api`.
   There is no slash at the end. The build stops with an explanation if the address looks wrong.
4. Deploy, and copy the site's address, such as `https://cp-arena.vercel.app`.
5. Back in Render, under **Environment**, set both `CORS_ALLOWED_ORIGINS` and `FRONTEND_URL` to that
   address, again without a slash at the end. Save and let it redeploy.

Only this address can use the API. Vercel also gives every branch its own preview address; those pages
open, but can't load any data.

## 7. Check the visitor's address

Rate limits count per visitor address, so Django must know how many proxies Render puts in front of it.
`render.yaml` starts with `DJANGO_NUM_PROXIES=1`, which still has to be confirmed on the real server.

1. Find your public address on a site such as [ifconfig.me](https://ifconfig.me).
2. Make a failed login that also claims a fake address:

   ```powershell
   Invoke-RestMethod -Method Post -Uri "https://<your-service>.onrender.com/api/auth/token/" `
     -Headers @{ "X-Forwarded-For" = "203.0.113.9" } -ContentType "application/json" `
     -Body '{"email":"nobody@example.com","password":"wrong"}'
   ```

   An error 401 is expected.
3. In Render's **Logs**, find the failed login and read its `ip=`:

   | `ip=` shows | Meaning | What to do |
   |---|---|---|
   | your address | correct | nothing |
   | another address you don't know | a proxy's address | raise `DJANGO_NUM_PROXIES` by 1, try again |
   | `203.0.113.9` | visitors can fake their address | lower it by 1, try again |

Never set it to 0 on Render: the HTTPS redirect would loop forever.

## 8. Admin account

This runs on your computer but writes to the online database. Open a **new** terminal in `backend`:

```powershell
.venv\Scripts\Activate.ps1
$env:DATABASE_URL = Read-Host "Neon connection string"
python manage.py createsuperuser
```

Then **close that terminal**. Until you do, every `manage.py` command in it changes the online database.

The admin is at `https://<your-service>.onrender.com/admin/`.

## 9. Test the real site

- [ ] Reload the page on `/events`: it must not give a 404.
- [ ] Open **Contests**, wait a minute and reload: the list fills by itself.
- [ ] Sign up as a club, create an event with a poster and publish it.
- [ ] In Render, use **Manual Deploy**, then check the poster is still there.
- [ ] From another account, register a team with your own email address: the email arrives.
- [ ] Paste the event's share link into a private message: the title and poster appear.
- [ ] Open the admin: it has its normal colours.

## Updating the site

Push to `main`: Render and Vercel rebuild by themselves. Run the tests first.

## Problems

| What you see | Likely cause |
|---|---|
| First visit takes about a minute | The free API was asleep. Open the site a few minutes before a demo. |
| Render: `... is not set` | That variable is missing under **Environment**. |
| The site opens but shows no data, with "CORS" in the browser console | `CORS_ALLOWED_ORIGINS` differs from the site's address: check `https://` and the final slash. |
| Vercel build stops on `VITE_API_URL` | The address must start with `https://` and end with `/api`. After a change, redeploy. |
| No emails | `SMTP_PORT` must be 2525 (Render blocks 587). Check the sender is confirmed in Brevo, and read Render's logs. |
| "The image could not be uploaded" | Wrong `CLOUDINARY_URL`, or the free quota is used up. |
