// One-time setup of the local application database.
//   node scripts/local/setup.mjs            create the edubi role and database, install the schema, write .env.local
//   node scripts/local/setup.mjs --reset    delete the edubi database and create it again (asks first)
// Asks once for the password of the PostgreSQL "postgres" user (chosen when PostgreSQL was installed).
// It is used only to create the edubi role and database and is not saved.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { connect, envFile, loadEnv, root } from './lib.mjs';

const args = process.argv.slice(2);
const reset = args.includes('--reset');
const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => rl.question(q);

async function adminClient() {
  const host = process.env.PGHOST ?? 'localhost', port = process.env.PGPORT ?? '5432';
  for (let i = 0; i < 3; i++) {
    const pw = process.env.PGADMIN_PASSWORD ?? (await ask(`Password for the PostgreSQL "postgres" user on ${host}:${port}: `));
    try {
      return await connect(`postgres://postgres:${encodeURIComponent(pw)}@${host}:${port}/postgres`);
    } catch (e) {
      console.error(`  Could not connect: ${e.message}`);
      if (process.env.PGADMIN_PASSWORD) break;
    }
  }
  console.error('\nPostgreSQL is not reachable with that password. Check that PostgreSQL 16 is installed and running (Windows: Services > postgresql-x64-16).');
  process.exit(1);
}

async function installSchema(url) {
  const c = await connect(url);
  const has = await c.query("SELECT to_regclass('public.organisations') AS t");
  if (!has.rows[0].t) {
    console.log('Installing the EduBI database schema…');
    await c.query(readFileSync(join(root, 'db', 'schema.sql'), 'utf8'));
  } else console.log('EduBI schema already installed.');
  await c.query(readFileSync(join(root, 'db', 'local-app.sql'), 'utf8'));
  const vec = await c.query("SELECT 1 FROM pg_extension WHERE extname = 'vector'");
  const tables = await c.query("SELECT count(*) AS n FROM information_schema.tables WHERE table_schema = 'public'");
  console.log(`Schema ready: ${tables.rows[0].n} tables. pgvector: ${vec.rowCount ? 'installed' : 'not installed (optional; trigram matching is used)'}.`);
  await c.end();
}

async function main() {
  loadEnv();
  const existing = process.env.DATABASE_URL;
  if (existing && !reset) {
    try {
      await installSchema(existing);
      console.log('\nSetup complete. Your existing database was kept. Start EduBI with Start-EduBI.bat.');
      return;
    } catch (e) {
      console.log(`The database in .env.local is not reachable (${e.message}). Creating it again.`);
    }
  }
  const admin = await adminClient();
  const dbName = 'edubi';
  if (reset) {
    const ok = await ask(`This deletes the "${dbName}" database and everything in it. Make a backup first if you need one.\nType RESET to continue: `);
    if (ok.trim() !== 'RESET') { console.log('Cancelled.'); process.exit(0); }
    await admin.query(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`, [dbName]);
    await admin.query(`DROP DATABASE IF EXISTS ${dbName}`);
    console.log('Database deleted.');
  }
  // Keep the existing password when re-creating, so .env.local stays valid.
  const prior = existing ? new URL(existing) : null;
  const password = prior?.username === 'edubi' && prior.password ? decodeURIComponent(prior.password) : randomBytes(18).toString('base64url');
  const role = await admin.query("SELECT 1 FROM pg_roles WHERE rolname = 'edubi'");
  await admin.query(`${role.rowCount ? 'ALTER' : 'CREATE'} ROLE edubi LOGIN PASSWORD '${password.replace(/'/g, "''")}'`);
  const dbx = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
  if (!dbx.rowCount) await admin.query(`CREATE DATABASE ${dbName} OWNER edubi ENCODING 'UTF8' TEMPLATE template0`);
  await admin.end();
  const host = process.env.PGHOST ?? 'localhost', port = process.env.PGPORT ?? '5432';
  const url = `postgres://edubi:${encodeURIComponent(password)}@${host}:${port}/${dbName}`;

  const keep = existsSync(envFile) ? readFileSync(envFile, 'utf8').split(/\r?\n/).filter((l) => l.trim() && !/^(DATABASE_URL|PORT|EDUBI_PAID_APIS)=/.test(l)) : [];
  writeFileSync(envFile, [
    '# EduBI local application settings. Private: never upload this file.',
    `DATABASE_URL=${url}`,
    'PORT=3000',
    '# Paid APIs (Claude, Brave, Tavily) stay disabled until the owner approves them.',
    'EDUBI_PAID_APIS=disabled',
    ...keep,
    '',
  ].join('\n'));
  console.log(`Wrote .env.local (database "${dbName}", user "edubi").`);
  await installSchema(url);
  console.log('\nSetup complete. Start EduBI with Start-EduBI.bat. The first start copies the built-in portal data into the database.');
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => rl.close());
