// Restores the local database from a backup.
//   node scripts/local/restore.mjs                 lists backups and restores the one you pick
//   node scripts/local/restore.mjs <file> [--yes]  restores that file (.dump or .json)
// The current data is backed up automatically first, so a restore can itself be undone.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { APP_TABLES, backup } from './backup.mjs';
import { connect, pgArgs, pgTool, requireEnv, root } from './lib.mjs';

requireEnv();
const argv = process.argv.slice(2);
const yes = argv.includes('--yes');
const rl = createInterface({ input: process.stdin, output: process.stdout });

async function pick() {
  const dir = join(root, 'backups');
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => /\.(dump|json)$/.test(f)).sort().reverse() : [];
  if (!files.length) { console.error('No backups found in the backups folder.'); process.exit(1); }
  files.slice(0, 20).forEach((f, i) => console.log(`  ${String(i + 1).padStart(2)}. ${f}`));
  const a = await rl.question('Number of the backup to restore (Enter for 1, the newest): ');
  const f = files[(Number(a.trim() || '1') || 1) - 1];
  if (!f) { console.error('No such backup.'); process.exit(1); }
  return join(dir, f);
}

async function restoreJson(file) {
  const data = JSON.parse(readFileSync(file, 'utf8'));
  if (data.kind !== 'edubi-local-backup') throw new Error('Not an EduBI JSON backup.');
  const c = await connect();
  try {
    await c.query('BEGIN');
    await c.query(`TRUNCATE ${APP_TABLES.join(', ')}`);
    for (const t of APP_TABLES) {
      const rows = data.tables[t] ?? [];
      if (!rows.length) continue;
      const cols = (await c.query("SELECT column_name FROM information_schema.columns WHERE table_name = $1 AND is_generated = 'NEVER'", [t])).rows.map((r) => `"${r.column_name}"`).join(', ');
      await c.query(`INSERT INTO ${t} (${cols}) SELECT ${cols} FROM jsonb_populate_recordset(NULL::${t}, $1::jsonb)`, [JSON.stringify(rows)]);
    }
    await c.query("SELECT setval(pg_get_serial_sequence('app_exports', 'id'), greatest(1, (SELECT coalesce(max(id), 0) FROM app_exports)))");
    await c.query('COMMIT');
  } catch (e) { await c.query('ROLLBACK'); throw e; } finally { await c.end(); }
}

function restoreDump(file) {
  const tool = pgTool('pg_restore');
  if (!tool) throw new Error('pg_restore was not found. Restore the .json backup of the same date instead, or set PG_BIN in .env.local.');
  const { args, env } = pgArgs();
  const r = spawnSync(tool, [...args, '--clean', '--if-exists', '--no-owner', '--single-transaction', file], { env, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`pg_restore failed: ${(r.stderr || '').trim()}`);
}

async function main() {
  const file = argv.find((a) => !a.startsWith('--')) ? resolve(argv.find((a) => !a.startsWith('--'))) : await pick();
  if (!existsSync(file)) { console.error(`Not found: ${file}`); process.exit(1); }
  if (!yes) {
    const a = await rl.question(`Restore ${file}?\nThis replaces the current EduBI data (a safety backup is made first). Type RESTORE to continue: `);
    if (a.trim() !== 'RESTORE') { console.log('Cancelled.'); return; }
  }
  console.log('Safety backup of the current data:');
  await backup('before-restore');
  if (file.endsWith('.json')) await restoreJson(file); else restoreDump(file);
  console.log('Restore complete. Reload EduBI in the browser (restart it if it was running).');
}
main().catch((e) => { console.error(e.message ?? e); process.exitCode = 1; }).finally(() => rl.close());
