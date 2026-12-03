// Runs one research cycle for the local application and saves it to the database.
//   node scripts/local/run-cycle.mjs [--provider simulation] [--slot morning|midday|evening|manual] [--max-queries 24]
// Simulation (the default) replays real recorded search results at no cost. Live providers
// (claude, brave, tavily) are paid APIs and are refused unless EDUBI_PAID_APIS=approved in .env.local.
// Scheduled runs (Windows Task Scheduler) respect the "Pause automation" switch in the admin.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { connect, readSnapshot, requireEnv, root } from './lib.mjs';

export async function runLocalCycle({ provider = 'simulation', slot = 'manual', maxQueries = '24', note } = {}) {
  requireEnv();
  const paid = provider.split(',').some((p) => ['claude', 'brave', 'tavily'].includes(p));
  if (paid && process.env.EDUBI_PAID_APIS !== 'approved') {
    return { ok: false, code: 3, message: `Paid search providers are disabled until the owner approves them. Use the simulation provider.` };
  }
  const c = await connect();
  try {
    const desk = (await c.query("SELECT value FROM app_state WHERE key = 'desk'")).rows[0]?.value;
    if (desk?.paused && slot !== 'manual') return { ok: true, skipped: true, message: 'Automation is paused in the admin; scheduled cycle skipped.' };
    // Simulation starts fresh each time (the recording is fixed); live runs keep their research history.
    const out = paid ? join(root, 'data', 'engine') : mkdtempSync(join(tmpdir(), 'edubi-cycle-'));
    mkdirSync(out, { recursive: true });
    const prev = (await c.query('SELECT result FROM app_engine_cycles ORDER BY created_at DESC LIMIT 1')).rows[0]?.result;
    if (prev && !existsSync(join(out, 'latest-cycle.json'))) writeFileSync(join(out, 'latest-cycle.json'), JSON.stringify(prev));
    const snap = await readSnapshot(c);
    const stateFile = join(out, 'state.json');
    writeFileSync(stateFile, JSON.stringify(snap.collections));
    const tsx = join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs');
    const args = [tsx, 'scripts/engine/run-cycle.ts', '--provider', provider, '--slot', slot, '--out', out, '--state', stateFile, '--max-queries', String(maxQueries)];
    if (note) args.push('--note', note);
    // Simulation replays a fixed recording, so it runs as of the day the results were captured.
    if (!paid) {
      const rec = JSON.parse(readFileSync(join(root, 'src', 'data', 'live', 'recordings', '2026-12-03.json'), 'utf8'));
      args.push('--as-of', String(rec.capturedAt).slice(0, 10), '--note', note ?? 'Simulation: replay of real search results recorded on ' + String(rec.capturedAt).slice(0, 10));
    }
    const r = spawnSync(process.execPath, args, { cwd: root, env: process.env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const log = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    if (r.status !== 0) return { ok: false, code: r.status, message: 'The research cycle failed.', log };
    const result = JSON.parse(readFileSync(join(out, 'latest-cycle.json'), 'utf8'));
    await c.query(
      'INSERT INTO app_engine_cycles (id, as_of, provider, result) VALUES ($1, $2, $3, $4::jsonb) ON CONFLICT (id) DO UPDATE SET result = EXCLUDED.result, provider = EXCLUDED.provider, created_at = now()',
      [result.id, result.asOf, provider, JSON.stringify(result)]);
    return { ok: true, id: result.id, candidates: result.candidates.length, featured: result.placements.filter((p) => p.slot !== 'regular').length, log };
  } finally { await c.end(); }
}

if (process.argv[1]?.endsWith('run-cycle.mjs')) {
  const a = process.argv.slice(2);
  const opt = (k, d) => { const i = a.indexOf(`--${k}`); return i >= 0 ? a[i + 1] : d; };
  runLocalCycle({ provider: opt('provider', 'simulation'), slot: opt('slot', 'manual'), maxQueries: opt('max-queries', '24'), note: opt('note') })
    .then((r) => {
      if (a.includes('--json')) { process.stdout.write(`\n@@RESULT ${JSON.stringify(r)}\n`); process.exit(0); }
      if (r.log) console.log(r.log.trim());
      console.log(r.ok ? (r.skipped ? r.message : `\nSaved ${r.id} to the database: ${r.candidates} candidates, ${r.featured} featured recommendations. Open Admin > Intelligence engine to review.`) : `\n${r.message}`);
      process.exit(r.ok ? 0 : r.code || 1);
    })
    .catch((e) => { console.error(e); process.exit(1); });
}
