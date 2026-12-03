// Exports the approved content in the local database to a new Bluehost package.
//   node scripts/local/export-bluehost.mjs            -> dist/EduBI-Bluehost-Update.zip (keeps the site's password protection)
//   node scripts/local/export-bluehost.mjs --full     -> dist/EduBI-Bluehost-Test.zip  (first upload, includes .htaccess)
// What is exported: published portal records (including approved live-pilot items) and the latest research cycle.
// What is never exported: enquiries, newsletter subscribers, .env.local, API keys, database credentials, backups.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { connect, isWin, readSnapshot, requireEnv, root } from './lib.mjs';

export async function exportBluehost({ full = false } = {}) {
  requireEnv();
  const live = join(root, 'src', 'data', 'live');
  const stateFile = join(live, 'exported-state.json');
  const cycleFile = join(live, 'latest-cycle.json');
  const c = await connect();
  let log = '';
  try {
    const snap = await readSnapshot(c);
    if (!snap.count) return { ok: false, message: 'The database has no records yet. Start EduBI once so it can copy the portal data into the database.' };
    const cycle = (await c.query('SELECT result FROM app_engine_cycles ORDER BY created_at DESC LIMIT 1')).rows[0]?.result;
    // Keep the shipped files, put them back afterwards.
    copyFileSync(stateFile, `${stateFile}.bak`);
    copyFileSync(cycleFile, `${cycleFile}.bak`);
    try {
      writeFileSync(stateFile, JSON.stringify({ exportedAt: new Date().toISOString(), source: 'EduBI local database', collections: snap.collections }));
      if (cycle) writeFileSync(cycleFile, JSON.stringify(cycle));
      const r = spawnSync(process.execPath, [join(root, 'scripts', 'bluehost', 'build-package.mjs'), ...(full ? [] : ['--update'])], { cwd: root, env: { ...process.env, DATABASE_URL: '' }, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
      log = `${r.stdout ?? ''}${r.stderr ?? ''}`;
      if (r.status !== 0) return { ok: false, message: 'Packaging failed (see log).', log };
    } finally {
      copyFileSync(`${stateFile}.bak`, stateFile);
      copyFileSync(`${cycleFile}.bak`, cycleFile);
    }
    const zip = join(root, 'dist', full ? 'EduBI-Bluehost-Test.zip' : 'EduBI-Bluehost-Update.zip');
    await c.query('INSERT INTO app_exports (kind, records, zip_path) VALUES ($1, $2, $3)', [full ? 'full' : 'update', snap.count, zip]);
    return { ok: true, zip, records: snap.count, log };
  } finally { await c.end(); }
}

if (process.argv[1]?.endsWith('export-bluehost.mjs')) {
  const full = process.argv.includes('--full');
  if (!process.argv.includes('--json')) console.log(`Exporting approved content to a Bluehost ${full ? 'full' : 'update'} package…`);
  exportBluehost({ full }).then((r) => {
    if (process.argv.includes('--json')) { process.stdout.write(`\n@@RESULT ${JSON.stringify(r)}\n`); process.exit(0); }
    if (r.log) console.log(r.log.trim().split('\n').slice(-4).join('\n'));
    if (!r.ok) { console.error(r.message); process.exit(1); }
    console.log(`\nReady: ${r.zip}\n${r.records} records exported. Upload it as described in docs/deployment/BLUEHOST-DEPLOYMENT-GUIDE.md ("Updating the site").`);
    if (isWin && process.argv.includes('--open') && existsSync(r.zip)) spawnSync('explorer', ['/select,', r.zip]);
  }).catch((e) => { console.error(e); process.exit(1); });
}
