// Shared helpers for the local application scripts (Windows, macOS and Linux).
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const isWin = process.platform === 'win32';
export const envFile = join(root, '.env.local');
/** Where backups go: the backups folder, or EDUBI_BACKUP_DIR (a mounted volume on Railway or Docker). */
export const backupDir = () => process.env.EDUBI_BACKUP_DIR || join(root, 'backups');

/** Load .env.local into process.env (values already set in the environment win). */
export function loadEnv() {
  if (!existsSync(envFile)) return false;
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
  }
  return true;
}

export function requireEnv() {
  // On the laptop the settings come from .env.local; on Railway, Docker or a VPS they come from the environment.
  loadEnv();
  if (!process.env.DATABASE_URL) {
    console.error('\nEduBI is not installed yet: DATABASE_URL was not found in .env.local or the environment.\nRun Install-EduBI.bat first (or: node scripts/local/setup.mjs).\n');
    process.exit(1);
  }
}

export async function connect(url = process.env.DATABASE_URL) {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  return c;
}

/** Find a PostgreSQL command-line tool (pg_dump, pg_restore, psql). */
export function pgTool(name) {
  const exe = isWin ? `${name}.exe` : name;
  if (process.env.PG_BIN && existsSync(join(process.env.PG_BIN, exe))) return join(process.env.PG_BIN, exe);
  const which = spawnSync(isWin ? 'where' : 'which', [name], { encoding: 'utf8' });
  if (which.status === 0 && which.stdout.trim()) return which.stdout.trim().split(/\r?\n/)[0];
  const bases = isWin ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean).map((p) => join(p, 'PostgreSQL')) : ['/usr/lib/postgresql', '/opt/homebrew/opt', '/Library/PostgreSQL'];
  for (const base of bases) {
    if (!existsSync(base)) continue;
    const versions = readdirSync(base).sort((a, b) => parseFloat(b.replace(/\D+/g, '')) - parseFloat(a.replace(/\D+/g, '')));
    for (const v of versions) { const p = join(base, v, 'bin', exe); if (existsSync(p)) return p; }
  }
  return null;
}

/** Split a postgres:// URL into the pieces pg_dump and pg_restore need (password goes in PGPASSWORD, never on the command line). */
export function pgArgs(url = process.env.DATABASE_URL) {
  const u = new URL(url);
  return {
    args: ['-h', u.hostname || 'localhost', '-p', u.port || '5432', '-U', decodeURIComponent(u.username), '-d', u.pathname.slice(1)],
    env: { ...process.env, PGPASSWORD: decodeURIComponent(u.password) },
    database: u.pathname.slice(1),
  };
}

export const stamp = () => new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);

/** Records from the local database as a snapshot (the shape src/lib/repo.ts applies). Private tables are not read. */
export async function readSnapshot(c) {
  const r = await c.query('SELECT collection, doc FROM app_records ORDER BY collection, seq, id');
  const collections = {};
  for (const row of r.rows) (collections[row.collection] ??= []).push(row.doc);
  return { collections, count: r.rowCount };
}
