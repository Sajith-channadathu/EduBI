import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: Number(process.argv[2] || 1440), height: 900 });
p.on('pageerror', e => console.log('pageerror', e.message));
const base = 'http://localhost:8765/site/index.html';
const go = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await new Promise(r => setTimeout(r, 400)); };
const click = async (text) => { const [el] = await p.$$(`xpath/.//button[normalize-space(text())="${text}"]`); if (!el) throw new Error("no button " + text); await el.evaluate((e) => e.click()); await new Promise(r => setTimeout(r, 200)); };
await p.goto(base + '#/admin/workflow', { waitUntil: 'networkidle0' });
await click('Run news agent (simulation)');
await p.screenshot({ path: '/tmp/shots3/workflow/1-agent-bundle-awaiting-review.png', fullPage: true });
const edits = await p.$$('xpath/.//button[normalize-space(text())="Edit"]');
await edits[1].click(); await new Promise(r => setTimeout(r, 200));
const inp = await p.$('input[aria-label="Edit Capacity (seats)"]');
await inp.click({ clickCount: 3 }); await inp.type('1850');
await click('Save and approve');
await click('Approve all remaining');
await click('Apply approved changes');
await p.screenshot({ path: '/tmp/shots3/workflow/2-applied-with-links.png', fullPage: true });
console.log(await p.$eval('.admin-body h2', e => e.textContent));
let n = 0;
for (const h of ['/news', '/projects?country=SA', '/org/sandline-schools?tab=activity', '/country/sa', '/newsletter', '/admin/newsletter', '/admin/audit', '/intelligence/monitor?days=7', '/']) {
  await go(h);
  const t = await p.evaluate(() => document.body.innerText);
  console.log(h, '→ found:', /Riyadh East|first Saudi school|east Riyadh/.test(t));
  await p.screenshot({ path: `/tmp/shots3/workflow/${3 + n++}-after-${h.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home'}.png`, fullPage: true });
}
await go('/org/sandline-schools?tab=fields'); await p.screenshot({ path: '/tmp/shots3/workflow/12-after-operator-field-history.png', fullPage: true });
await b.close();
