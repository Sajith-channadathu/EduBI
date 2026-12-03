// Steps 9–10: the AI editor-in-chief (brief §5). It compares the cycle's candidates with each
// other and with what is already featured, fills the homepage slots, and writes down a reason
// for every selection, rejection, promotion, demotion and incumbent it keeps.
//
// Scoring ranks; it does not authorise. Before anything is placed, the gates below check
// exclusion, publisher permission, embedded instructions, duplicate events and publisher trust.
// Nothing here publishes: every placement is a recommendation that an editor approves.
import { DEFAULT_THRESHOLDS, type Thresholds } from './config';
import type { Candidate, ContentClass, EditorialDecision, EditorialScore, Placement, Publisher, SlotName } from './types';

/** Something already on the homepage (or recently featured), re-scored at today's date. */
export interface Incumbent { slot: SlotName; candidateId: string; headline: string; since: string; total: number; primaryClass: ContentClass; countries: string[]; pinned?: boolean; clusterKey?: string }

export interface EditorOverrides {
  pinned?: Partial<Record<SlotName, string>>;   // slot -> candidate id, always kept
  rejected?: string[];                           // never place
  demoted?: string[];                            // not eligible for lead or secondary
  boosted?: Record<string, number>;              // manual ranking adjustment, in points
}

export interface EditorInput {
  candidates: Candidate[];
  scores: Map<string, EditorialScore>;
  publishers: Map<string, Publisher>;
  incumbents?: Incumbent[];
  overrides?: EditorOverrides;
  thresholds?: Thresholds;
  asOf: string;
  by?: string;
}

export interface EditorOutput { placements: Placement[]; decisions: EditorialDecision[]; newsletter: string[]; eligible: string[] }

/** Slot rules: which classes fit, how many, and the minimum band. */
export const SLOTS: { slot: SlotName; label: string; max: number; classes?: ContentClass[]; min: keyof Thresholds; keepMargin: number }[] = [
  { slot: 'lead', label: 'Lead story', max: 1, min: 'featured', keepMargin: 3 },
  { slot: 'secondary', label: 'Secondary stories', max: 3, min: 'featured', keepMargin: 3 },
  { slot: 'interview', label: 'Featured interview', max: 1, classes: ['interview'], min: 'regular', keepMargin: 5 },
  { slot: 'intelligence', label: 'Featured intelligence', max: 1, classes: ['research_report', 'analysis'], min: 'regular', keepMargin: 5 },
  { slot: 'transaction', label: 'Featured transaction', max: 1, classes: ['transaction'], min: 'regular', keepMargin: 2 },
  { slot: 'project', label: 'Featured project', max: 1, classes: ['education_project'], min: 'regular', keepMargin: 2 },
  { slot: 'opportunity', label: 'Featured opportunity signal', max: 1, classes: ['investment_opportunity', 'tender', 'commercial_signal'], min: 'regular', keepMargin: 2 },
];

export const SLOT_LABEL: Record<SlotName, string> = {
  ...Object.fromEntries(SLOTS.map((s) => [s.slot, s.label])) as Record<SlotName, string>,
  newsletter: 'Newsletter', regular: 'Regular section',
};

/** Gate: may this candidate appear on the portal at all, and may it be featured? */
export function gate(c: Candidate, pub: Publisher | undefined, overrides: EditorOverrides = {}): { publishable: boolean; featurable: boolean; reason?: string } {
  if (c.excluded) return { publishable: false, featurable: false, reason: `Excluded: ${c.excluded}` };
  if (overrides.rejected?.includes(c.id)) return { publishable: false, featurable: false, reason: 'Rejected by an editor' };
  if (c.permission === 'blocked' || pub?.status === 'blocked') return { publishable: false, featurable: false, reason: 'Publisher is blocked in source permissions' };
  if (c.injectionFlags.length) return { publishable: false, featurable: false, reason: `Held for review: embedded instructions (${c.injectionFlags[0]})` };
  if (c.clusterId && c.representative === false) return { publishable: true, featurable: false, reason: 'Another report of the same event scored higher' };
  if (overrides.demoted?.includes(c.id)) return { publishable: true, featurable: false, reason: 'Demoted by an editor' };
  if (pub?.status === 'new' && c.verification !== 'corroborated') return { publishable: true, featurable: false, reason: `Newly discovered publisher (${pub.name}) not yet reviewed, and no second source` };
  if (c.dateConfidence === 'unknown') return { publishable: true, featurable: false, reason: 'Publication date unknown' };
  return { publishable: true, featurable: true };
}

