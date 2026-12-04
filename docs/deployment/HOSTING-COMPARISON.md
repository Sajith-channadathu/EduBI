# EduBI: one low-cost platform for the complete application

Prepared 4 December 2026. Prices were checked on the providers' own pages that day. They exclude VAT and can change.

## Short answer

**Use Railway.** The application runs there unchanged. You need one Railway project with three parts:

- the portal (web service)
- PostgreSQL
- a small scheduled service for the daily research cycles.

Expect **$0 for roughly the first month** on the $5 trial credit. After that, expect **about $5 to $8 a month** on Hobby. You can delete the project at any time, and there is no contract.

Keep the Docker Compose setup as your exit route. The same files run on a Hetzner server for about €6 a month, or on your Windows laptop.

## Does EduBI depend on Supabase?

**No.** I checked the code, not the documents:

- **Database access.** The application talks to the database through the standard `pg` (node-postgres) driver, in `src/server/db.ts` and `scripts/local/*.mjs`. It works with any PostgreSQL connection string.
- **No Supabase code.** There is no Supabase client, Supabase Auth, Storage, Realtime, Edge Functions, `auth.uid()` row-level-security policies, `pg_net` or `pg_cron` anywhere in `src/`, `scripts/` or `db/`.
- **Extensions.** The only extensions are `pg_trgm` and `citext`, which are standard PostgreSQL contrib extensions available everywhere. `vector` (pgvector) is optional: the schema skips it when it is missing and uses trigram matching instead.
- **Background jobs** are plain Node scripts. On the laptop they run from Windows Task Scheduler. Hosted, they run from Railway cron or the Compose `scheduler` service.
- **AI and search** call the Anthropic, Brave and Tavily APIs directly, and only when you approve paid APIs.

The PRD mentions Supabase as a possible production platform, but nothing that has been built uses it. Ordinary PostgreSQL 16, 17 or 18 is enough.

## What had to change for hosting (small, no redesign)

| Item | Laptop app (before) | Hosted (added now) |
|---|---|---|
| Sign-in | None. The app listened on 127.0.0.1 only. | One username and password for the whole site, admin and API (`EDUBI_SITE_PASSWORD`). The portal is one page with `#/admin` routes, so the admin can't have its own login without new development. This matches the password on the Bluehost test site. |
| Settings | `.env.local` | The same variables, read from the environment. |
| Migrations | `Install-EduBI.bat`, which asks for the postgres password | `scripts/deploy/migrate.mjs`, which runs on every start without asking questions. It uses the same `db/schema.sql` and `db/local-app.sql`. |
| Server | `next start` on 127.0.0.1 | `scripts/deploy/server.mjs`, which runs on 0.0.0.0 and the platform's `$PORT` |
| Daily jobs | Windows Task Scheduler | `scripts/deploy/scheduled-jobs.mjs`, run by Railway cron or the Compose scheduler |
| Backups | The `backups` folder on the laptop | Railway's database backups, plus a new **Download backup (JSON)** button in Admin › Local app, plus `pg_dump` from your laptop |

The Windows laptop app and the Bluehost static build work exactly as before.

## Comparison

| | Railway (trial, then Hobby) | Oracle Cloud Always Free | Hetzner CX23 (4 GB) | DigitalOcean (4 GB) |
|---|---|---|---|---|
| Monthly cost | Trial: one-time $5 credit for 30 days. Hobby: $5 a month, which includes $5 of usage. EduBI's estimated usage is $5 to $8 in total. | $0 | €5.49 + IPv4 (about €6) | $24 (2 GB: $12 to $18) |
| Commitment | None. Usage is billed by the second, and you can delete the project at any time. | None, but a card is needed to sign up. | None. Hourly billing, delete any time. | None. Delete any time. |
| Resources | Up to 1 GB RAM per service on the trial, more on Hobby. Database volume 0.5 GB on the trial, 5 GB on Hobby. | ARM: about 2 OCPU and 12 GB, after Oracle reduced the free allowance in 2026. 200 GB disk. | 2 vCPU, 4 GB, 40 GB | 2 vCPU, 4 GB, 80 GB |
| Your setup work | About 15 minutes in a web console. No server to maintain. | About half a day: VM, firewall rules, Docker, HTTPS, updates. | About 1 to 2 hours: Docker, firewall, HTTPS (Caddy is included), updates. | Same as Hetzner |
| HTTPS and domain | Automatic `*.up.railway.app`, or a custom domain | You set it up (Caddy profile included) | You set it up (Caddy profile included) | You set it up (Caddy profile included) |
| Deploy from GitHub | Built in: every push redeploys | Manual (`git pull && docker compose up -d --build`) | Manual | Manual (or App Platform at a higher price) |
| Scheduled jobs | Railway cron service (UTC) | Compose scheduler | Compose scheduler | Compose scheduler |
| Database backups | Railway volume backups (daily, weekly or monthly; restore with one click), JSON download, and `pg_dump` over the public URL | Your own, using the Compose daily backup plus a copy off the server | Your own, or Hetzner backups (+20%) | Your own, or Droplet backups (+20 to 30%) |
| Main risks | Usage-based bill, which you can cap with a spending limit. The trial has small limits. | Free capacity is often unavailable ("out of host capacity"). Idle free VMs can be reclaimed. Account approval is unpredictable. | You maintain the server. EU data centres (Germany, Finland). | Highest price of the four |

