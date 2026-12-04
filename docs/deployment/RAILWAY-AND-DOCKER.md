# Hosting the complete EduBI application: Railway, or Docker Compose

This guide covers the full EduBI application: the portal, the admin, PostgreSQL, the research engine and the scheduled jobs. It runs on Railway, or on any Linux server or Windows laptop with Docker. To compare the platforms first, read `HOSTING-COMPARISON.md`.

Paid APIs stay **disabled**. Research cycles run in simulation mode, which costs nothing. Nothing here buys hosting for you: every account and every payment step is yours to take.

## Files

| File | Purpose |
|---|---|
| `Dockerfile` | Builds the complete application. It uses the same build as the laptop app (`EDUBI_TARGET=local`) and includes `pg_dump` for backups. |
| `docker-compose.yml` | Runs four services: `db` (PostgreSQL 18 with pgvector), `web` (the portal), `scheduler` (cycles and backups) and optional `caddy` (HTTPS). |
| `.env.example` | Lists every setting. Copy it to `.env` for Compose. |
| `deploy/railway/web.variables.env`, `scheduler.variables.env` | Variables to paste into Railway. |
| `scripts/deploy/migrate.mjs` | Installs or updates the database schema without asking questions. It runs on every start. |
| `scripts/deploy/server.mjs` | Runs the migrations, then starts the portal on `0.0.0.0:$PORT`. |
| `scripts/deploy/scheduled-jobs.mjs` | `cycle` runs one research cycle. `backup` runs one backup. `loop` runs both on a timetable. |
| `src/middleware.local.ts` | Puts the site-wide password on the whole site, admin and API. It is not in the Bluehost build. |

## Environment variables

| Variable | Needed | Meaning |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string. On Railway, `${{Postgres.DATABASE_URL}}`. Compose builds it from `POSTGRES_PASSWORD`. |
| `EDUBI_SITE_PASSWORD` | yes | Password for the whole site. The server does not start without it. |
| `EDUBI_SITE_USER` | no | Username for the site. The default is `edubi`. |
| `EDUBI_PAID_APIS` | no | Leave it as `disabled`. Set `approved` only after you approve paid APIs. |
| `ANTHROPIC_API_KEY`, `BRAVE_API_KEY`, `TAVILY_API_KEY` | no | Needed only with `approved`. |
| `EDUBI_CYCLE_PROVIDER` | no | The default is `simulation`. After approval, `claude`, `brave` or `tavily`. |
| `EDUBI_TIMEZONE` | no | Time zone for slot names and the Compose timetable. The default is `Asia/Dubai`. |
| `EDUBI_CYCLE_TIMES`, `EDUBI_BACKUP_TIME`, `EDUBI_BACKUP_KEEP` | no | Compose scheduler only. The defaults are `07:00,12:30,18:30`, `02:00` and `14`. |
| `PORT` | no | Railway sets it. The default is 3000. |

## A. Railway

### A1. Put the code on GitHub (once)

Railway deploys from a GitHub repository. EduBI is not in GitHub yet.

1. Create a **private** repository, for example `edubi-portal`.
2. Push the `prototype` folder to it:

   ```
   git remote add origin https://github.com/<you>/edubi-portal.git
   git push -u origin main
   ```

If you would rather not use GitHub, the Railway CLI can upload the folder directly. Run `railway up` from the project folder. There is no automatic redeploy on push in that case.

### A2. Create the project (about 15 minutes, in the Railway dashboard)

1. Sign in at railway.com with GitHub. The trial starts with a one-time $5 credit for 30 days. Do not add a payment method until you decide to continue.
2. **New Project › Deploy PostgreSQL.** Keep the service named **Postgres**. Version 16, 17 or 18 all work.
3. **Create the web service.**
   1. Choose **+ Create › GitHub Repo › edubi-portal** and name the service `edubi-web`.
   2. Railway finds the `Dockerfile` and uses it. No build or start command is needed.
   3. Open **Variables › Raw Editor**, paste `deploy/railway/web.variables.env`, then set a real `EDUBI_SITE_PASSWORD`.
   4. Open **Settings**:
      - Set **Healthcheck Path** to `/api/ping`.
      - Under **Networking › Generate Domain**, create the domain. It looks like `edubi-web-production.up.railway.app`.
   5. **Deploy.** The first deploy installs the schema. Watch the deploy logs for `[migrate] schema ready` and then `Ready`.
4. **Create the scheduler service.**
   1. Choose **+ Create › GitHub Repo › edubi-portal** again and name the service `edubi-scheduler`.
   2. Open **Variables › Raw Editor** and paste `deploy/railway/scheduler.variables.env`.
   3. Open **Settings**:
      - Set **Custom Start Command** to `node scripts/deploy/scheduled-jobs.mjs cycle`.
      - Set **Cron Schedule** to `30 2,8,14 * * *`. Railway cron runs in UTC, so this is 06:30, 12:30 and 18:30 in Dubai.
      - Leave **Healthcheck Path** empty.
   4. The job runs a cycle and exits. Railway skips a run if the previous one is still going.
5. **Turn on database backups.** Open **Postgres › Backups** and choose a daily schedule. Railway keeps daily backups for 6 days.
6. **Set a spending limit.** This applies after you upgrade to Hobby. Open **Workspace › Usage** and set a hard limit, for example $10.

Then open the domain. Your browser asks for the username (`edubi`) and the password. On the first visit, the built-in portal data is copied into the database, exactly as on the laptop.

### A3. Day to day

- **Deploy a change.** Push to GitHub. Both services rebuild, and the migrations run on start.
- **Run a cycle now.**
  - From the admin: **Admin › Local app and export › Run research cycle**.
  - Or in Railway: **edubi-scheduler › Cron › Run now**, or `railway cron run`.
