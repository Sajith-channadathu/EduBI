// Brief §2: a configurable query library by country, sector, content category and commercial
// topic, in English and Arabic, with date windows; plus the planner that picks queries for a
// cycle and skips anything already run inside its window (research history).
import type { ContentCategory, Lang, SearchQuery } from './types';

type Seed = [text: string, lang: Lang, category: ContentCategory, country?: string, sector?: string, topic?: string, windowDays?: number];

const SEEDS: Seed[] = [
  // UAE (primary)
  ['UAE private school acquisition 2026', 'en', 'transaction', 'AE', 'k-12', 'M&A'],
  ['new private school Dubai Abu Dhabi opening 2027 2028 operator', 'en', 'project', 'AE', 'k-12', 'new capacity'],
  ['KHDA ADEK new school approvals', 'en', 'regulation', 'AE', 'k-12', 'regulation', 14],
  ['international university branch campus UAE announced', 'en', 'branch_campus', 'AE', 'higher-education', 'branch campuses', 14],
  ['استحواذ مدارس خاصة الإمارات', 'ar', 'transaction', 'AE', 'k-12', 'M&A'],
  ['UAE nursery group investment', 'en', 'transaction', 'AE', 'early-years', 'investment'],
  ['UAE education investment fund schools', 'en', 'transaction', 'AE', 'k-12', 'investment'],
  // Saudi Arabia (primary)
  ['Saudi Arabia private school investment 2026', 'en', 'transaction', 'SA', 'k-12', 'investment'],
  ['Saudi education PPP schools tender', 'en', 'tender', 'SA', 'k-12', 'PPP', 14],
  ['Saudi international school license new campus Riyadh', 'en', 'project', 'SA', 'k-12', 'market entry'],
  ['استثمار في التعليم الخاص السعودية مدارس', 'ar', 'transaction', 'SA', 'k-12', 'investment'],
  ['جامعة فرع دولي السعودية ترخيص', 'ar', 'branch_campus', 'SA', 'higher-education', 'branch campuses', 14],
  ['Saudi education company IPO Tadawul', 'en', 'transaction', 'SA', 'k-12', 'capital markets', 14],
  // Rest of GCC
  ['Qatar Kuwait Bahrain Oman private school expansion', 'en', 'project', undefined, 'k-12', 'expansion', 14],
  // Africa
  ['Africa private school group investment', 'en', 'transaction', undefined, 'k-12', 'investment', 14],
  ['Egypt private university investment new campus', 'en', 'project', 'EG', 'higher-education', 'new capacity', 14],
  ['African edtech funding round', 'en', 'edtech_investment', undefined, 'edtech', 'funding', 14],
  // Cross-market categories
  ['education group CEO interview GCC expansion', 'en', 'interview', undefined, undefined, 'strategy', 30],
  ['GCC K-12 education market report', 'en', 'research', undefined, 'k-12', 'market data', 60],
  ['school operator appoints chief executive GCC', 'en', 'appointment', undefined, undefined, 'leadership', 14],
  ['education real estate school land developer GCC', 'en', 'property', undefined, 'education-real-estate', 'property'],
  ['special educational needs school investment UAE Saudi', 'en', 'transaction', undefined, 'sen-specialist', 'SEN'],
  ['education conference panel GCC investors podcast', 'en', 'media', undefined, undefined, 'events', 30],
];

export const QUERY_LIBRARY: SearchQuery[] = SEEDS.map(([text, lang, category, country, sector, topic, windowDays], i) => ({
  id: `QRY-${String(i + 1).padStart(6, '0')}`, text, lang, category, country, sector, topic, windowDays: windowDays ?? 7, origin: 'library', depth: 0, active: true,
}));

export interface PlanOptions { max: number; history?: { text: string; at: string }[]; asOf: string; followUps?: SearchQuery[]; categories?: ContentCategory[] }

/** Pick queries for a cycle: follow-ups first (bounded), then library queries not run within their window. */
export function planQueries(library: SearchQuery[], o: PlanOptions): { planned: SearchQuery[]; skipped: { query: SearchQuery; reason: string }[] } {
  const skipped: { query: SearchQuery; reason: string }[] = [];
  const recent = (q: SearchQuery) => (o.history ?? []).some((h) => norm(h.text) === norm(q.text) && daysBetween(h.at, o.asOf) < Math.min(q.windowDays, 1));
  const pool = [...(o.followUps ?? []), ...library.filter((q) => q.active && (!o.categories || o.categories.includes(q.category)))];
  const planned: SearchQuery[] = [];
  const seen = new Set<string>();
  for (const q of pool) {
    if (seen.has(norm(q.text))) { skipped.push({ query: q, reason: 'duplicate query text' }); continue; }
    if (recent(q)) { skipped.push({ query: q, reason: 'already run today (research history)' }); continue; }
    if (planned.length >= o.max) { skipped.push({ query: q, reason: 'over the request limit for this cycle' }); continue; }
    seen.add(norm(q.text));
    planned.push(q);
  }
  return { planned, skipped };
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
export const daysBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86400000;
