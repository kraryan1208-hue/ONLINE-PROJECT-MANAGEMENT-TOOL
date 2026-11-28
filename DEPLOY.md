# Deploying to Vercel

Vercel hosts the React app as static files and runs the API (`api/index.ts`) as a serverless function.
Vercel does **not** include a MySQL database, so you need a MySQL database that is reachable from the internet.
The database you run in Docker on your own computer cannot be used by Vercel.

## Quick start: demo mode (no database)

If you deploy **without** any database variables, the site runs in **demo mode**: the API uses built-in demo
data in memory, so you can log in straight away with the demo accounts below. Changes are for testing only
and reset when Vercel restarts the function. Add the database variables below whenever you want data to be
saved permanently. You can also force demo mode with `DEMO_MODE=true`.

## 1. Create a cloud MySQL database

Pick one (both have free plans):

| Provider | Notes |
|---|---|
| **Aiven for MySQL** (aiven.io) | Real MySQL 8. Needs its CA certificate (step 3). |
| **TiDB Cloud Starter** (tidbcloud.com) | MySQL-compatible. Uses a public certificate, so no CA step. |

After creating the service, copy its connection details: **host, port, user, password, database name**.
Aiven shows a "Service URI" like:

```
mysql://avnadmin:YOUR_PASSWORD@your-service.aivencloud.com:12345/defaultdb?ssl-mode=REQUIRED
```

## 2. Import the project into Vercel

1. Push this repository to GitHub.
2. In Vercel: **Add New → Project → Import** the repository.
3. Leave the build settings as they are — `vercel.json` already sets them
   (install `npm install --legacy-peer-deps`, build `vite build`, output `dist`).

## 3. Add environment variables

In Vercel: **Project → Settings → Environment Variables** (apply to Production and Preview):

| Name | Value |
|---|---|
| `DATABASE_URL` | The connection URI from step 1, e.g. `mysql://user:password@host:port/dbname?ssl-mode=REQUIRED` |
| `DB_SSL` | `true` |
| `DB_SSL_CA` | **Aiven only:** the full text of `ca.pem` (download it from the Aiven service page; paste the whole file, including the `BEGIN`/`END` lines) |

Instead of `DATABASE_URL` you can set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` and `DB_NAME` separately.

## 4. Deploy

Click **Deploy** (or push to GitHub). On the first API request the server creates all tables and
seeds the demo data automatically. Open `https://<your-project>.vercel.app/api/health` — it should show
`{"status":"ok","database":"mysql",...}`.

Log in with a demo account:

| Role | Email | Password |
|---|---|---|
| Admin | admin@example.com | admin123 |
| Project manager | manager@example.com | manager123 |
| Team member | member@example.com | member123 |

> These demo passwords are public. Change them (Settings → Password) or delete the demo users before
> sharing the site with anyone.

## Troubleshooting

- **"The server could not connect to the database"** — check `DATABASE_URL`, and that the database allows
  connections from anywhere (`0.0.0.0/0`); Vercel functions don't have fixed IP addresses.
- **Certificate errors** — set `DB_SSL_CA` (Aiven), or confirm `DB_SSL=true` (TiDB).
- Check function logs in Vercel: **Project → Deployments → (latest) → Functions / Logs**.
