// End-to-end test of the local application (Next.js server + PostgreSQL).
// Usage: E2E_BASE=http://localhost:3000/ node scripts/e2e/local.mjs [outdir]
// Checks: first start seeds the database; a manual import is published and survives a reload;
// a simulation cycle, a backup and a Bluehost update export run from the admin.
import puppeteer from 'puppeteer-core';
const base = process.env.E2E_BASE || 'http://localhost:3000/';
const out = process.argv[2] || '/tmp/shots-local';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
const errors = []; p.on('pageerror', (e) => errors.push(e.message));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const click = async (t) => { const [el] = await p.$$(`xpath/.//button[contains(normalize-space(.), "${t}")]`); if (!el) throw new Error('no button ' + t); await el.evaluate((e) => e.click()); await wait(300); };
const badge = () => p.$eval('.save-badge', (e) => e.textContent).catch(() => 'no badge');
const api = (u) => p.evaluate((u) => fetch(u).then((r) => r.json()), u);
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); if (!cond) process.exitCode = 1; };

await p.goto(base, { waitUntil: 'networkidle0' });
await wait(1500);
let h = await api('/api/health');
ok(Object.values(h.records).reduce((a, n) => a + n, 0) > 50, `first start seeded the database (${JSON.stringify(h.records)})`);
console.log('badge:', await badge());

await p.evaluate(() => { location.hash = '/admin/eng-import'; }); await wait(500);
await click('Insert an example');
await click('Import');
await p.evaluate(() => { location.hash = '/admin/eng-inbox'; }); await wait(500);
await click('Acme Schools plans 1,500-seat campus');
await click('Prepare review bundle'); await click('Approve all remaining'); await click('Publish approved changes');
await wait(1500);
console.log('badge:', await badge());
await p.screenshot({ path: `${out}/01-published.png`, fullPage: true });

// Reload: everything must come back from the database.
await p.reload({ waitUntil: 'networkidle0' }); await wait(1000);
const st = await api('/api/state');
ok(st.collections.articles.some((a) => /Acme Schools/.test(a.headline)), 'published article is in the database after reload');
ok(st.collections.organisations.some((o) => /Acme Schools/.test(o.name)), 'new organisation is in the database');
ok(st.appState.desk?.imported?.candidates?.length === 1, 'manual import kept in the desk state');
ok(st.appState.desk?.publications?.length === 1, 'publication history kept');
ok(Array.isArray(st.enquiries) && st.enquiries.length > 0, `enquiry inbox stored privately (${st.enquiries?.length})`);
await p.evaluate(() => { location.hash = '/news'; }); await wait(600);
const onNews = await p.evaluate(() => document.body.innerText.includes('Acme Schools'));
ok(onNews, 'article shows on the News page after reload');
await p.evaluate(() => { location.hash = '/admin/eng-publish'; }); await wait(600);
await p.screenshot({ path: `${out}/02-after-reload.png`, fullPage: true });

// Admin › Local app and export
await p.evaluate(() => { location.hash = '/admin/local'; }); await wait(800);
await click('Run research cycle');
await p.waitForFunction(() => /Research cycle \(simulation\): (done|failed)/.test(document.body.innerText), { timeout: 180000 });
console.log(await p.$eval('.notice.small:last-of-type', (e) => e.textContent).catch(() => ''));
h = await api('/api/health'); ok(h.cycles >= 1, `simulation cycle stored (${h.cycles})`);
await click('Back up database now');
await p.waitForFunction(() => /Backup: (done|failed)/.test(document.body.innerText), { timeout: 120000 });
ok(await p.evaluate(() => /Backup: done/.test(document.body.innerText)), 'backup from the admin');
await click('Export Bluehost update package');
await p.waitForFunction(() => /Bluehost update package: (done|failed)/.test(document.body.innerText), { timeout: 600000 });
ok(await p.evaluate(() => /Bluehost update package: done/.test(document.body.innerText)), 'Bluehost update export from the admin');
await p.screenshot({ path: `${out}/03-local-admin.png`, fullPage: true });
console.log('page errors:', errors.length ? errors : 'none');
await b.close();
