// Editorial desk for the Stage 4 engine, used by the admin. It loads the latest research cycle
// (written by scripts/engine/run-cycle.ts), keeps the editor's settings and overrides, and
// re-ranks live with the same pure functions the runner uses. Every override is audited.
// Approving a bundle writes curated articles and linked records to the shared repository,
// in the separate live-pilot layer.
import cycleJson from '@/data/live/latest-cycle.json';
import { applyEngineBundle, proposeBundle, type EngineBundle, type ItemDecision } from './engine/apply';
import { DEFAULT_THRESHOLDS, DEFAULT_WEIGHTS, type Thresholds, type Weights } from './engine/config';
import { recommend, type EditorOverrides } from './engine/editor';
import { QUERY_LIBRARY } from './engine/queries';
import { importManual, type ManualRow } from './engine/manual';
import { scoreCandidate } from './engine/score';
import type { Candidate, CycleResult, EditorialScore, Hypothesis, Permission, Publisher, SearchQuery, SlotName, WatchlistDef } from './engine/types';
import { TODAY } from './format';
import { commit, db, nextId } from './repo';

/** The latest research cycle. Built in for the static site; the local app replaces it with the latest cycle in its database. */
export let cycle = cycleJson as unknown as CycleResult;
export const ACTOR = 'S. Admin (demo)';

export interface AuditEntry { at: string; who: string; action: string; detail?: string }
export interface Publication { at: string; candidateId: string; articleSlug: string; headline: string; publisher: string; by: string; records: number }

export interface DeskState {
  weights: Weights;
  thresholds: Thresholds;
  overrides: Required<Pick<EditorOverrides, 'rejected' | 'demoted'>> & { pinned: Partial<Record<SlotName, string>>; boosted: Record<string, number> };
  publishers: Record<string, Partial<Pick<Publisher, 'status' | 'permission' | 'credibility'>>>;
  paused: boolean;
  autoPublish: boolean;
  queries: SearchQuery[];
  providers: { code: string; label: string; enabled: boolean; priority: number; status: string; note: string }[];
  watchlists: WatchlistDef[];
  bundles: EngineBundle[];
  hypotheses: Hypothesis[];
  publications: Publication[];
  imported: { candidates: Candidate[]; publishers: Publisher[] };
  audit: AuditEntry[];
}

const initial = (): DeskState => ({
  weights: { ...DEFAULT_WEIGHTS },
  thresholds: { ...DEFAULT_THRESHOLDS },
  overrides: { rejected: [], demoted: [], pinned: {}, boosted: {} },
  publishers: {},
  paused: false,
  autoPublish: false,
  queries: QUERY_LIBRARY.map((q) => ({ ...q })),
  providers: [
    { code: 'claude_web_search', label: 'Claude web search', enabled: false, priority: 1, status: 'Disabled: paid API, awaiting owner approval', note: 'Built and tested. English and Arabic, with citations. Switched on only in the local app, after approval.' },
    { code: 'brave', label: 'Brave Search API', enabled: false, priority: 2, status: 'Disabled: paid API, awaiting owner approval', note: 'Implemented and tested with recorded responses. Needs BRAVE_API_KEY and network access.' },
    { code: 'tavily', label: 'Tavily', enabled: false, priority: 3, status: 'Disabled: paid API, awaiting owner approval', note: 'Implemented and tested with recorded responses. Needs TAVILY_API_KEY and network access.' },
    { code: 'fixture', label: 'Simulation: recorded results (replay)', enabled: true, priority: 9, status: 'Active, no cost', note: 'Real search results captured on 3 Dec 2026, replayed through the same pipeline.' },
  ],
  watchlists: cycle.watchlists.map((w) => ({ ...w })),
  bundles: [],
  hypotheses: [],
  publications: [],
  imported: { candidates: [], publishers: [] },
  audit: [{ at: `${cycle.asOf} ${cycle.finishedAt.slice(11, 16)}`, who: 'Research cycle', action: `Cycle ${cycle.id} completed`, detail: `${cycle.candidates.length} candidates, ${cycle.placements.filter((p) => p.slot !== 'regular').length} featured recommendations` }],
});

