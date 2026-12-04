// Backs up the local database into the backups folder.
//   node scripts/local/backup.mjs [--label text]
// Writes two files:
//   backups/edubi-<date>.dump   full PostgreSQL backup (pg_dump custom format), when pg_dump is installed
//   backups/edubi-<date>.json   the application data as JSON (records, history, desk, enquiries, cycles); needs no tools
// Backups contain private enquiries: keep them on this laptop or in your own secure storage.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { backupDir, connect, pgArgs, pgTool, requireEnv, stamp } from './lib.mjs';

export const APP_TABLES = ['app_records', 'app_record_history', 'app_state', 'app_enquiries', 'app_subscribers', 'app_engine_cycles', 'app_exports', 'app_meta'];

/** The application data as one JSON document (restorable with restore.mjs, no PostgreSQL tools needed). */
export async function jsonBackup(c) {
  const data = { kind: 'edubi-local-backup', version: 1, createdAt: new Date().toISOString(), tables: {} };
  for (const t of APP_TABLES) data.tables[t] = (await c.query(`SELECT * FROM ${t}`)).rows;
  return data;
}

/** Keep only the newest `keep` backups of each kind (used by the scheduled daily backup). */
export function prune(keep) {
  const dir = backupDir();
  if (!keep || !existsSync(dir)) return;
  for (const ext of ['.dump', '.json']) {
    const files = readdirSync(dir).filter((f) => f.startsWith('edubi-') && f.endsWith(ext)).sort().reverse();
    for (const f of files.slice(keep)) rmSync(join(dir, f));
  }
}

export async function backup(label = '') {
  requireEnv();
  const dir = backupDir();
  mkdirSync(dir, { recursive: true });
  const base = join(dir, `edubi-${stamp()}${label ? `-${label.replace(/[^a-z0-9-]/gi, '')}` : ''}`);
  const made = [];
  const dump = pgTool('pg_dump');
  if (dump) {
    const { args, env } = pgArgs();
    const r = spawnSync(dump, [...args, '-Fc', '--no-owner', '-f', `${base}.dump`], { env, encoding: 'utf8' });
    if (r.status === 0) made.push(`${base}.dump`);
    else console.warn(`pg_dump failed (${(r.stderr || '').trim()}); the JSON backup is still made.`);
  } else console.warn('pg_dump was not found, so only the JSON backup is made. Set PG_BIN in .env.local to the PostgreSQL bin folder to add a full backup.');
  const c = await connect();
  const data = await jsonBackup(c);
  await c.end();
  writeFileSync(`${base}.json`, JSON.stringify(data));
  made.push(`${base}.json`);
  for (const f of made) console.log(`  ${f}  (${(statSync(f).size / 1024).toFixed(0)} KB)`);
  return made;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('backup.mjs')) {
  const i = process.argv.indexOf('--label');
  const json = process.argv.includes('--json');
  if (!json) console.log('Backing up the EduBI database…');
  backup(i > 0 ? process.argv[i + 1] : '')
    .then((files) => { if (json) process.stdout.write(`\n@@RESULT ${JSON.stringify({ ok: true, files })}\n`); else console.log('Backup complete.'); })
    .catch((e) => { if (json) process.stdout.write(`\n@@RESULT ${JSON.stringify({ ok: false, message: e.message })}\n`); else console.error(e); process.exit(json ? 0 : 1); });
}
