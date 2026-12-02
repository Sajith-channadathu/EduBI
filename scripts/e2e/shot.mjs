// usage: node shot.mjs <baseUrl> <outDir> <width> route1 route2 ...
import puppeteer from 'puppeteer-core';
const [base, outDir, width, ...routes] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));
page.on('requestfailed', (r) => errors.push('[reqfail] ' + r.url()));
await page.setViewport({ width: Number(width), height: 900 });
for (const r of routes) {
  await page.goto(base + '#' + r, { waitUntil: 'networkidle0' });
  await page.evaluate(() => new Promise((res) => setTimeout(res, 300)));
  const name = (r.replace(/[^a-z0-9]+/gi, '_') || 'home') + `_${width}.png`;
  await page.screenshot({ path: `${outDir}/${name}`, fullPage: true });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const h1 = await page.evaluate(() => document.querySelector('h1, h2')?.textContent);
  console.log(r, 'overflow:', overflow, 'h:', h1?.slice(0, 60));
}
console.log(errors.filter(e => !e.includes('fonts.g')).join('\n') || 'no errors');
await browser.close();
