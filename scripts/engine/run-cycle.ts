// Scheduled research cycle runner (brief §10). Run with:
//   npx tsx scripts/engine/run-cycle.ts --provider claude --slot morning
//   npx tsx scripts/engine/run-cycle.ts --provider fixture:src/data/live/recordings/2026-12-03.json --slot morning
// In production a scheduler (cron, or a queue worker) calls this at 07:00, 12:30 and 18:30
// Asia/Dubai. Keys come only from the environment: ANTHROPIC_API_KEY, BRAVE_API_KEY,
// TAVILY_API_KEY. Nothing is published: the output is a cycle file the admin reviews.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { applySnapshot, db } from '@/lib/repo';
import { runCycle } from '@/lib/engine/cycle';
import { rulesEnricher } from '@/lib/engine/enrich';
import { ClaudeEnricher } from '@/lib/engine/llm';
import type { Incumbent } from '@/lib/engine/editor';
import type { MatchTarget } from '@/lib/engine/match';
import { BraveProvider } from '@/lib/engine/providers/brave';
import { ClaudeWebSearchProvider } from '@/lib/engine/providers/claude';
import { FixtureProvider, type Recording } from '@/lib/engine/providers/fixture';
import { TavilyProvider } from '@/lib/engine/providers/tavily';
import type { SearchProvider } from '@/lib/engine/providers/types';
import { QUERY_LIBRARY } from '@/lib/engine/queries';
import { scoreCandidate } from '@/lib/engine/score';
import type { CycleResult, Slot } from '@/lib/engine/types';
import { DEFAULT_WATCHLISTS } from '@/lib/engine/watchlists';
import { DEFAULT_LIMITS } from '@/lib/engine/config';

const args = Object.fromEntries(process.argv.slice(2).reduce<[string, string][]>((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? 'true' : all[i + 1]]] : acc), []));
const OUT_DIR = args.out ?? 'src/data/live';
const slot = (args.slot ?? 'manual') as Slot;
const automationFile = join(OUT_DIR, 'automation.json');

