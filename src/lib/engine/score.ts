// Step 8: the editorial scoring model (brief §4). Every component is 0–100 with a plain-English
// explanation; the total is the weighted sum. Weights and thresholds are editable, and the
// same function runs in the engine and in the admin so changes re-rank immediately.
// Scoring never replaces verification or publishing-permission checks (see editor.ts).
import { CLASS_PRIORITY, COMPONENT_LABELS, DEFAULT_THRESHOLDS, DEFAULT_WEIGHTS, GEO_DEFAULT, GEO_SCORE, HALF_LIFE_DAYS, type Thresholds, type Weights } from './config';
import type { Band, Candidate, ComponentScore, EditorialScore, Publisher, ScoreComponent } from './types';

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export function bandFor(total: number, t: Thresholds = DEFAULT_THRESHOLDS): Band {
  return total >= t.lead ? 'lead' : total >= t.featured ? 'featured' : total >= t.regular ? 'regular' : total >= t.database ? 'database' : 'reject';
}

export const BAND_LABEL: Record<Band, string> = {
  lead: 'Main featured story candidate', featured: 'Featured section candidate', regular: 'Regular section content',
  database: 'Database or internal research only', reject: 'Reject or archive',
};

export function scoreCandidate(c: Candidate, pub: Publisher | undefined, asOf: string, w: Weights = DEFAULT_WEIGHTS, t: Thresholds = DEFAULT_THRESHOLDS): EditorialScore {
  const parts: Record<ScoreComponent, { score: number; explanation: string }> = {
    commercial: commercial(c),
    strategic: strategic(c),
    credibility: credibility(c, pub),
    geographic: geographic(c),
    freshness: freshness(c, asOf),
    impact: { score: clamp(c.signals.impact), explanation: impactWhy(c) },
    depth: depth(c),
    novelty: novelty(c),
  };
  const wsum = Object.values(w).reduce((a, b) => a + b, 0) || 1;
  const components: ComponentScore[] = (Object.keys(parts) as ScoreComponent[]).map((k) => ({ component: k, score: parts[k].score, weight: w[k], explanation: parts[k].explanation }));
  const total = Math.round((components.reduce((s, x) => s + x.score * x.weight, 0) / wsum) * 10) / 10;
  return { candidateId: c.id, total, band: bandFor(total, t), components };
}

function commercial(c: Candidate) {
  const usd = Math.max(0, ...c.extracted.amounts.map((a) => a.usdMillions ?? 0));
  const bits = [c.summaryMethod === 'claude' ? 'Model judgment' : 'Rule-based judgment', usd ? `value ≈ USD ${usd}m` : 'no value stated', c.classes.includes('transaction') ? 'transaction' : '', c.classes.includes('education_project') ? 'new capacity' : ''].filter(Boolean);
  return { score: clamp(c.signals.commercial), explanation: bits.join('; ') };
}

function strategic(c: Candidate) {
  const base = Math.max(...c.classes.map((k) => CLASS_PRIORITY[k] ?? 50));
  const watch = Math.min(15, c.signals.watchlistHits * 8);
  const sectorBoost = c.sectors.some((s) => ['k-12', 'higher-education', 'early-years', 'sen-specialist', 'education-real-estate'].includes(s)) ? 0 : -8;
  return { score: clamp(base + watch + sectorBoost), explanation: `Class priority ${base} (${c.primaryClass.replace('_', ' ')})${watch ? `; +${watch} for ${c.signals.watchlistHits} watchlist hit(s)` : ''}${sectorBoost ? '; outside core sectors' : ''}` };
}

function credibility(c: Candidate, pub?: Publisher) {
  let s = pub?.credibility ?? 50;
  const notes = [pub ? `${pub.name}: ${pub.credibilityBasis.toLowerCase()} (${pub.credibility})` : 'Unknown publisher (50)'];
  if (c.injectionFlags.length) { s -= 30; notes.push(`−30: embedded instructions detected (${c.injectionFlags[0]})`); }
  if (c.verification === 'corroborated') { s += 8; notes.push('+8: corroborated by another publisher in this cycle'); }
  if (c.dateConfidence === 'unknown') { s -= 5; notes.push('−5: publication date unknown'); }
  return { score: clamp(s), explanation: notes.join('; ') };
}

function geographic(c: Candidate) {
  if (!c.countries.length) return { score: GEO_DEFAULT, explanation: 'No target country identified' };
  const best = Math.max(...c.countries.map((iso) => GEO_SCORE[iso] ?? GEO_DEFAULT));
  const top = c.countries.find((iso) => (GEO_SCORE[iso] ?? GEO_DEFAULT) === best)!;
  return { score: best, explanation: `${top}${best === 100 ? ' is a primary market' : best >= 55 ? ' is a secondary market' : ' is outside coverage'}` };
}

export function freshness(c: Pick<Candidate, 'publishedAt' | 'eventDate' | 'primaryClass'>, asOf: string) {
  const date = c.publishedAt ?? c.eventDate;
  if (!date) return { score: 40, explanation: 'Date unknown: neutral-low freshness' };
  const age = Math.max(0, (Date.parse(asOf) - Date.parse(date)) / 86400000);
  const hl = HALF_LIFE_DAYS[c.primaryClass] ?? 7;
  return { score: clamp(100 * Math.pow(0.5, age / hl)), explanation: `${Math.round(age)} day(s) old; half-life ${hl} days for ${c.primaryClass.replace('_', ' ')}` };
}

function impactWhy(c: Candidate) {
  const bits = [];
  if (c.extracted.amounts[0]) bits.push(`value ${c.extracted.amounts[0].text}`);
  if (c.extracted.capacity) bits.push(`${c.extracted.capacity.toLocaleString('en-GB')} seats`);
  if (c.classes.includes('regulatory')) bits.push('affects all operators in scope');
  return bits.length ? bits.join('; ') : 'No size indicators found';
}

function depth(c: Candidate) {
  const facts = c.extracted.amounts.length + (c.extracted.capacity ? 1 : 0) + c.extracted.years.length + c.entities.filter((e) => e.matchedId).length;
  const len = (c.snippet ?? '').length;
  const s = 30 + Math.min(40, facts * 10) + Math.min(30, len / 20);
  return { score: clamp(s), explanation: `${facts} concrete fact(s); ${len} characters of description available` };
}

function novelty(c: Candidate) {
  const sim = c.signals.similarityToExisting;
  const s = 100 - sim * 100 + Math.min(20, c.signals.newEntities * 10);
  return { score: clamp(s), explanation: `${Math.round(sim * 100)}% similar to existing EduBI coverage${c.signals.newEntities ? `; ${c.signals.newEntities} organisation(s) new to the database` : ''}` };
}

export const componentLabel = (k: ScoreComponent) => COMPONENT_LABELS[k];
