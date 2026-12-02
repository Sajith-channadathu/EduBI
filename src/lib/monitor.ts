// Education Market Monitor: market activity derived from the shared records (no hardcoded totals).
import type { CountryCode, Region, Segment } from '@/data/types';
import { TODAY } from './format';
import { inRegion } from './graph';
import { deals, listings, projects, requirements, tenders } from './repo';

export type ActivityKind = 'Project' | 'Transaction' | 'Opportunity' | 'Tender' | 'Requirement';

export interface Activity {
  kind: ActivityKind;
  date: string;
  title: string;
  detail: string;
  country: CountryCode;
  segment?: Segment;
  href: string;
}

export interface MonitorCriteria { days: number; region: Region; country?: string; segment?: string; today?: string }

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

/** Every dated market event in the shared database. */
export function allActivity(): Activity[] {
  const out: Activity[] = [];
  projects.forEach((p) => p.history.forEach((h, i) => out.push({
    kind: 'Project', date: h.date, title: p.name, detail: i === 0 ? 'Project announced' : `Status: ${h.status}`,
    country: p.country, segment: p.segment, href: `/projects/${p.slug}`,
  })));
  deals.forEach((d) => out.push({ kind: 'Transaction', date: d.date, title: d.title, detail: d.type, country: d.country, segment: d.segment, href: `/deals/${d.slug}` }));
  listings.forEach((l) => out.push({ kind: 'Opportunity', date: l.posted, title: l.title, detail: 'Opportunity listed', country: l.country, segment: l.segment, href: `/opportunities/${l.ref}` }));
  tenders.forEach((t) => out.push({ kind: 'Tender', date: t.published, title: t.title, detail: `Tender published · ${t.category}`, country: t.country, href: `/opportunities/tenders/${t.slug}` }));
  requirements.forEach((r) => r.countries.slice(0, 1).forEach((c) => out.push({ kind: 'Requirement', date: r.posted, title: r.title, detail: `${r.requirementType} requirement`, country: c, segment: r.segments[0], href: `/opportunities/requirements/${r.ref}` })));
  return out;
}

export function marketActivity(c: MonitorCriteria) {
  const today = c.today ?? TODAY;
  const items = allActivity()
    .filter((a) => { const d = daysBetween(a.date, today); return d >= 0 && d < c.days; })
    .filter((a) => inRegion(a.country, c.region) && (!c.country || a.country === c.country) && (!c.segment || a.segment === c.segment))
    .sort((a, b) => b.date.localeCompare(a.date));
  const kinds: ActivityKind[] = ['Project', 'Transaction', 'Opportunity', 'Tender', 'Requirement'];
  const counts = Object.fromEntries(kinds.map((k) => [k, items.filter((i) => i.kind === k).length])) as Record<ActivityKind, number>;
  // Buckets: weeks for 30/90 days, days for 7 days.
  const step = c.days <= 7 ? 1 : 7;
  const buckets = Array.from({ length: Math.ceil(c.days / step) }, (_, i) => {
    const end = Date.parse(today) - i * step * 86400000;
    const start = end - step * 86400000;
    const inB = items.filter((a) => { const t = Date.parse(a.date); return t > start && t <= end; });
    return { label: new Date(end).toISOString().slice(5, 10), counts: Object.fromEntries(kinds.map((k) => [k, inB.filter((a) => a.kind === k).length])) as Record<ActivityKind, number>, total: inB.length };
  }).reverse();
  const byCountry = [...new Set(items.map((i) => i.country))].map((iso) => ({ iso, total: items.filter((i) => i.country === iso).length, ...Object.fromEntries(kinds.map((k) => [k, items.filter((i) => i.country === iso && i.kind === k).length])) }))
    .sort((a, b) => b.total - a.total) as ({ iso: CountryCode; total: number } & Record<ActivityKind, number>)[];
  return { items, counts, buckets, byCountry, kinds };
}