### Compatibility with each part of EduBI

Railway, Oracle, Hetzner and DigitalOcean run the same Docker image, so compatibility is the same on all four. The difference is who runs the server.

| Requirement | Status | Note |
|---|---|---|
| Next.js and Node.js | ✓ | Node 22 and the Next.js 15 server, built from the `Dockerfile` |
| PostgreSQL | ✓ | Railway Postgres, or `pgvector/pgvector:pg18` in Compose. Works with PostgreSQL 16, 17 and 18. |
| Existing migrations | ✓ | They run automatically on start and are safe to run again. Tested on a fresh PostgreSQL 18 database (56 tables). |
| Authentication | ✓ with a limit | One site-wide password. Individual user accounts and roles are not built yet (PRD backlog). |
| Admin dashboard | ✓ | Same admin. The Local app page now says "Hosted application". |
| Persistent data | ✓ | Database volume. Edits are kept after a restart or redeploy, with version history. |
| Manual research imports | ✓ | Tested: an import was published and was still there after a reload. |
| Editorial scoring and ranking | ✓ | Runs in the server's research engine |
| Featured content selection | ✓ | Tested: 4 featured recommendations from a cycle |
| AI intelligence engine | ✓ simulation, ready for live | Simulation mode costs nothing. Live Claude, Brave and Tavily need `EDUBI_PAID_APIS=approved` plus keys, which stay off until you approve them. |
| Scheduled daily research jobs | ✓ | Railway cron `30 2,8,14 * * *` (06:30, 12:30 and 18:30 Dubai), or the Compose scheduler at 07:00, 12:30 and 18:30 |
| GitHub deployment | ✓ on Railway | The code needs to be in a private GitHub repository first. It is not in GitHub today. |
| Backups and restoration | ✓ | Tested: JSON backup, delete, restore. `pg_dump` is in the image (see the guide). |
| Bluehost export | Not needed | It still works on the laptop. Online, the hosted portal replaces it. |

## Recommendation

1. **Now:** deploy to Railway on the trial. Follow `docs/deployment/RAILWAY-AND-DOCKER.md`, part A. No payment is needed until the $5 trial credit or the 30 days run out.
2. **If the test goes well:** upgrade to Hobby ($5 a month, including $5 of usage). Set a usage limit of, for example, $10 in Railway › Workspace › Usage, so the bill cannot run away.
3. **If you want a fixed price or more control later:** move to a Hetzner CX23 (about €6 a month) with the same Docker Compose files. Take a backup from Railway and restore it there, which takes about an hour.
4. **Skip Oracle Free Tier for this test.** It costs nothing, but the free allowance has been halved, ARM capacity is often unavailable, and idle free machines can be reclaimed. It also needs the most setup.

Sources: [Railway plans](https://docs.railway.com/pricing/plans), [Railway pricing FAQ](https://docs.railway.com/pricing/faqs), [Railway cron](https://docs.railway.com/cron-jobs), [Railway volume backups](https://docs.railway.com/volumes/backups), [Railway volumes](https://docs.railway.com/volumes/reference), [Oracle Always Free resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm), [Oracle free tier reduction (InfoQ)](https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/), [Hetzner price adjustment](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/), [DigitalOcean Droplet pricing](https://digitalocean.com/pricing/droplets).
