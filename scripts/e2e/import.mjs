// Manual research import on the static site: paste CSV, import, review and publish.
// Usage: E2E_BASE=http://localhost:8790/index.html node scripts/e2e/import.mjs [outdir]
import puppeteer from 'puppeteer-core';
const base = process.env.E2E_BASE || 'http://localhost:8765/site/index.html';
const out = process.argv[2] || '/tmp/shots5';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
const errors = []; p.on('pageerror', (e) => errors.push(e.message));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const click = async (t) => { const [el] = await p.$$(`xpath/.//button[contains(normalize-space(.), "${t}")]`); if (!el) throw new Error('no button ' + t); await el.evaluate((e) => e.click()); await wait(300); };
await p.goto(base + '#/admin/status', { waitUntil: 'networkidle0' });
await p.screenshot({ path: `${out}/01-feature-status.png`, fullPage: true });
await p.evaluate(() => { location.hash = '/admin/eng-import'; }); await wait(400);
await click('Insert an example');
await click('Import');
console.log('status:', await p.$eval('[role=status]', (e) => e.textContent));
await p.screenshot({ path: `${out}/02-manual-import.png`, fullPage: true });
await p.evaluate(() => { location.hash = '/admin/eng-inbox'; }); await wait(400);
await click('Acme Schools plans 1,500-seat campus');
await click('Prepare review bundle'); await click('Approve all remaining'); await click('Publish approved changes');
const links = await p.$$eval('#bundle .wf-links a', (as) => as.map((a) => a.textContent));
console.log('created:', links.join(' | '));
await p.screenshot({ path: `${out}/03-import-published.png`, fullPage: true });
const robots = await p.$eval('meta[name=robots]', (m) => m.content).catch(() => 'missing');
console.log('meta robots:', robots, '| page errors:', errors.length ? errors : 'none');
await b.close();
