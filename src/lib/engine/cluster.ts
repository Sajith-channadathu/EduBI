// Step 4: remove duplicates and cluster reports of the same event (brief §5: "avoid featuring
// multiple reports of the same event"). Exact canonical-URL duplicates are merged; different
// URLs are clustered when their headlines are similar or they share entities and amounts.
import type { Candidate, Cluster } from './types';

const STOP = new Set(['the', 'a', 'an', 'in', 'on', 'of', 'for', 'and', 'to', 'with', 'by', 'from', 'at', 'as', 'its', 'is', 'are', 'new', 'says', 'after', 'into', 'over', 'up', 'school', 'schools', 'education']);
export const tokens = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9؀-ۿ ]+/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));

export function jaccard(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return 0;
  const inter = [...a].filter((x) => b.has(x)).length;
  return inter / (a.size + b.size - inter);
}

function sameEvent(a: Candidate, b: Candidate): string | undefined {
  const sim = jaccard(tokens(a.originalHeadline), tokens(b.originalHeadline));
  if (sim >= 0.5) return `similar headlines (${Math.round(sim * 100)}% overlap)`;
  const key = (e: Candidate['entities'][number]) => e.matchedId ?? e.mention.name.toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, ' ').trim();
  const ea = new Set(a.entities.filter((e) => e.mention.kind !== 'person' && e.mention.kind !== 'country').map(key));
  const sharedEntity = b.entities.some((e) => ea.has(key(e))) || [...tokens(a.originalHeadline)].some((t) => /\d/.test(t) === false && t.length > 5 && tokens(b.originalHeadline).has(t) && !/^(saudi|arabia|riyadh|dubai|private|international|market|investment|education)$/.test(t) && sim >= 0.2);
  const sharedAmount = a.extracted.amounts.some((x) => b.extracted.amounts.some((y) => x.usdMillions && x.usdMillions === y.usdMillions));
  const sameClass = a.primaryClass === b.primaryClass;
  const close = !a.publishedAt || !b.publishedAt || Math.abs(Date.parse(a.publishedAt) - Date.parse(b.publishedAt)) <= 4 * 86400000;
  if (sharedEntity && (sharedAmount || sameClass) && close && a.publishedAt && b.publishedAt) return 'same organisation, same kind of event, same week';
  return undefined;
}

/** Union-find over candidates; returns clusters with more than one report. */
export function clusterCandidates(cands: Candidate[]): Cluster[] {
  const parent = cands.map((_, i) => i);
  const reasons = new Map<number, string>();
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < cands.length; i++) {
    for (let j = i + 1; j < cands.length; j++) {
      const why = sameEvent(cands[i], cands[j]);
      if (why) { const a = find(i), b = find(j); if (a !== b) { parent[b] = a; reasons.set(a, why); } }
    }
  }
  const groups = new Map<number, number[]>();
  cands.forEach((_, i) => groups.set(find(i), [...(groups.get(find(i)) ?? []), i]));
  const clusters: Cluster[] = [];
  let n = 0;
  for (const [root, members] of groups) {
    if (members.length < 2) continue;
    n += 1;
    const id = `CLU-${(cands[0]?.cycleId ?? 'CYC-0').replace(/^CYC-/, '')}-${n}`;
    clusters.push({ id, label: cands[members[0]].originalHeadline.slice(0, 90), candidateIds: members.map((i) => cands[i].id), reason: reasons.get(root) ?? 'similar reports' });
    members.forEach((i) => { cands[i].clusterId = id; });
  }
  return clusters;
}

/** After scoring: the best-scoring report represents its cluster; the rest are kept but cannot be featured. */
export function pickRepresentatives(clusters: Cluster[], scoreOf: (id: string) => number, cands: Candidate[]) {
  for (const c of clusters) {
    const best = [...c.candidateIds].sort((a, b) => scoreOf(b) - scoreOf(a))[0];
    c.representativeId = best;
    c.candidateIds.forEach((id) => { const x = cands.find((k) => k.id === id); if (x) x.representative = id === best; });
  }
}