export function recommend(input: EditorInput): EditorOutput {
  const t = input.thresholds ?? DEFAULT_THRESHOLDS;
  const by = input.by ?? 'AI editor-in-chief';
  const ov = input.overrides ?? {};
  const decisions: EditorialDecision[] = [];
  const placements: Placement[] = [];
  const used = new Set<string>();
  const usedClusters = new Set<string>();
  const total = (id: string) => (input.scores.get(id)?.total ?? 0) + (ov.boosted?.[id] ?? 0);
  const band = (id: string) => input.scores.get(id)?.band ?? 'reject';
  const head = (id: string) => input.candidates.find((c) => c.id === id)?.originalHeadline.slice(0, 80) ?? id;

  // Gates and the reject band.
  const pool: Candidate[] = [];
  for (const c of input.candidates) {
    const g = gate(c, input.publishers.get(c.publisherId), ov);
    if (!g.publishable) { decisions.push({ candidateId: c.id, decision: 'rejected', reason: g.reason!, comparedWith: [], by }); continue; }
    if (total(c.id) < t.database) { decisions.push({ candidateId: c.id, decision: 'rejected', reason: `Score ${total(c.id)} is below the database threshold (${t.database})`, comparedWith: [], by }); continue; }
    if (c.dateConfidence === 'unknown' && !ov.boosted?.[c.id]) { decisions.push({ candidateId: c.id, decision: 'demoted', reason: 'Database only: publication date unknown. Confirm the date at the source before it can be published, so old news is never shown as new', comparedWith: [], by }); continue; }
    if (!g.featurable) decisions.push({ candidateId: c.id, decision: 'demoted', reason: `Not eligible for featured slots: ${g.reason}`, comparedWith: c.clusterId ? input.candidates.filter((x) => x.clusterId === c.clusterId && x.id !== c.id).map((x) => x.id) : [], by });
    pool.push(c);
  }
  const featurable = new Set(pool.filter((c) => gate(c, input.publishers.get(c.publisherId), ov).featurable).map((c) => c.id));
  const ranked = [...pool].sort((a, b) => total(b.id) - total(a.id));

  const take = (slot: SlotName, c: Candidate, reason: string, comparedWith: string[], decision: EditorialDecision['decision'] = 'selected') => {
    placements.push({ slot, candidateId: c.id, since: input.asOf, pinned: decision === 'pinned' });
    used.add(c.id); if (c.clusterId) usedClusters.add(c.clusterId);
    decisions.push({ candidateId: c.id, decision, slot, reason, comparedWith, by });
  };

  for (const s of SLOTS) {
    // 1. Pinned items always stay.
    const pin = ov.pinned?.[s.slot];
    const pinned = pin && input.candidates.find((c) => c.id === pin);
    if (pinned) { take(s.slot, pinned, `Pinned to ${s.label.toLowerCase()} by an editor`, [], 'pinned'); if (s.max === 1) continue; }
    const incumbents = (input.incumbents ?? []).filter((i) => i.slot === s.slot).sort((a, b) => b.total - a.total);
    for (const inc of incumbents.filter((i) => i.pinned)) {
      placements.push({ slot: s.slot, candidateId: inc.candidateId, since: inc.since, pinned: true });
      decisions.push({ candidateId: inc.candidateId, decision: 'kept', slot: s.slot, reason: `Pinned since ${inc.since}`, comparedWith: [], by });
    }

    let filled = placements.filter((p) => p.slot === s.slot).length;
    const fits = (c: Candidate) => !used.has(c.id) && featurable.has(c.id) && total(c.id) >= t[s.min]
      && (!s.classes || s.classes.includes(c.primaryClass) || (s.slot === 'opportunity' && c.classes.some((k) => s.classes!.includes(k))))
      && (!c.clusterId || !usedClusters.has(c.clusterId))
      && diverse(s.slot, c);
    const challengers = ranked.filter(fits);
    const live = incumbents.filter((i) => !i.pinned && !used.has(i.candidateId));

    while (filled < s.max) {
      const ch = challengers.find((c) => !used.has(c.id) && (!c.clusterId || !usedClusters.has(c.clusterId)) && diverse(s.slot, c));
      const inc = live.find((i) => !used.has(i.candidateId));
      if (!ch && !inc) break;
      if (inc && (!ch || inc.total + s.keepMargin >= total(ch.id))) {
        // An older valuable item stays featured (brief §5) unless a challenger clearly beats it.
        placements.push({ slot: s.slot, candidateId: inc.candidateId, since: inc.since });
        used.add(inc.candidateId); if (inc.clusterKey) usedClusters.add(inc.clusterKey);
        decisions.push({ candidateId: inc.candidateId, decision: 'kept', slot: s.slot, by, comparedWith: ch ? [ch.id] : [],
          reason: ch ? `Kept: still scores ${inc.total} today against ${total(ch.id)} for “${head(ch.id)}”, inside the ${s.keepMargin}-point margin needed to replace it`
                     : `Kept: no new ${s.label.toLowerCase()} candidate this cycle` });
      } else if (ch) {
        const why = [`Score ${total(ch.id)} (${band(ch.id)})`];
        if (s.slot === 'lead' && total(ch.id) < t.lead) why.push(`no item reached the lead threshold of ${t.lead}, so the strongest featured item leads`);
        if (inc) why.push(`replaces “${inc.headline.slice(0, 60)}” (now ${inc.total})`);
        const runner = challengers.find((c) => c.id !== ch.id && !used.has(c.id));
        if (runner) why.push(`ahead of “${head(runner.id)}” (${total(runner.id)})`);
        if (ov.boosted?.[ch.id]) why.push(`includes an editor adjustment of ${ov.boosted[ch.id] > 0 ? '+' : ''}${ov.boosted[ch.id]}`);
        take(s.slot, ch, why.join('; '), [inc?.candidateId, runner?.id].filter(Boolean) as string[], inc ? 'promoted' : 'selected');
        if (inc) decisions.push({ candidateId: inc.candidateId, decision: 'demoted', slot: s.slot, reason: `Replaced in ${s.label.toLowerCase()} by a stronger item (${total(ch.id)} vs ${inc.total})`, comparedWith: [ch.id], by });
      }
      filled += 1;
    }
    if (!filled) decisions.push({ candidateId: '-', decision: 'kept', slot: s.slot, reason: `${s.label}: no eligible candidate scored at least ${t[s.min]}; slot left as is`, comparedWith: [], by });
  }

  // Regular content: everything publishable at or above the regular threshold that was not featured.
  for (const c of ranked) {
    if (used.has(c.id)) continue;
    if (total(c.id) >= t.regular) { placements.push({ slot: 'regular', candidateId: c.id, since: input.asOf }); decisions.push({ candidateId: c.id, decision: 'selected', slot: 'regular', reason: `Regular section: score ${total(c.id)}`, comparedWith: [], by }); }
    else decisions.push({ candidateId: c.id, decision: 'selected', reason: `Database and internal research only: score ${total(c.id)} (${t.database}–${t.regular - 1})`, comparedWith: [], by });
  }

  // Newsletter: lead, secondary and featured slots from this cycle, one per cluster, up to six.
  const order: SlotName[] = ['lead', 'secondary', 'transaction', 'project', 'opportunity', 'interview', 'intelligence', 'regular'];
  const newsletter = placements
    .filter((p) => input.candidates.some((c) => c.id === p.candidateId) && (p.slot !== 'regular' || total(p.candidateId) >= t.featured))
    .sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot) || total(b.candidateId) - total(a.candidateId))
    .map((p) => p.candidateId)
    .filter((id, i, a) => a.indexOf(id) === i)
    .slice(0, 6);
  newsletter.forEach((id) => decisions.push({ candidateId: id, decision: 'selected', slot: 'newsletter', reason: 'Recommended for the next newsletter issue', comparedWith: [], by }));

  return { placements, decisions, newsletter, eligible: [...featurable] };

  /** Diversity for lead and secondary: at most two from one country and one per primary class. */
  function diverse(slot: SlotName, c: Candidate) {
    if (slot !== 'secondary') return true;
    const top = placements.filter((p) => p.slot === 'lead' || p.slot === 'secondary').map((p) => input.candidates.find((x) => x.id === p.candidateId)).filter(Boolean) as Candidate[];
    if (top.some((x) => x.primaryClass === c.primaryClass && x.countries[0] === c.countries[0])) return false;
    const country = c.countries[0];
    return !country || top.filter((x) => x.countries[0] === country).length < 2;
  }
}
