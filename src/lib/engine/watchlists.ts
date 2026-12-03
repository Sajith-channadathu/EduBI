// Brief §8: intelligence watchlists. Editor-defined lists match every candidate; the engine
// also suggests new lists when an organisation, investor or theme keeps appearing. Suggested
// lists stay inactive until an editor accepts them.
import type { Candidate, WatchlistDef, WatchlistEvent } from './types';

export const DEFAULT_WATCHLISTS: WatchlistDef[] = [
  { id: 'WL-000001', name: 'Saudi K-12 market entries', type: 'country_sector', keywords: ['saudi', 'riyadh', 'jeddah', 'السعودية', 'license', 'new campus'], entityIds: [], origin: 'editor', status: 'active' },
  { id: 'WL-000002', name: 'UAE school M&A', type: 'pending_transaction', keywords: ['acquisition', 'acquire', 'stake', 'استحواذ', 'dubai', 'abu dhabi'], entityIds: [], origin: 'editor', status: 'active' },
  { id: 'WL-000003', name: 'Branch campuses in the GCC', type: 'trend', keywords: ['branch campus', 'international campus', 'فرع'], entityIds: [], origin: 'editor', status: 'active' },
  { id: 'WL-000004', name: 'Education PPPs and tenders', type: 'policy', keywords: ['ppp', 'tender', 'public-private', 'مناقصة'], entityIds: [], origin: 'editor', status: 'active' },
  { id: 'WL-000005', name: 'Education IPOs and listings', type: 'investor', keywords: ['ipo', 'tadawul', 'listing', 'adx', 'dfm', 'طرح'], entityIds: [], origin: 'editor', status: 'active' },
  { id: 'WL-000006', name: 'African private school investors', type: 'investor', keywords: ['africa', 'nigeria', 'kenya', 'egypt', 'private equity'], entityIds: [], origin: 'editor', status: 'active' },
];

/** Every match of an active watchlist against a candidate (keywords need two hits, or one entity hit). */
export function matchWatchlists(cands: Candidate[], lists: WatchlistDef[]): WatchlistEvent[] {
  const events: WatchlistEvent[] = [];
  for (const c of cands) {
    if (c.excluded) continue;
    const text = `${c.originalHeadline} ${c.snippet}`.toLowerCase();
    for (const w of lists.filter((l) => l.status === 'active')) {
      const kw = w.keywords.filter((k) => text.includes(k.toLowerCase()));
      const ent = c.entities.filter((e) => e.matchedId && w.entityIds.includes(e.matchedId));
      if (ent.length || kw.length >= 2) {
        events.push({ watchlistId: w.id, candidateId: c.id, summary: ent.length ? `Mentions ${ent.map((e) => e.matchedLabel).join(', ')}` : `Matched ${kw.slice(0, 3).join(', ')}` });
        c.signals.watchlistHits += 1;
      }
    }
  }
  return events;
}

/** Suggest watchlists for organisations seen in two or more candidates that no list covers yet. */
export function suggestWatchlists(cands: Candidate[], lists: WatchlistDef[], nextId: () => string): WatchlistDef[] {
  const counts = new Map<string, { name: string; kind: string; ids: Set<string>; matchedId?: string }>();
  for (const c of cands.filter((x) => !x.excluded)) {
    for (const e of c.entities) {
      if (e.mention.kind === 'person' || e.mention.kind === 'country') continue;
      const key = (e.matchedId ?? e.mention.name).toLowerCase();
      const v = counts.get(key) ?? { name: e.matchedLabel ?? e.mention.name, kind: e.mention.kind, ids: new Set<string>(), matchedId: e.matchedId };
      v.ids.add(c.id);
      counts.set(key, v);
    }
  }
  const covered = (n: string) => lists.some((l) => l.name.toLowerCase().includes(n.toLowerCase()) || l.keywords.some((k) => k.toLowerCase() === n.toLowerCase()));
  return [...counts.values()]
    .filter((v) => v.ids.size >= 2 && !covered(v.name))
    .slice(0, 5)
    .map((v) => ({
      id: nextId(), name: `${v.name}`, type: v.kind === 'investor' ? 'investor' : v.kind === 'university' ? 'university' : v.kind === 'developer' ? 'developer' : 'operator',
      keywords: [v.name], entityIds: v.matchedId ? [v.matchedId] : [], origin: 'ai_suggested', status: 'suggested',
    } as WatchlistDef));
}
