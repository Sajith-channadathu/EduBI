// Stage 4 end-to-end check: the intelligence engine admin and the approval of one discovered
// article that updates several related records. Usage: node scripts/e2e/engine.mjs [width] [outdir]
import puppeteer from 'puppeteer-core';
const width = Number(process.argv[2] || 1440);
const out = process.argv[3] || '/tmp/shots4/engine';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width, height: 900 });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
const base = process.env.E2E_BASE || 'http://localhost:8765/site/index.html';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const go = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await wait(450); };
const clickText = async (text, tag = 'button') => { const [el] = await p.$$(`xpath/.//${tag}[contains(normalize-space(.), "${text}")]`); if (!el) throw new Error('no ' + tag + ' ' + text); await el.evaluate((e) => e.click()); await wait(250); };
const shot = (name) => p.screenshot({ path: `${out}/${name}.png`, fullPage: true });
const body = () => p.evaluate(() => document.body.innerText);

await p.goto(base + '#/admin/eng-activity', { waitUntil: 'networkidle0' });
await shot('01-discovery-activity');
for (const [i, s] of ['eng-featured', 'eng-schedule', 'eng-scoring', 'eng-clusters', 'eng-entities', 'eng-watchlists', 'eng-trends', 'eng-queries', 'eng-providers', 'eng-new-sources', 'eng-permissions'].entries()) {
  await go('/admin/' + s); await shot(`${String(i + 2).padStart(2, '0')}-${s}`);
}

// Re-ranking: lower the commercial weight and check the scoring page re-computes.
await go('/admin/eng-featured');
const leadBefore = await p.evaluate(() => document.querySelector('.admin-body section.panel b')?.textContent);
await go('/admin/eng-scoring');
await p.evaluate(() => { const r = document.querySelector('input[aria-label="Commercial significance weight"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(r, '5'); r.dispatchEvent(new Event('input', { bubbles: true })); });
await wait(300);
await go('/admin/eng-featured');
const leadAfter = await p.evaluate(() => document.querySelector('.admin-body section.panel b')?.textContent);
console.log('lead before:', leadBefore, '| after commercial weight 5:', leadAfter);
await go('/admin/eng-scoring'); await clickText('Reset to brief defaults');

// Approve one discovered article and publish it.
await go('/admin/eng-inbox');
await clickText('OFG Education enters GCC schools market');
await shot('13-inbox-candidate-open');
await clickText('Prepare review bundle');
await shot('14-review-bundle');
await clickText('Approve all remaining');
await clickText('Publish approved changes');
await shot('15-published');
const links = await p.$$eval('#bundle .wf-links a', (as) => as.map((a) => [a.textContent, a.getAttribute('href')]));
console.log('created:', links.map((l) => l[0]).join(' | '));
let n = 16;
for (const [, href] of links) {
  const h = href.replace(/^#/, '');
  await go(h);
  const t = await body();
  console.log(h, '→ mentions OFG:', /OFG Education/.test(t));
  await shot(`${n++}-after-${h.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '')}`);
}
for (const h of ['/news', '/admin/eng-history', '/admin/eng-logs', '/admin/audit']) {
  await go(h); const t = await body();
  console.log(h, '→ mentions OFG:', /OFG Education/.test(t));
  await shot(`${n++}-after-${h.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '')}`);
}
console.log('page errors:', errors.length ? errors : 'none');
await b.close();
