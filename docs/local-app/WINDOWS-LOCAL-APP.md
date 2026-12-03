# EduBI local application on Windows

This is the full EduBI application. It runs on your laptop, with Next.js and a PostgreSQL database. Every change you make is saved: admin edits, approvals, publishing, manual research imports, editorial settings and the enquiry inbox. From the local app you can export the approved content as a new package for the Bluehost test site.

The application is reachable from this computer only, at http://localhost:3000. It is not visible on your network or the internet.

Paid APIs stay **disabled**. That covers Claude web search, Claude summaries, Brave and Tavily. Research cycles run in **simulation mode**, which replays real search results recorded on 3 December 2026 at no cost. Live search is switched on only after you approve it (see "Paid APIs" below).

## 1. What to install (once)

| Software | Where | Notes |
|---|---|---|
| Node.js 20 LTS or newer | https://nodejs.org (Windows Installer, LTS) | Accept the defaults. |
| PostgreSQL 16 | https://www.postgresql.org/download/windows/ (EDB installer) | Accept the defaults (port 5432). **Write down the password you choose for the "postgres" user.** Stack Builder at the end is not needed. pgvector is optional. |

Both are free. Nothing is bought.

## 2. Install EduBI (once)

1. Unzip **EduBI-Local-App.zip** to a folder you keep, for example `C:\EduBI`. Avoid a OneDrive-synced folder.
2. Double-click **Install-EduBI.bat**. The installer does three things:
   - It installs the program files. This needs internet and takes a few minutes.
   - It asks once for the PostgreSQL "postgres" password. It then creates a separate `edubi` database and user with its own random password, which it saves in `.env.local`. The postgres password itself is not stored.
   - It builds the application.
3. When it says "EduBI is installed", the installation is complete.

If Windows SmartScreen warns about the .bat file, choose "More info", then "Run anyway". The scripts are plain text, so you can open them in Notepad to see what they do.

## 3. Daily use

| Double-click | What it does |
|---|---|
| **Start-EduBI.bat** | Starts EduBI and opens it in your browser. Keep the black window open while you work, and close it to stop EduBI. After an update it rebuilds automatically. |
| **Run-Research-Cycle.bat** | Runs one research cycle in simulation mode and saves it to the database. You can also do this from Admin › Local app and export. |
| **Backup-Database.bat** | Saves a backup in the `backups` folder (see section 4). |
| **Export-Bluehost-Update.bat** | Creates `dist\EduBI-Bluehost-Update.zip` with the approved content (see section 5). |

The first time EduBI starts, it copies the built-in portal data into the database. A small badge at the bottom right shows "Saved to database" after each change.

**Admin › Local app and export** shows:
- the database status and record counts
- how many earlier versions are kept
- the paid-API status
- buttons for a simulation cycle, a backup and both exports.

**Admin › Feature status** lists what fully works, what is demonstration only and what is disabled.

### Scheduled research cycles (optional)

**Schedule-Research-Cycles.bat** creates three Windows Task Scheduler tasks, at 07:00, 12:30 and 18:30 laptop time. They run in simulation mode while the laptop is on, even if EduBI is not open. They skip when "Pause automation" is switched on in the admin. **Remove-Research-Schedule.bat** removes them again.

## 4. Backup and restore

- **Backup-Database.bat** writes two files to `backups\`:
  - `edubi-<date>.dump` is a full PostgreSQL backup, made with pg_dump.
  - `edubi-<date>.json` holds the same application data as JSON, and can be restored without PostgreSQL tools.
- **Restore-Database.bat**:
  1. Close EduBI first.
  2. Pick a backup from the list and type RESTORE to confirm.
  3. The current data is backed up automatically before it is replaced, so a restore can be undone.
- **Reset-Database.bat** deletes the database and creates an empty one. It asks for the postgres password and for confirmation.

Backups contain the private enquiry inbox. Keep them on the laptop or in your own secure storage, and **never upload them to Bluehost**.

If PostgreSQL's tools are not found, only the JSON backup is made. You can fix this by adding a line like this to `.env.local`:

```
PG_BIN=C:\Program Files\PostgreSQL\16\bin
```

## 5. Updating the Bluehost test site from the local app

1. Approve and publish content in the local app, through the Candidate content inbox, manual research import or the admin editors.
2. Run **Export-Bluehost-Update.bat**, or use the button in Admin › Local app and export. This creates `dist\EduBI-Bluehost-Update.zip` and opens the folder.
3. Upload it as described in the Bluehost deployment guide, under "Updating the site". The update package has no `.htaccess`, so your password protection stays in place.

What the export contains:
- the published portal records, including approved live-pilot items
- the latest research cycle.

What the export never contains:
- enquiries or newsletter subscribers
- `.env.local`, API keys or database credentials
- backups.

The packager scans every file and refuses to build if it finds any of these. It also blocks search engines (robots.txt, meta robots and X-Robots-Tag).

**Export-Bluehost-Full.bat** builds a complete first-upload package (`EduBI-Bluehost-Test.zip`, which includes `.htaccess`). Use it only for a fresh site.

## 6. Paid APIs (disabled until you approve)

Nothing paid can run until you decide. When you approve activation:

1. Add the provider key and the approval to `.env.local`, for example:
   ```
   EDUBI_PAID_APIS=approved
   ANTHROPIC_API_KEY=...
   ```
   Keys are read only from this file and never leave the laptop.
2. Restart EduBI with Start-EduBI.bat. It rebuilds, and Admin › Local app and export then offers a "live research cycle".

Each cycle has a spending cap (default USD 2) and a request cap. Without `EDUBI_PAID_APIS=approved`, the runner refuses every paid provider.

## 7. How the data is stored

- The full production schema (`db/schema.sql`, 56 tables) is installed. pgvector is optional: without it, entity matching uses trigram similarity.
- The application currently stores each portal record as a complete JSON document in `app_records`, keyed by its permanent ID. Every earlier version goes to `app_record_history`, so history is never overwritten. The other tables are:
  - desk and workflow state: `app_state`
  - private records: `app_enquiries` and `app_subscribers`
  - research cycles: `app_engine_cycles`
  - export log: `app_exports`.
- Filling the typed production tables from these records is the next step toward production hosting. It needs no change to the interface or to the engine.

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| "Cannot reach the EduBI database" | Open Windows Services and start **postgresql-x64-16**. |
| Port 3000 in use | Change `PORT=3000` in `.env.local` to, for example, `PORT=3010`. |
| "Node.js is not installed" | Install Node.js 20 LTS, then open a new window. |
| Installer cannot connect with the postgres password | Re-enter it. It is the password chosen when PostgreSQL was installed. |
| Something looks wrong after an update | Run `Start-EduBI.bat --rebuild` from a Command Prompt in the EduBI folder. |

## 9. Moving to production hosting later

The same code base builds two ways:
- **Static export:** the Bluehost test site.
- **Node.js server with PostgreSQL:** this local app, or a production host.

Moving to a production host and your own domain needs:
- any host that runs Node.js 20 and PostgreSQL 16, for example a VPS or a managed platform
- a restored backup
- the same environment settings.

The portal does not need to be rebuilt or redesigned. Before going public, these are still needed: real user accounts and login, verified data, and approval of the paid APIs.