- **Pause automation.** Use the switch in the admin. Scheduled runs are skipped while it is on.
- **Logs.** In each service's **Deployments › View logs**.

### A4. Backups and restore on Railway

| Method | How | Restore |
|---|---|---|
| Railway volume backup (whole database) | Postgres › Backups, on a schedule or manually | Choose **Restore** next to the backup, review the staged change, then **Deploy** |
| JSON backup of the application data | Admin › Local app and export › **Download backup (JSON)** | `node scripts/local/restore.mjs <file> --yes`, with `DATABASE_URL` set to the database's **public** URL. Or use Restore-Database.bat on the laptop. |
| Full `pg_dump` from your laptop | `pg_dump "<DATABASE_PUBLIC_URL>" -Fc -f edubi.dump`. Use a pg_dump version at least as new as the server. | `pg_restore --clean --if-exists --no-owner -d "<DATABASE_PUBLIC_URL>" edubi.dump` |

`DATABASE_PUBLIC_URL` is shown under Postgres › Variables. Using it costs egress (about $0.05 per GB, and a backup is under 1 MB today).

The **Back up database now** button writes the backup inside the container, and that copy is lost at the next deploy. Online, use **Download backup** instead.

Backups contain the private enquiry inbox. Keep them in your own secure storage.

**Move from Railway to a VPS or the laptop:**

1. Download a JSON backup.
2. Start the Compose stack on the new machine.
3. Copy the backup into the container and restore it:

   ```
   docker compose cp backup.json web:/tmp/b.json
   docker compose exec web node scripts/local/restore.mjs /tmp/b.json --yes
   ```

## B. Docker Compose: any Linux server, or a Windows laptop

### B1. Windows laptop

1. Install **Docker Desktop** (free for personal use and small businesses) and restart.
2. Unzip the EduBI folder, for example to `C:\EduBI`. In that folder, copy `.env.example` to `.env`, then set `POSTGRES_PASSWORD` and `EDUBI_SITE_PASSWORD`.
3. In PowerShell, in that folder, run:

   ```
   docker compose up -d --build
   ```

4. Open http://localhost:3000. Only this computer can reach it.

The Compose setup and the existing Windows app (Install-EduBI.bat with PostgreSQL installed on Windows) are independent. Use one or the other. To move data between them, use a JSON backup and `restore.mjs`.

### B2. Linux VPS (Hetzner, DigitalOcean, Oracle)

1. **Prepare a server** running Ubuntu 24.04 with at least 2 GB RAM (4 GB is comfortable). Point a DNS name at it, for example `edubi.yourdomain.com`.
2. **Install Docker:**

   ```
   curl -fsSL https://get.docker.com | sh
   ```

3. **Open the firewall** for ports 22, 80 and 443 only. On Oracle, the VCN security list also needs to allow 80 and 443.
4. **Get the code.** Use `git clone` of your private repository, or copy the folder up.
5. **Configure.** Run `cp .env.example .env`, then set:
   - `POSTGRES_PASSWORD`
   - `EDUBI_SITE_PASSWORD`
   - `EDUBI_DOMAIN=edubi.yourdomain.com`
6. **Start with HTTPS.** Caddy obtains the certificate automatically:

   ```
   docker compose --profile https up -d --build
   ```

7. **Update later:**

   ```
   git pull && docker compose --profile https up -d --build
   ```

### B3. Backups with Compose

- The `scheduler` service makes a backup every day at 02:00 (Dubai time). Each backup is a `pg_dump` file plus a JSON copy. It keeps the newest 14.
- To copy the backups off the server:

  ```
  docker compose cp web:/app/backups ./backups
  ```

  Then copy that folder somewhere else. A backup that stays on the same server does not protect you if the server is lost.
- To make a backup now:

  ```
  docker compose exec scheduler node scripts/deploy/scheduled-jobs.mjs backup
  ```

- To restore one:

  ```
  docker compose exec web node scripts/local/restore.mjs /app/backups/<file> --yes
  ```

  A safety backup of the current data is made first.

### B4. Useful commands

| Task | Command |
|---|---|
| Status | `docker compose ps` |
| Logs | `docker compose logs -f web scheduler` |
| Run a cycle now | `docker compose exec scheduler node scripts/deploy/scheduled-jobs.mjs cycle` |
| Stop everything (data is kept) | `docker compose down` |
| Delete everything, including the database | `docker compose down -v` (take a backup first) |

## What was tested (4 December 2026)

I built the Docker image and started the Compose stack (PostgreSQL 18.7 with pgvector) in a clean environment, then checked the following:

- The schema installed automatically: 56 tables, pgvector on.
- `/api/ping` answered without a password. Every other page and API returned 401 without the password, 401 with a wrong password, and 200 with the right one.
- The browser test ran with the password (`scripts/e2e/local.mjs` flow), with these results:
  - The first visit seeded the database.
  - A manual research import was published, and it was still there after a reload: the article, the new organisation and the desk history.
  - The private enquiry inbox was stored.
  - A simulation cycle ran from the admin and produced 24 candidates and 4 featured recommendations.
  - There were no page errors.
- A paid provider was refused with 403 while paid APIs were disabled.
- The scheduler ran a cycle and a backup in `cycle`, `backup` and timetable (`loop`) modes.
- Backup and restore round trip: I took a JSON backup and deleted all articles. Restoring the backup brought back all 24, and a safety backup was made first.
- `npm test` passed: 117 tests. Typecheck passed, and the static Bluehost build is unchanged (no middleware in it).

These were **not** tested here:

- The Alpine `postgresql18-client` package, because the package mirror is blocked in my build environment, so the test image used the JSON backup path only.
- A real Railway deployment, which needs your account.
