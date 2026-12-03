// The research cycle orchestrator (brief §10): the 14 steps, in order, within the cycle limits.
// Pure apart from the providers and the enricher it is given, so the same code runs in the
// scheduled runner (engine/cli.ts), in tests with recorded results, and in the admin replay.
import { clusterCandidates, jaccard, pickRepresentatives, tokens } from './cluster';
import { DEFAULT_LIMITS, DEFAULT_THRESHOLDS, DEFAULT_WEIGHTS, type Thresholds, type Weights } from './config';
import { recommend, type EditorOverrides, type Incumbent } from './editor';
import type { Enricher, RawItem } from './enrich';
import { addUsage, overLimit, planFollowUps, type Budget } from './followup';
import { formHypotheses } from './hypotheses';
import { matchAll, type MatchTarget } from './match';
import { routeSearch } from './providers/router';
import type { SearchProvider } from './providers/types';
import { planQueries } from './queries';
import { scoreCandidate } from './score';
import type { Candidate, CycleLimits, ProviderUsage, CycleResult, EditorialScore, FollowUpTask, Hypothesis, LogLine, Publisher, SearchExecution, SearchHit, SearchQuery, Slot, StepResult, WatchlistDef } from './types';
import { labelFor } from './classify';
import { sanitize } from './untrusted';
import { canonicalUrl, inWindow, looksLikeArticle, parseDate, resolvePublisher } from './validate';
import { matchWatchlists, suggestWatchlists } from './watchlists';

export interface CycleDeps {
  providers: SearchProvider[];
  enricher: Enricher;
  library: SearchQuery[];
  targets: MatchTarget[];
  existingHeadlines: string[];
  watchlists: WatchlistDef[];
  slot: Slot;
  now?: () => Date;
  asOf?: string;
  limits?: CycleLimits;
  weights?: Weights;
  thresholds?: Thresholds;
  maxQueries?: number;
  publishers?: Publisher[];
  history?: { text: string; at: string }[];
  hypotheses?: Hypothesis[];
  incumbents?: Incumbent[];
  overrides?: EditorOverrides;
  queuedFollowUps?: SearchQuery[];
  blockedDomains?: string[];
  onLog?: (l: LogLine) => void;
}

