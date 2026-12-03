# EduBI test site on Bluehost: deployment guide

Site: **https://edubi.olmec-consulting.com** (the empty environment on the existing Bluehost hosting account)
Package: **EduBI-Bluehost-Test.zip**

## What the package is

The package is a static copy of the complete EduBI portal and the demonstration admin. That covers every page, the navigation, search, filters and linked records, the engine admin sections, the approval workflow and manual research import. It contains HTML, CSS, JavaScript and three configuration files. The site needs no Node.js, PHP, database or cron job on Bluehost.

| File | Purpose |
|---|---|
| `index.html` | The whole portal. Pages are addressed after a `#`, for example `/#/news`. |
| `_next/` | Scripts and styles. File names change with every build, so browsers never use stale copies. |
| `404.html` | Not-found page. |
| `.htaccess` | Blocks search engines (`X-Robots-Tag`), forces HTTPS, turns off directory listings, sets caching and refuses sensitive file types. |
| `robots.txt` | `Disallow: /` for all crawlers. Every page also carries `<meta name="robots" content="noindex, nofollow">`. |
| `edubi-build.json` | Build date and mode, for checking which version is live. |

The packaging script refuses to build the ZIP if it finds any of the following: API keys, database credentials, `.env`, `.sql` or dump files, or enquiry and subscriber records. Paid APIs are switched off in this build.

**Demonstration only.** On the static site, admin actions, approvals, imports and form submissions work in the visitor's browser tab. Nothing is sent to a server or saved, and a reload resets them. **Admin, then Feature status** shows what is demonstration and what is fully working.

## 1. Find the site's document root

1. Log in to Bluehost and open **Websites**. Find `edubi.olmec-consulting.com` and open **Settings**. (Alternatively, open **Advanced**, which is cPanel, then **Domains**.)
2. Note the **document root** folder, for example `/home2/<account>/public_html/edubi` or `/home2/<account>/edubi.olmec-consulting.com`.
3. Make sure that folder belongs to this test site only, and not to the main WordPress site.

## 2. First upload

1. In cPanel, open **File Manager** and go to the document root.
2. If the folder contains placeholder files from the empty environment (for example `index.php`, `default.html` or `cgi-bin`), select them and choose **Compress** to keep a backup, then delete the placeholders. Leave `cgi-bin` and `.well-known` in place if they exist.
3. Click **Upload** and choose `EduBI-Bluehost-Test.zip`. Wait until the upload shows 100%.
4. Back in File Manager, select the ZIP and click **Extract**. Extract it into the document root itself, not into a subfolder. `index.html`, `.htaccess` and `_next` must sit directly in the document root.
5. Delete the uploaded ZIP.
6. Hidden files: File Manager hides `.htaccess` by default. To check that it's there, open **Settings** (top right) and tick **Show hidden files (dotfiles)**.
7. Open https://edubi.olmec-consulting.com. The EduBI homepage should load. Check that `/#/admin` and `/#/admin/status` open too.

**SSL.** If the browser warns about the certificate, open **Websites**, then **Security** (or cPanel, then **SSL/TLS Status**), and run AutoSSL for the subdomain. The `.htaccess` redirect to HTTPS only takes effect once the certificate is active.

## 3. Password protection (recommended)

1. In cPanel, open **Files**, then **Directory Privacy**.
2. Go to the document root folder and click **Edit**.
3. Tick **Password protect this directory**, give the area a name (for example "EduBI test"), and click **Save**.
4. Under **Create User**, enter a username and a strong password, then click **Save**.
5. Open the site in a private browser window. It should now ask for the username and password.

cPanel writes the protection lines into the site's `.htaccess`. **Update packages do not contain an `.htaccess` file**, so updating the site never removes the protection. Re-upload the full `EduBI-Bluehost-Test.zip` only for a fresh install. If you do, apply Directory Privacy again afterwards.

## 4. Checking that indexing is blocked

- https://edubi.olmec-consulting.com/robots.txt should show `Disallow: /`.
- In the browser developer tools, the page response headers should include `X-Robots-Tag: noindex, nofollow, noarchive`.
- Don't submit the site to Google Search Console. Don't link to it from public pages.

## 5. Updating the site

Updates come from the local EduBI application on the Windows laptop:

1. In the local app, approve the content you want to publish.
2. Run **`export-bluehost.bat`**. It writes the approved content from the local database into the build and creates `dist\EduBI-Bluehost-Update.zip`. Enquiries, subscribers, keys and database files are never included.
3. In cPanel File Manager, open the document root. Rename the old `_next` folder to `_next-old` so you can roll back.
4. Upload `EduBI-Bluehost-Update.zip` to the document root and extract it. Allow it to overwrite `index.html`, `404.html`, `robots.txt` and `edubi-build.json`.
5. Check the site in a private window. Open `/edubi-build.json` and confirm the new build date.
6. Delete `_next-old` and the uploaded ZIP.

**Rollback:** delete the new `_next` folder, rename `_next-old` back to `_next`, and restore the previous `index.html` from the earlier ZIP.

## 6. Bluehost facilities: what can be used later

| Facility | Use now | Possible later use |
|---|---|---|
| File Manager or FTP | Upload packages | An automated SFTP upload from the laptop's export script, once FTP credentials are stored securely on the laptop. |
| Cron jobs | Not needed | Cron runs shell or PHP on Bluehost, not Node.js. It could do housekeeping, for example a nightly check that the site is up, or pulling a prepared package from private storage. **The research engine is not run on Bluehost cron.** It runs on the laptop (Windows Task Scheduler), and later on a production host. |
| MySQL or phpMyAdmin | Not used | The engine is designed for PostgreSQL, so it does not use Bluehost MySQL. A small PHP form receiver could store test-site enquiries in MySQL, but this is not recommended without a privacy review. |
| Backups | Bluehost backs up the files | The source of truth is the laptop database, backed up with `backup-edubi.bat`. |
| Node.js or PostgreSQL | Not assumed | If Bluehost offers Node.js through cPanel "Setup Node.js App", the local build could run there. This has not been relied on or tested. |

## 7. Moving to production later

The same code base builds both targets. `EDUBI_TARGET=static` produces this package, and `EDUBI_TARGET=local` runs the full server with PostgreSQL. A production host only needs Node.js 20 or later and PostgreSQL 16, which most managed platforms offer, plus a domain pointed at it. The database schema (`db/schema.sql`), the API routes and the engine move over unchanged. The hash-based page addresses (`/#/news`) can be switched to normal URLs at that point, because a server can handle them.