let state = initial();
let version = 0;
const listeners = new Set<() => void>();
let cache: { v: number; scores: Map<string, EditorialScore>; publishers: Map<string, Publisher>; rec: ReturnType<typeof recommend> } | undefined;

const now = () => `${TODAY} ${new Date().toTimeString().slice(0, 5)}`;
function change(action: string, detail: string | undefined, f: (s: DeskState) => void) {
  f(state);
  state = { ...state };
  state.audit = [{ at: now(), who: ACTOR, action, detail }, ...state.audit];
  version += 1;
  listeners.forEach((l) => l());
}

/** Candidates from the latest cycle plus anything imported manually by an editor. */
export const allCandidates = (): Candidate[] => [...cycle.candidates, ...state.imported.candidates];
export const allPublishers = (): Publisher[] => [...cycle.publishers, ...state.imported.publishers];

export function publishersNow(): Map<string, Publisher> {
  return new Map(allPublishers().map((p) => [p.id, { ...p, ...state.publishers[p.id] }]));
}

/** Scores and recommendations under the current weights, thresholds, publisher reviews and overrides. */
export function computed() {
  if (cache?.v === version) return cache;
  const publishers = publishersNow();
  const cands = allCandidates().map((c) => {
    const p = publishers.get(c.publisherId)!;
    return { ...c, permission: (p.permission ?? c.permission) as Permission };
  });
  const scores = new Map(cands.map((c) => [c.id, scoreCandidate(c, publishers.get(c.publisherId), cycle.asOf, state.weights, state.thresholds)]));
  const rec = recommend({ candidates: cands, scores, publishers, overrides: state.overrides, thresholds: state.thresholds, asOf: cycle.asOf, by: 'AI editor-in-chief (re-ranked with current settings)' });
  cache = { v: version, scores, publishers, rec };
  return cache;
}

