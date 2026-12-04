// Database migrations for hosted EduBI (Railway, Docker Compose, any Linux VPS). Non-interactive and safe to run
// on every start: it uses the same schema files as the Windows installer (db/schema.sql, then db/local-app.sql).
//   node scripts/deploy/migrate.mjs
// Needs DATABASE_URL. The database must already exist (Railway and the Docker postgres image create it).
// A PostgreSQL advisory lock stops two starts (web and scheduler) from migrating at the same moment.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { connect, requireEnv, root } from '../local/lib.mjs';

export async function migrate({ quiet = false } = {}) {
  requireEnv();
  const log = quiet ? () => {} : (m) => console.log(`[migrate] ${m}`);
  let c;
  for (let i = 1; ; i++) {
    try { c = await connect(); break; }
    catch (e) {
      if (i >= 30) throw new Error(`Database not reachable after ${i} attempts: ${e.message}`);
      log(`waiting for the database (${e.message})`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  try {
    await c.query('SELECT pg_advisory_lock(727001)');
    const has = await c.query("SELECT to_regclass('public.organisations') AS t");
    if (!has.rows[0].t) {
      log('installing db/schema.sql');
      await c.query('BEGIN');
      await c.query(readFileSync(join(root, 'db', 'schema.sql'), 'utf8'));
      await c.query('COMMIT');
    } else log('core schema already installed');
    await c.query(readFileSync(join(root, 'db', 'local-app.sql'), 'utf8'));
    const vec = await c.query("SELECT 1 FROM pg_extension WHERE extname = 'vector'");
    const n = await c.query("SELECT count(*) AS n FROM information_schema.tables WHERE table_schema = 'public'");
    log(`schema ready: ${n.rows[0].n} tables, pgvector ${vec.rowCount ? 'on' : 'off (trigram matching is used)'}`);
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    await c.query('SELECT pg_advisory_unlock(727001)').catch(() => {});
    await c.end();
  }
}

if (process.argv[1]?.endsWith('migrate.mjs')) migrate().catch((e) => { console.error(`[migrate] failed: ${e.message}`); process.exit(1); });