export async function runCycle(d: CycleDeps): Promise<CycleResult> {
  const now = d.now ?? (() => new Date());
  const started = now();
  const t0 = Date.now();
  const asOf = d.asOf ?? started.toISOString().slice(0, 10);
  const limits = d.limits ?? DEFAULT_LIMITS;
  const weights = d.weights ?? DEFAULT_WEIGHTS;
  const thresholds = d.thresholds ?? DEFAULT_THRESHOLDS;
  const id = `CYC-${asOf.replace(/-/g, '')}-${d.slot}`;
  const log: LogLine[] = [];
  const say = (level: LogLine['level'], message: string) => { const l = { at: now().toISOString(), level, message }; log.push(l); d.onLog?.(l); };
  const steps: StepResult[] = [];
  const step = (n: number, name: string, count: number, note?: string) => steps.push({ step: n, name, count, note });
  const registry = new Map((d.publishers ?? []).map((p) => [p.domain, { ...p }]));
  const queries: SearchQuery[] = [];
  const executions: SearchExecution[] = [];
  const candidates: Candidate[] = [];
  const followUps: FollowUpTask[] = [];
  const byUrl = new Map<string, Candidate>();
  let budget: Budget = { requests: 0, seconds: 0, usd: 0 };
  let stopped: string | undefined;
  let excludedOutOfWindow = 0, excludedOther = 0, dupUrls = 0;
  let seq = 0, fseq = 0;
  const provisional = new Map<string, EditorialScore>();
  const pubOf = (c: Candidate) => [...registry.values()].find((p) => p.id === c.publisherId);

  say('info', `Cycle ${id} started (${d.slot}); providers: ${d.providers.filter((p) => p.available()).map((p) => p.code).join(', ') || 'none'}; classifier: ${d.enricher.code}`);

  // Step 1: generate queries.
  const plan = planQueries(d.library, { max: Math.min(d.maxQueries ?? limits.maxRequests, limits.maxRequests), history: d.history, asOf, followUps: d.queuedFollowUps });
  step(1, 'Generate queries', plan.planned.length, `${plan.skipped.length} skipped (history, duplicates or limit)`);

  /** Steps 2–3 for one batch of queries; returns the new candidates. */
  const discover = async (batch: SearchQuery[]): Promise<Candidate[]> => {
    const fresh: Candidate[] = [];
    for (const q of batch) {
      budget.seconds = (Date.now() - t0) / 1000;
      const limit = overLimit(limits, budget);
      if (limit) {
        stopped ??= limit;
        executions.push({ id: `EXE-${id.slice(4)}-${executions.length + 1}`, queryId: q.id, provider: '-', at: now().toISOString(), durationMs: 0, status: 'skipped_budget', resultCount: 0, error: limit });
        continue;
      }
      queries.push(q);
      const attempts = await routeSearch(d.providers, q, { maxResults: limits.perQueryResults, windowDays: q.windowDays, blockedDomains: d.blockedDomains });
      let hits: SearchHit[] = [];
      let exeId = '';
      for (const a of attempts) {
        exeId = `EXE-${id.slice(4)}-${executions.length + 1}`;
        executions.push({ id: exeId, ...a.execution });
        budget = addUsage(budget, a.execution.usage ?? (a.execution.status === 'ok' ? { requests: 1 } : { requests: 0 }));
        if (a.response) hits = a.response.hits;
        if (a.execution.error) say('warn', `${q.id} on ${a.execution.provider}: ${a.execution.error}`);
      }
      for (const h of hits) {
        const url = canonicalUrl(h.url);
        if (!url || !looksLikeArticle({ ...h, url })) { excludedOther += 1; continue; }
        if (byUrl.has(url)) { dupUrls += 1; continue; }
        const pub = resolvePublisher(url, registry, asOf, { source: h.source, title: h.title });
        let dt = parseDate(h.publishedAt ?? h.pageAge, asOf);
        const ud = !dt.date ? url.match(/\/(20\d{2})\/(\d{2})\/(\d{2})\//) : null;
        if (ud) dt = { date: `${ud[1]}-${ud[2]}-${ud[3]}`, confidence: 'inferred' };
        if (!inWindow(dt.date, asOf, q.windowDays)) { excludedOutOfWindow += 1; continue; }
        seq += 1;
        const c: Candidate = {
          id: `CND-${id.slice(4, 12)}-${d.slot[0].toUpperCase()}${String(seq).padStart(3, '0')}`, cycleId: id, queryId: q.id, executionId: exeId, url,
          originalHeadline: sanitize(h.title, 240), snippet: sanitize(h.snippet, 600), publisherId: pub.id, lang: h.lang ?? q.lang,
          publishedAt: dt.date, discoveredAt: now().toISOString(), dateConfidence: dt.confidence, classes: [], primaryClass: 'news', countries: [], sectors: [],
          entities: [], extracted: { amounts: [], years: [], locations: [] }, summary: '', whyItMatters: '', summaryMethod: d.enricher.code,
          label: 'External', verification: 'unverified', permission: pub.permission, imageRights: pub.imageRights, paywalled: pub.paywalled,
          injectionFlags: [], signals: { commercial: 0, impact: 0, watchlistHits: 0, newEntities: 0, similarityToExisting: 0 }, followUps: [], hypothesisIds: [],
        };
        if (pub.permission === 'blocked' || pub.status === 'blocked') c.excluded = `Publisher ${pub.name} is blocked`;
        byUrl.set(url, c);
        fresh.push(c);
        candidates.push(c);
      }
    }
    // Steps 5–7: classify, extract, match (one enricher call per batch).
    const raw: RawItem[] = fresh.map((c, i) => ({ index: i, url: c.url, title: c.originalHeadline, snippet: c.snippet, publisher: pubOf(c)?.name ?? '', publisherType: pubOf(c)?.type ?? 'unknown', lang: c.lang, publishedAt: c.publishedAt }));
    const out = raw.length ? await d.enricher.enrich(raw) : [];
    for (const e of out) {
      const c = fresh[e.index];
      if (!c) continue;
      Object.assign(c, { classes: e.classes, primaryClass: e.primary, countries: e.countries, sectors: e.sectors, extracted: e.extracted, summary: e.summary, whyItMatters: e.why, author: e.author });
      c.eventDate = e.extracted.eventDate;
      c.injectionFlags = [...new Set([...c.injectionFlags, ...e.injectionFlags])];
      if (e.excluded && !c.excluded) c.excluded = e.excluded;
      c.entities = matchAll(e.mentions, d.targets);
      c.label = labelFor(pubOf(c)?.type ?? 'unknown', c.classes, c.originalHeadline);
      // Permission: link-only publishers get the headline and link, never our summary of their text.
      if (c.permission === 'link_only') { c.summary = ''; c.whyItMatters = e.why; }
      const headTokens = tokens(c.originalHeadline);
      c.signals = {
        commercial: e.commercial, impact: e.impact, watchlistHits: 0,
        newEntities: c.entities.filter((x) => !x.matchedId && x.mention.kind !== 'person').length,
        similarityToExisting: Math.round(Math.max(0, ...d.existingHeadlines.map((h) => jaccard(headTokens, tokens(h)))) * 100) / 100,
      };
      c.followUps.push(...e.followUpQuestions);
    }
    fresh.forEach((c) => provisional.set(c.id, scoreCandidate(c, pubOf(c), asOf, weights, thresholds)));
    return fresh;
  };

  let round = await discover(plan.planned);
  step(2, 'Discover', executions.filter((e) => e.status === 'ok').reduce((s, e) => s + e.resultCount, 0), `${queries.length} queries, ${executions.filter((e) => e.status !== 'ok').length} failed or skipped calls`);
  const discoveredBeforeFollowUps = candidates.length;

  // Follow-up research, bounded by depth, requests, time and spend (brief §2).
  let hyps = formHypotheses(candidates, d.hypotheses ?? []);
  for (let depth = 1; depth <= limits.maxDepth && round.length && !stopped; depth++) {
    const tasks = planFollowUps({ candidates: round, queries: [...d.library, ...queries], hypotheses: hyps, limits, scoreOf: (x) => provisional.get(x)?.total ?? 0, minScore: thresholds.regular, maxTasks: 6, nextId: () => `${id.slice(4)}-${++fseq}` });
    followUps.push(...tasks);
    const runnable = tasks.filter((t) => t.status === 'queued' && t.depth <= limits.maxDepth).flatMap((t) => t.queries);
    if (!runnable.length) break;
    say('info', `Follow-up round ${depth}: ${runnable.length} queries`);
    round = await discover(runnable);
    tasks.filter((t) => t.status === 'queued').forEach((t) => { t.status = executions.some((e) => e.queryId === t.queries[0].id && e.status === 'ok') ? 'ran' : 'dropped_limit'; if (t.status === 'dropped_limit') t.reason = stopped ?? 'not run'; });
    hyps = formHypotheses(round, hyps);
  }
  step(3, 'Validate sources and dates', candidates.length, `${excludedOutOfWindow} outside date window, ${excludedOther} not articles; ${[...registry.values()].filter((p) => p.status === 'new').length} newly discovered publishers`);

  // Step 4: de-duplicate and cluster.
  const clusters = clusterCandidates(candidates.filter((c) => !c.excluded));
  for (const cl of clusters) {
    const pubs = new Set(cl.candidateIds.map((cid) => candidates.find((c) => c.id === cid)?.publisherId));
    if (pubs.size >= 2) cl.candidateIds.forEach((cid) => { const c = candidates.find((x) => x.id === cid); if (c && c.verification === 'unverified') c.verification = 'corroborated'; });
  }
  step(4, 'De-duplicate and cluster', clusters.length, `${dupUrls} duplicate URLs merged; ${clusters.reduce((s, c) => s + c.candidateIds.length, 0)} reports in ${clusters.length} event clusters`);
  step(5, 'Classify', candidates.filter((c) => !c.excluded).length, `${candidates.filter((c) => c.excluded).length} excluded (consumer content, off-topic or blocked)`);
  step(6, 'Extract', candidates.reduce((s, c) => s + c.extracted.amounts.length + (c.extracted.capacity ? 1 : 0), 0), 'values and capacities found');

  // Step 7: relationships and hypotheses (matching happened per batch).
  const watchEvents = matchWatchlists(candidates, d.watchlists);
  step(7, 'Identify relationships', candidates.reduce((s, c) => s + c.entities.filter((e) => e.matchedId).length, 0), `${hyps.length} hypotheses (${hyps.filter((h) => h.status === 'supported').length} supported by two or more sources); ${candidates.reduce((s, c) => s + c.signals.newEntities, 0)} new organisations proposed`);

  // Step 8: score (final, after corroboration and watchlist hits).
  const scores = new Map(candidates.map((c) => [c.id, scoreCandidate(c, pubOf(c), asOf, weights, thresholds)]));
  pickRepresentatives(clusters, (x) => scores.get(x)?.total ?? 0, candidates);
  const bands = (b: string) => [...scores.values()].filter((s) => s.band === b).length;
  step(8, 'Score', scores.size, `lead ${bands('lead')}, featured ${bands('featured')}, regular ${bands('regular')}, database ${bands('database')}, reject ${bands('reject')}`);

  // Steps 9–10: compare, rank and recommend.
  const pubs = new Map([...registry.values()].map((p) => [p.id, p]));
  const ed = recommend({ candidates, scores, publishers: pubs, incumbents: d.incumbents, overrides: d.overrides, thresholds, asOf });
  step(9, 'Compare and rank', ed.eligible.length, `${ed.eligible.length} eligible for featured slots; ${(d.incumbents ?? []).length} incumbents compared`);
  step(10, 'Recommend', ed.placements.filter((p) => p.slot !== 'regular').length, `${ed.decisions.length} decisions recorded with reasons`);
  step(11, 'Prepare portal updates', ed.placements.filter((p) => candidates.some((c) => c.id === p.candidateId)).length, 'proposed as review bundles');
  step(12, 'Publish', 0, 'Human approval required: nothing is published until an editor approves it');

  // Step 13: watchlists and research questions.
  const suggested = suggestWatchlists(candidates, d.watchlists, (() => { let n = d.watchlists.length; return () => `WL-${String(++n).padStart(6, '0')}`; })());
  step(13, 'Update watchlists and research questions', watchEvents.length, `${suggested.length} new watchlists suggested; ${followUps.filter((f) => f.status === 'dropped_limit').length} follow-ups queued for the next cycle`);

  // Step 14: record results.
  const seconds = Math.round((Date.now() - t0) / 100) / 10;
  const usage = executions.reduce((u, e) => ({
    requests: u.requests + (e.status === 'skipped_budget' ? 0 : e.usage?.requests ?? (e.status === 'ok' ? 1 : 0)),
    webSearches: (u.webSearches ?? 0) + (e.usage?.webSearches ?? 0), inputTokens: (u.inputTokens ?? 0) + (e.usage?.inputTokens ?? 0),
    outputTokens: (u.outputTokens ?? 0) + (e.usage?.outputTokens ?? 0), estUsd: Math.round(((u.estUsd ?? 0) + (e.usage?.estUsd ?? 0)) * 1000) / 1000,
  }), { requests: 0, webSearches: 0, inputTokens: 0, outputTokens: 0, estUsd: 0 } as ProviderUsage);
  step(14, 'Record results', executions.length, stopped ? `Stopped early: ${stopped}` : 'Completed within limits');
  if (stopped) say('warn', `Stopped issuing queries: ${stopped}`);
  say('info', `Cycle ${id} finished: ${candidates.length} candidates (${discoveredBeforeFollowUps} before follow-ups), ${ed.placements.length} placements recommended`);

  return {
    id, slot: d.slot, startedAt: started.toISOString(), finishedAt: now().toISOString(), asOf,
    provider: [...new Set(executions.filter((e) => e.status === 'ok').map((e) => e.provider))].join(', ') || 'none',
    classifier: d.enricher.code, status: stopped ? 'stopped_limit' : 'completed', limits, usage: { ...usage, seconds },
    steps: steps.sort((a, b) => a.step - b.step), queries, executions, publishers: [...registry.values()], candidates, clusters, hypotheses: hyps,
    watchlists: [...d.watchlists, ...suggested], watchlistEvents: watchEvents, followUps,
    scores: [...scores.values()], placements: ed.placements, decisions: ed.decisions, newsletter: ed.newsletter,
    skippedQueries: plan.skipped.map((s) => ({ queryId: s.query.id, text: s.query.text, reason: s.reason })), log,
  };
}
