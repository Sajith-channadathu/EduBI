// Starts the local application: builds it if needed, starts the Next.js server on this computer only
// (127.0.0.1), and opens the browser.
//   node scripts/local/start.mjs [--rebuild] [--no-open]
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { connect, isWin, requireEnv, root } from './lib.mjs';

requireEnv();
const args = new Set(process.argv.slice(2));
const port = process.env.PORT ?? '3000';
const url = `http://localhost:${port}/`;
const next = join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
const env = { ...process.env, EDUBI_TARGET: 'local', NEXT_PUBLIC_EDUBI_MODE: 'local', NEXT_TELEMETRY_DISABLED: '1' };

function newestSource() {
  let t = 0;
  const walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); const s = statSync(p); if (s.isDirectory()) walk(p); else t = Math.max(t, s.mtimeMs); });
  for (const d of ['src', 'public']) if (existsSync(join(root, d))) walk(join(root, d));
  for (const f of ['next.config.mjs', 'package.json']) t = Math.max(t, statSync(join(root, f)).mtimeMs);
  return t;
}

async function main() {
  try { const c = await connect(); await c.query('SELECT 1 FROM app_records LIMIT 1'); await c.end(); }
  catch (e) {
    console.error(`\nCannot reach the EduBI database: ${e.message}\nCheck that PostgreSQL is running (Windows: Services > postgresql-x64-16), or run Install-EduBI.bat again.`);
    process.exit(1);
  }
  const marker = join(root, '.next', 'edubi-local-build');
  const stale = !existsSync(marker) || statSync(marker).mtimeMs < newestSource();
  if (stale || args.has('--rebuild')) {
    console.log('Building the local application (first start or after an update; this takes a minute or two)…');
    const b = spawnSync(process.execPath, [next, 'build'], { cwd: root, env, stdio: 'inherit' });
    if (b.status !== 0) { console.error('Build failed.'); process.exit(1); }
    writeFileSync(marker, new Date().toISOString());
  }
  console.log(`\nStarting EduBI at ${url}  (this computer only; close this window to stop)\n`);
  const srv = spawn(process.execPath, [next, 'start', '-H', '127.0.0.1', '-p', port], { cwd: root, env, stdio: 'inherit' });
  srv.on('exit', (code) => process.exit(code ?? 0));
  if (args.has('--no-open')) return;
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    try { const r = await fetch(`${url}api/health`); if (r.ok) break; } catch { /* not up yet */ }
  }
  if (isWin) spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' });
  else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { detached: true, stdio: 'ignore' }).on('error', () => {});
}
main();