async function main() {
  // Pause switch (admin "pause automation"): scheduled runs exit without searching.
  if (existsSync(automationFile) && JSON.parse(readFileSync(automationFile, 'utf8')).paused && slot !== 'manual') {
    console.log('Automation is paused in the admin; scheduled cycle skipped.');
    return;
  }
  // Paid APIs stay off until the owner approves them (set EDUBI_PAID_APIS=approved in .env.local).
  const paidOk = process.env.EDUBI_PAID_APIS === 'approved';
  const requested = (args.provider ?? 'simulation').split(',');
  const paid = requested.filter((p) => ['claude', 'brave', 'tavily'].includes(p));
  if (paid.length && !paidOk) {
    console.error(`Paid providers (${paid.join(', ')}) are disabled until approved. Use --provider simulation, or set EDUBI_PAID_APIS=approved after approval.`);
    process.exit(3);
  }
  if ((args.classifier ?? '') === 'claude' && !paidOk) { console.error('Claude classification is a paid API and is disabled until approved.'); process.exit(3); }
  const providers: SearchProvider[] = [];
  for (const p0 of requested) {
    const p = p0 === 'simulation' ? `fixture:${args.recording ?? 'src/data/live/recordings/2026-12-03.json'}` : p0;
    if (p === 'claude') providers.push(new ClaudeWebSearchProvider());
    else if (p === 'brave') providers.push(new BraveProvider());
    else if (p === 'tavily') providers.push(new TavilyProvider());
    else if (p.startsWith('fixture:')) providers.push(new FixtureProvider(JSON.parse(readFileSync(p.slice(8), 'utf8')) as Recording));
  }
  if (!providers.some((p) => p.available())) {
    console.error('No search provider has credentials. Set ANTHROPIC_API_KEY (Claude web search), BRAVE_API_KEY or TAVILY_API_KEY, or pass --provider fixture:<file>.');
    process.exit(2);
  }
  const classifier = args.classifier ?? (paidOk && process.env.ANTHROPIC_API_KEY ? 'claude' : 'rules');
  const enricher = classifier === 'claude' ? new ClaudeEnricher(undefined, 8, (m) => console.warn(m)) : rulesEnricher;

  // The local app passes its current database records, so matching uses what the editor has approved so far.
  if (args.state) applySnapshot(JSON.parse(readFileSync(args.state, 'utf8')));
  const targets: MatchTarget[] = [
    ...db.organisations.map((o) => ({ id: o.id, label: o.name, kind: 'org' as const, aliases: [o.slug.replace(/-/g, ' ')] })),
    ...db.institutions.map((i) => ({ id: i.id, label: i.name, kind: 'institution' as const, aliases: [] })),
  ];
  const previousFile = join(OUT_DIR, 'latest-cycle.json');
  const previous: CycleResult | undefined = existsSync(previousFile) ? JSON.parse(readFileSync(previousFile, 'utf8')) : undefined;
  const asOf = args['as-of'] ?? new Date().toISOString().slice(0, 10);
  // Incumbents: what the last cycle placed in featured slots, re-scored at today's date.
  const incumbents: Incumbent[] = (previous?.placements ?? []).filter((p) => p.slot !== 'regular' && p.slot !== 'newsletter').flatMap((p) => {
    const c = previous!.candidates.find((x) => x.id === p.candidateId);
    if (!c) return [];
    const s = scoreCandidate(c, previous!.publishers.find((x) => x.id === c.publisherId), asOf);
    return [{ slot: p.slot, candidateId: c.id, headline: c.originalHeadline, since: p.since, total: s.total, primaryClass: c.primaryClass, countries: c.countries, pinned: p.pinned, clusterKey: c.clusterId }];
  });
  const historyFile = join(OUT_DIR, 'research-history.json');
  const history: { text: string; at: string }[] = existsSync(historyFile) ? JSON.parse(readFileSync(historyFile, 'utf8')) : [];

  const result = await runCycle({
    providers, enricher, library: QUERY_LIBRARY, targets, watchlists: previous?.watchlists.filter((w) => w.origin === 'editor' || w.status === 'active') ?? DEFAULT_WATCHLISTS,
    existingHeadlines: db.articles.map((a) => a.headline), slot, asOf, publishers: previous?.publishers, history, hypotheses: previous?.hypotheses,
    incumbents, queuedFollowUps: previous?.followUps.filter((f) => f.status === 'dropped_limit').flatMap((f) => f.queries.map((q) => ({ ...q, depth: 0 }))),
    maxQueries: Number(args['max-queries'] ?? 24), limits: { ...DEFAULT_LIMITS, maxUsd: Number(args['max-usd'] ?? DEFAULT_LIMITS.maxUsd) },
    onLog: (l) => console.log(`[${l.level}] ${l.message}`),
  });
  if (enricher instanceof ClaudeEnricher) {
    const u = enricher.usage;
    result.usage.inputTokens = (result.usage.inputTokens ?? 0) + u.inputTokens;
    result.usage.outputTokens = (result.usage.outputTokens ?? 0) + u.outputTokens;
    result.usage.estUsd = Math.round(((result.usage.estUsd ?? 0) + u.inputTokens * 4e-6 + u.outputTokens * 20e-6) * 1000) / 1000;
    result.log.push({ at: new Date().toISOString(), level: 'info', message: `Claude enrichment: ${u.calls} calls, ${u.fallbacks} items fell back to rules` });
  }
  if (args.note) result.note = args.note;
  mkdirSync(join(OUT_DIR, 'cycles'), { recursive: true });
  writeFileSync(join(OUT_DIR, 'cycles', `${result.id}.json`), JSON.stringify(result, null, 1));
  writeFileSync(previousFile, JSON.stringify(result, null, 1));
  writeFileSync(historyFile, JSON.stringify([...history, ...result.queries.map((q) => ({ text: q.text, at: result.startedAt }))].slice(-2000), null, 1));
  mkdirSync(dirname(previousFile), { recursive: true });
  console.log(`\n${result.id}: ${result.status}. ${result.candidates.length} candidates, ${result.placements.filter((p) => p.slot !== 'regular').length} featured recommendations, usage ${JSON.stringify(result.usage)}`);
  for (const s of result.steps) console.log(`  ${String(s.step).padStart(2)}. ${s.name}: ${s.count}${s.note ? ` (${s.note})` : ''}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
