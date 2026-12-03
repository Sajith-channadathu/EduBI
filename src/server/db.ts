// Server-side data access for the local application (Next.js server + PostgreSQL on the editor's laptop).
// Imported only by the API routes (route.local.ts), which exist only in the local build. The static
// Bluehost build never contains this module or the database connection.
import { Pool, type PoolClient } from 'pg';
import { SNAPSHOT_COLLECTIONS, type Snapshot, type SnapshotKey } from '@/lib/repo';

const g = globalThis as unknown as { __edubiPool?: Pool };
export function pool(): Pool {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set. Run Install-EduBI.bat (or node scripts/local/setup.mjs) first.');
  g.__edubiPool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
  return g.__edubiPool;
}

export async function tx<T>(f: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try { await c.query('BEGIN'); const r = await f(c); await c.query('COMMIT'); return r; }
  catch (e) { await c.query('ROLLBACK'); throw e; }
  finally { c.release(); }
}

type Rec = Record<string, unknown> & { id?: string; slug?: string };
type Ref = { kind: string; id: string };

/** A stable key for each record. Most records carry a permanent ID; relationships and field versions are keyed by what they are. */
export function recordKey(collection: SnapshotKey, r: Rec): string {
  if (collection === 'relationships') {
    const f = r.from as Ref, t = r.to as Ref;
    return `${f.kind}:${f.id}|${r.type}|${t.kind}:${t.id}|${r.start}`;
  }
  if (collection === 'fieldHistory') return `${r.entityId}|${r.field}|${r.validFrom}`;
  return String(r.id ?? r.slug ?? r.ref);
}

export interface LoadedState {
  collections: Snapshot;
  appState: Record<string, unknown>;
  enquiries: unknown[] | null;
  subscribers: unknown[] | null;
  cycle: unknown | null;
  seeded: boolean;
}

export async function loadState(): Promise<LoadedState> {
  const p = pool();
  const recs = await p.query<{ collection: SnapshotKey; doc: unknown }>('SELECT collection, doc FROM app_records ORDER BY collection, seq, id');
  const collections: Snapshot = {};
  for (const r of recs.rows) (collections[r.collection] ??= []).push(r.doc);
  const st = await p.query<{ key: string; value: unknown }>('SELECT key, value FROM app_state');
  const enq = await p.query<{ doc: unknown }>('SELECT doc FROM app_enquiries ORDER BY updated_at DESC, ref DESC');
  const sub = await p.query<{ doc: unknown }>('SELECT doc FROM app_subscribers ORDER BY updated_at DESC');
  const meta = await p.query<{ value: string }>("SELECT value FROM app_meta WHERE key = 'private_seeded'");
  const cyc = await p.query<{ result: unknown }>('SELECT result FROM app_engine_cycles ORDER BY created_at DESC LIMIT 1');
  return {
    collections,
    appState: Object.fromEntries(st.rows.map((r) => [r.key, r.value])),
    enquiries: meta.rowCount ? enq.rows.map((r) => r.doc) : null,
    subscribers: meta.rowCount ? sub.rows.map((r) => r.doc) : null,
    cycle: cyc.rows[0]?.result ?? null,
    seeded: recs.rowCount! > 0,
  };
}