export const desk = {
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
  version: () => version,
  get: () => state,
  reset() { state = initial(); version += 1; listeners.forEach((l) => l()); },
  /** Local app: the saved desk (settings, overrides, imports, bundles, audit) as stored in the database. */
  serialize: (): DeskState => state,
  load(saved: Partial<DeskState>) { state = { ...initial(), ...saved }; cache = undefined; version += 1; listeners.forEach((l) => l()); },
  /** Local app: switch to a newer research cycle. Settings, imports and published history are kept;
   *  overrides and unapplied bundles for candidates that are no longer in the cycle are dropped. */
  setCycle(next: CycleResult, announce = true) {
    if (next.id === cycle.id && next.finishedAt === cycle.finishedAt) return;
    cycle = next; cache = undefined;
    const ids = new Set(allCandidates().map((c) => c.id));
    const f = (s: DeskState) => {
      s.bundles = s.bundles.filter((b) => b.status === 'Applied' || ids.has(b.candidateId));
      s.overrides = { rejected: s.overrides.rejected.filter((x) => ids.has(x)), demoted: s.overrides.demoted.filter((x) => ids.has(x)), boosted: Object.fromEntries(Object.entries(s.overrides.boosted).filter(([k]) => ids.has(k))), pinned: Object.fromEntries(Object.entries(s.overrides.pinned).filter(([, v]) => v && ids.has(v))) };
    };
    if (announce) change('Loaded research cycle', `${next.id}: ${next.candidates.length} candidates`, f);
    else { f(state); state = { ...state }; version += 1; listeners.forEach((l) => l()); }
  },

  setWeight(k: keyof Weights, v: number) { const old = state.weights[k]; change('Changed scoring weight', `${k}: ${old} → ${v}`, (s) => { s.weights = { ...s.weights, [k]: v }; }); },
  setThreshold(k: keyof Thresholds, v: number) { const old = state.thresholds[k]; change('Changed band threshold', `${k}: ${old} → ${v}`, (s) => { s.thresholds = { ...s.thresholds, [k]: v }; }); },
  resetScoring() { change('Reset scoring model to brief defaults', undefined, (s) => { s.weights = { ...DEFAULT_WEIGHTS }; s.thresholds = { ...DEFAULT_THRESHOLDS }; }); },

  pin(slot: SlotName, id: string) { change('Pinned content', `${id} to ${slot}`, (s) => { s.overrides = { ...s.overrides, pinned: { ...s.overrides.pinned, [slot]: id } }; }); },
  unpin(slot: SlotName) { change('Removed pin', slot, (s) => { const p = { ...s.overrides.pinned }; delete p[slot]; s.overrides = { ...s.overrides, pinned: p }; }); },
  reject(id: string, reason = 'editor decision') { change('Rejected candidate', `${id}: ${reason}`, (s) => { s.overrides = { ...s.overrides, rejected: [...new Set([...s.overrides.rejected, id])] }; }); },
  demote(id: string) { change('Demoted candidate', id, (s) => { s.overrides = { ...s.overrides, demoted: [...new Set([...s.overrides.demoted, id])] }; }); },
  boost(id: string, points: number) { change('Adjusted ranking', `${id}: ${points > 0 ? '+' : ''}${points} points`, (s) => { s.overrides = { ...s.overrides, boosted: { ...s.overrides.boosted, [id]: (s.overrides.boosted[id] ?? 0) + points } }; }); },
  clearOverrides(id: string) {
    change('Cleared overrides', id, (s) => {
      const b = { ...s.overrides.boosted }; delete b[id];
      const pinned = Object.fromEntries(Object.entries(s.overrides.pinned).filter(([, v]) => v !== id));
      s.overrides = { rejected: s.overrides.rejected.filter((x) => x !== id), demoted: s.overrides.demoted.filter((x) => x !== id), boosted: b, pinned };
    });
  },

  reviewPublisher(id: string, patch: Partial<Pick<Publisher, 'status' | 'permission' | 'credibility'>>) {
    const p = allPublishers().find((x) => x.id === id);
    change('Updated publisher', `${p?.name ?? id}: ${Object.entries(patch).map(([k, v]) => `${k} = ${v}`).join(', ')}`, (s) => { s.publishers = { ...s.publishers, [id]: { ...s.publishers[id], ...patch } }; });
  },
  setPaused(paused: boolean) { change(paused ? 'Paused automation' : 'Resumed automation', paused ? 'Scheduled cycles will skip until resumed' : undefined, (s) => { s.paused = paused; }); },
  setAutoPublish(on: boolean) { change(on ? 'Enabled controlled auto-publishing (pilot: still requires approval)' : 'Disabled auto-publishing', undefined, (s) => { s.autoPublish = on; }); },
  toggleQuery(id: string) { const q = state.queries.find((x) => x.id === id); change(q?.active ? 'Deactivated query' : 'Activated query', `${id}: ${q?.text}`, (s) => { s.queries = s.queries.map((x) => (x.id === id ? { ...x, active: !x.active } : x)); }); },
  addQuery(q: Omit<SearchQuery, 'id' | 'origin' | 'depth' | 'active'>) {
    const id = `QRY-${String(state.queries.length + 1).padStart(6, '0')}`;
    change('Added query', `${id}: ${q.text}`, (s) => { s.queries = [...s.queries, { ...q, id, origin: 'editor', depth: 0, active: true }]; });
  },
  toggleProvider(code: string) { change('Changed provider', code, (s) => { s.providers = s.providers.map((p) => (p.code === code ? { ...p, enabled: !p.enabled } : p)); }); },
  movePriority(code: string, dir: -1 | 1) {
    change('Changed provider priority', code, (s) => {
      const list = [...s.providers].sort((a, b) => a.priority - b.priority);
      const i = list.findIndex((p) => p.code === code); const j = i + dir;
      if (j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]];
      s.providers = list.map((p, k) => ({ ...p, priority: k + 1 }));
    });
  },
  setWatchlist(id: string, status: WatchlistDef['status']) { const w = state.watchlists.find((x) => x.id === id); change(status === 'active' ? 'Activated watchlist' : 'Paused watchlist', w?.name, (s) => { s.watchlists = s.watchlists.map((x) => (x.id === id ? { ...x, status } : x)); }); },

  /** Manual research import: same validation, classification, matching and scoring as discovered items. */
  importRows(rows: ManualRow[]) {
    const r = importManual(rows, {
      existing: allCandidates(), publishers: allPublishers(), asOf: TODAY, now: new Date().toISOString(), seqStart: state.imported.candidates.length,
      targets: db.organisations.map((o) => ({ id: o.id, label: o.name, kind: 'org' as const, aliases: [o.slug.replace(/-/g, ' ')] })),
      existingHeadlines: db.articles.map((a) => a.headline),
    });
    // Publisher IDs from the import continue the cycle's numbering.
    let n = allPublishers().length;
    const remap = new Map(r.publishers.map((p) => [p.id, `PUB-${String(++n).padStart(6, '0')}`]));
    r.publishers.forEach((p) => { p.id = remap.get(p.id)!; });
    r.candidates.forEach((c) => { c.publisherId = remap.get(c.publisherId) ?? c.publisherId; });
    change('Imported research manually', `${r.candidates.length} item(s) added, ${r.skipped.length} skipped`, (s) => {
      s.imported = { candidates: [...s.imported.candidates, ...r.candidates], publishers: [...s.imported.publishers, ...r.publishers] };
    });
    return r;
  },

  /** Step 11: prepare the review bundle for a candidate (idempotent). */
  propose(candidateId: string): EngineBundle {
    const existing = state.bundles.find((b) => b.candidateId === candidateId);
    if (existing) return existing;
    const c = allCandidates().find((x) => x.id === candidateId)!;
    const b = proposeBundle(c, { ...cycle, publishers: [...publishersNow().values()] }, computed().scores.get(candidateId), { orgName: (id) => db.organisations.find((o) => o.id === id) }, state.bundles.length + 1);
    change('Prepared review bundle', `${b.id}: ${b.items.length} proposed changes from “${c.originalHeadline.slice(0, 70)}”`, (s) => { s.bundles = [b, ...s.bundles]; });
    return b;
  },
  decide(bundleId: string, itemId: string, d: ItemDecision) {
    change(d === 'pending' ? 'Reset decision' : d === 'rejected' ? 'Rejected proposed change' : 'Approved proposed change', itemId, (s) => {
      s.bundles = s.bundles.map((b) => (b.id === bundleId && b.status !== 'Applied' ? { ...b, decisions: { ...b.decisions, [itemId]: d } } : b));
    });
  },
  approveAll(bundleId: string) {
    change('Approved all remaining changes', bundleId, (s) => {
      s.bundles = s.bundles.map((b) => (b.id === bundleId ? { ...b, decisions: Object.fromEntries(b.items.map((i) => [i.id, b.decisions[i.id] && b.decisions[i.id] !== 'pending' ? b.decisions[i.id] : 'approved'])) } : b));
    });
  },
  edit(bundleId: string, itemId: string, key: string, value: string) {
    state.bundles = state.bundles.map((b) => (b.id === bundleId ? { ...b, edits: { ...b.edits, [itemId]: { ...(b.edits[itemId] ?? {}), [key]: value } } } : b));
    state = { ...state }; version += 1; listeners.forEach((l) => l());
  },
  /** Step 12: publish only what the editor approved. */
  apply(bundleId: string) {
    const b = state.bundles.find((x) => x.id === bundleId)!;
    const c = allCandidates().find((x) => x.id === b.candidateId);
    if (!c) throw new Error('This candidate is no longer in the current research cycle.');
    const copy: EngineBundle = { ...b };
    const hyps: Hypothesis[] = [];
    commit((d) => {
      applyEngineBundle(copy, c, cycle.hypotheses, ACTOR, TODAY, d as never, (p) => (p === 'CHG' ? nextId('change') : nextId(({ ORG: 'org', PRJ: 'project', DEA: 'deal', ART: 'article' } as const)[p])), hyps);
    });
    const art = copy.result?.created.find((x) => x.kind === 'Curated article');
    change('Applied review bundle', `${b.id}: ${copy.result!.applied.length} applied, ${copy.result!.skipped.length} skipped`, (s) => {
      s.bundles = s.bundles.map((x) => (x.id === bundleId ? copy : x));
      s.hypotheses = [...s.hypotheses, ...hyps.filter((h) => !s.hypotheses.some((x) => x.id === h.id))];
      if (art) s.publications = [{ at: now(), candidateId: c.id, articleSlug: art.href.split('/').pop()!, headline: art.label, publisher: b.source.publisher, by: ACTOR, records: copy.result!.created.length + copy.result!.applied.length - 1 }, ...s.publications];
    });
    return copy.result!;
  },
};
