// Step 7 (continued): hypotheses (brief §7). A hypothesis is an inference, never a fact. It is
// stored apart from verified relationships, always carries its evidence, and is never turned
// into a marketplace listing automatically: the only way a hypothesis reaches the portal is as
// an "AI insight" that an editor approves, worded as a possibility, with its sources.
import type { Candidate, Hypothesis } from './types';

const TYPE_FOR: [RegExp, Hypothesis['type'], (who: string, where: string) => string][] = [
  [/\b(in talks|weighs?|considering|explor(es|ing)) .*(sale|stake|acqui|buy|invest)/i, 'possible_transaction', (w) => `${w} may be involved in a transaction that has not been announced`],
  [/\b(plans?( to)?|eyes?|targets?|seeks? to enter|looking to|explor(es|ing)|talks|considering)\b.*\b(entry|enter|expan|open|launch|market|growth)/i, 'possible_market_entry', (w, c) => `${w} may be preparing to enter or expand in ${c || 'a new market'}`],
  [/\b(seeks? (investor|operator|partner)|for sale|request for (proposal|expression)|eoi|operator sought)\b/i, 'possible_opportunity', (w, c) => `${w} may be seeking a partner, operator or investor${c ? ` in ${c}` : ''}`],
];

/** Form or update hypotheses from this cycle's candidates. Existing hypotheses gain evidence. */
export function formHypotheses(cands: Candidate[], existing: Hypothesis[] = [], idFor: (n: number) => string = (n) => `HYP-${String(n).padStart(6, '0')}`): Hypothesis[] {
  const out = existing.map((h) => ({ ...h, evidence: [...h.evidence] }));
  for (const c of cands) {
    if (c.excluded || c.injectionFlags.length) continue;
    const text = `${c.originalHeadline}. ${c.snippet}`;
    const signal = c.classes.some((k) => k === 'commercial_signal' || k === 'investment_opportunity');
    if (!signal) continue;
    const rule = TYPE_FOR.find(([re]) => re.test(text));
    if (!rule) continue;
    const [, type, phrase] = rule;
    const who = c.entities.find((e) => e.mention.kind !== 'person' && e.mention.kind !== 'country');
    if (!who) continue;
    const key = who.matchedId ?? `new:${who.mention.name.toLowerCase()}`;
    const NAMES: Record<string, string> = { AE: 'the UAE', SA: 'Saudi Arabia', QA: 'Qatar', KW: 'Kuwait', BH: 'Bahrain', OM: 'Oman', EG: 'Egypt', NG: 'Nigeria', KE: 'Kenya', ZA: 'South Africa', MA: 'Morocco', GH: 'Ghana' };
    const country = c.countries.map((x) => NAMES[x] ?? x).join(' and ');
    let h = out.find((x) => x.type === type && x.entityIds.includes(key));
    if (!h) {
      h = { id: idFor(out.length + 1), statement: phrase(who.matchedLabel ?? who.mention.name, country), type, entityIds: [key], confidence: 0.3, status: 'open', evidence: [] };
      out.push(h);
    }
    if (!h.evidence.some((e) => e.url === c.url)) {
      h.evidence.push({ candidateId: c.id, url: c.url, note: `“${c.originalHeadline.slice(0, 90)}”${c.publishedAt ? ` (${c.publishedAt})` : ''}`, supports: true });
    }
    if (!c.hypothesisIds.includes(h.id)) c.hypothesisIds.push(h.id);
  }
  // Confidence grows with independent supporting sources; nothing becomes "confirmed" here.
  for (const h of out) {
    const hosts = new Set(h.evidence.filter((e) => e.supports).map((e) => { try { return new URL(e.url).hostname; } catch { return e.url; } }));
    const against = h.evidence.filter((e) => !e.supports).length;
    h.confidence = Math.round(Math.min(0.75, 0.3 + 0.15 * (hosts.size - 1) - 0.2 * against) * 100) / 100;
    if (h.status === 'open' && hosts.size >= 2) h.status = 'supported';
  }
  return out;
}

/** The public wording of an approved hypothesis. It states uncertainty and lists the evidence. */
export function insightText(h: Hypothesis) {
  return `AI insight, not a confirmed listing: ${h.statement}. Based on ${h.evidence.length} report(s); confidence ${Math.round(h.confidence * 100)}%. EduBI has not verified this with the parties.`;
}