/** Save whole collections: insert or update each record (history is kept by a trigger), remove records no longer present. */
export async function saveCollections(s: Snapshot, by: string): Promise<{ upserted: number; removed: number }> {
  let upserted = 0, removed = 0;
  await tx(async (c) => {
    for (const k of SNAPSHOT_COLLECTIONS) {
      const rows = s[k] as Rec[] | undefined;
      if (!Array.isArray(rows)) continue;
      const seen = new Map<string, number>();
      const keys: string[] = [], docs: string[] = [], seqs: number[] = [];
      rows.forEach((r, i) => {
        let key = recordKey(k, r);
        const n = (seen.get(key) ?? 0) + 1; seen.set(key, n);
        if (n > 1) key = `${key}#${n}`;
        keys.push(key); docs.push(JSON.stringify(r)); seqs.push(i);
      });
      const up = await c.query(
        `INSERT INTO app_records (collection, id, seq, doc, updated_by)
         SELECT $1, k, s, d::jsonb, $5 FROM unnest($2::text[], $3::int[], $4::text[]) AS t(k, s, d)
         ON CONFLICT (collection, id) DO UPDATE SET doc = EXCLUDED.doc, seq = EXCLUDED.seq, updated_by = EXCLUDED.updated_by
         WHERE app_records.doc IS DISTINCT FROM EXCLUDED.doc OR app_records.seq IS DISTINCT FROM EXCLUDED.seq`,
        [k, keys, seqs, docs, by]);
      upserted += up.rowCount ?? 0;
      const del = await c.query('DELETE FROM app_records WHERE collection = $1 AND NOT (id = ANY($2::text[]))', [k, keys]);
      removed += del.rowCount ?? 0;
    }
  });
  return { upserted, removed };
}

export async function saveAppState(key: string, value: unknown) {
  await pool().query(
    'INSERT INTO app_state (key, value, updated_at) VALUES ($1, $2::jsonb, now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()',
    [key, JSON.stringify(value)]);
}

export async function savePrivate(enquiries: { ref: string }[] | undefined, subscribers: { email: string }[] | undefined) {
  await tx(async (c) => {
    if (Array.isArray(enquiries)) {
      for (const e of enquiries) {
        await c.query('INSERT INTO app_enquiries (ref, doc) VALUES ($1, $2::jsonb) ON CONFLICT (ref) DO UPDATE SET doc = EXCLUDED.doc, updated_at = now() WHERE app_enquiries.doc IS DISTINCT FROM EXCLUDED.doc', [e.ref, JSON.stringify(e)]);
      }
    }
    if (Array.isArray(subscribers)) {
      for (const s of subscribers) {
        await c.query('INSERT INTO app_subscribers (email, doc) VALUES ($1, $2::jsonb) ON CONFLICT (email) DO UPDATE SET doc = EXCLUDED.doc, updated_at = now() WHERE app_subscribers.doc IS DISTINCT FROM EXCLUDED.doc', [s.email, JSON.stringify(s)]);
      }
    }
    await c.query("INSERT INTO app_meta VALUES ('private_seeded', 'yes') ON CONFLICT (key) DO NOTHING");
  });
}

export async function saveCycle(result: { id: string; asOf: string }, provider: string) {
  await pool().query(
    'INSERT INTO app_engine_cycles (id, as_of, provider, result) VALUES ($1, $2, $3, $4::jsonb) ON CONFLICT (id) DO UPDATE SET result = EXCLUDED.result, provider = EXCLUDED.provider, created_at = now()',
    [result.id, result.asOf, provider, JSON.stringify(result)]);
}

export async function health() {
  const p = pool();
  const v = await p.query<{ v: string }>('SELECT version() AS v');
  const c = await p.query<{ collection: string; n: string }>('SELECT collection, count(*) AS n FROM app_records GROUP BY collection ORDER BY collection');
  const h = await p.query<{ n: string }>('SELECT count(*) AS n FROM app_record_history');
  const cy = await p.query<{ n: string }>('SELECT count(*) AS n FROM app_engine_cycles');
  const ex = await p.query('SELECT kind, records, zip_path, created_at FROM app_exports ORDER BY created_at DESC LIMIT 5');
  const vec = await p.query("SELECT 1 FROM pg_extension WHERE extname = 'vector'");
  return {
    database: v.rows[0].v.split(',')[0],
    pgvector: (vec.rowCount ?? 0) > 0,
    records: Object.fromEntries(c.rows.map((r) => [r.collection, Number(r.n)])),
    historyVersions: Number(h.rows[0].n),
    cycles: Number(cy.rows[0].n),
    exports: ex.rows,
    paidApis: process.env.EDUBI_PAID_APIS === 'approved' ? 'approved' : 'disabled',
  };
}
