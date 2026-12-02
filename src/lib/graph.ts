// Linked-intelligence helpers. Every page reads the same structured records and
// derives its related items here, so one record shows up everywhere it is relevant.
import { articles } from '@/data/articles';
import { countries } from '@/data/countries';
import { categoryLabels, listings, requirements, tenders } from '@/data/marketplace';
import { changeEvents, institutions, organisations, relationships } from '@/data/organisations';
import { deals, projects } from '@/data/projects-deals';
import type { CountryCode, EntityKind, EntityRef, Region } from '@/data/types';

export const GCC: CountryCode[] = ['AE', 'SA', 'QA', 'KW', 'BH', 'OM'];
export const AFRICA: CountryCode[] = ['EG', 'MA', 'NG', 'KE', 'ZA'];

export const regionLabels: Record<Region, string> = {
  ALL: 'All markets', AE: 'UAE', SA: 'Saudi Arabia', GCC: 'GCC', AFRICA: 'Africa',
};

export function inRegion(c: CountryCode | CountryCode[], region: Region): boolean {
  const list = Array.isArray(c) ? c : [c];
  if (region === 'ALL') return true;
  if (region === 'GCC') return list.some((x) => GCC.includes(x));
  if (region === 'AFRICA') return list.some((x) => AFRICA.includes(x));
  return list.includes(region);
}

export const getOrg = (s: string) => organisations.find((o) => o.slug === s);
export const getInstitution = (s: string) => institutions.find((o) => o.slug === s);
export const getProject = (s: string) => projects.find((o) => o.slug === s);
export const getDeal = (s: string) => deals.find((o) => o.slug === s);
export const getListing = (s: string) => listings.find((o) => o.ref === s);
export const getRequirement = (s: string) => requirements.find((o) => o.ref === s);
export const getTender = (s: string) => tenders.find((o) => o.slug === s);
export const getArticle = (s: string) => articles.find((o) => o.slug === s);
export const getCountry = (iso: string) => countries.find((c) => c.iso === iso.toUpperCase());
export const countryName = (iso: CountryCode) => getCountry(iso)?.name ?? iso;
export const countryShort = (iso: CountryCode) => (iso === 'AE' ? 'UAE' : iso === 'SA' ? 'Saudi Arabia' : countryName(iso));
export const orgName = (s?: string) => (s ? getOrg(s)?.name ?? s : '—');

export function articleHref(slug: string): string {
  const a = getArticle(slug);
  if (a?.type === 'interview') return `/interviews/${slug}`;
  if (a?.type === 'intelligence') return `/intelligence/${slug}`;
  return `/news/${slug}`;
}

export function entityHref(r: EntityRef): string {
  switch (r.kind) {
    case 'org': return `/org/${r.id}`;
    case 'institution': return `/institution/${r.id}`;
    case 'project': return `/projects/${r.id}`;
    case 'deal': return `/deals/${r.id}`;
    case 'listing': return `/opportunities/${r.id}`;
    case 'requirement': return `/opportunities/requirements/${r.id}`;
    case 'tender': return `/opportunities/tenders/${r.id}`;
    case 'country': return `/country/${r.id.toLowerCase()}`;
    case 'article': return articleHref(r.id);
  }
}

export const kindLabels: Record<EntityKind, string> = {
  org: 'Organisation', institution: 'Institution', project: 'Project', deal: 'Transaction', listing: 'Opportunity',
  requirement: 'Requirement', tender: 'Tender', country: 'Country', article: 'Article',
};

export function entityLabel(r: EntityRef): string {
  switch (r.kind) {
    case 'org': return getOrg(r.id)?.name ?? r.id;
    case 'institution': return getInstitution(r.id)?.name ?? r.id;
    case 'project': return getProject(r.id)?.name ?? r.id;
    case 'deal': return getDeal(r.id)?.title ?? r.id;
    case 'listing': return getListing(r.id)?.title ?? r.id;
    case 'requirement': return getRequirement(r.id)?.title ?? r.id;
    case 'tender': return getTender(r.id)?.title ?? r.id;
    case 'country': return countryName(r.id as CountryCode);
    case 'article': return getArticle(r.id)?.headline ?? r.id;
  }
}

const same = (a: EntityRef, b: EntityRef) => a.kind === b.kind && a.id === b.id;

export function articlesMentioning(r: EntityRef) {
  return articles
    .filter((a) => a.mentions.some((m) => same(m, r)) || (r.kind === 'country' && a.countries.includes(r.id as CountryCode)))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function relationshipsFor(r: EntityRef) {
  return relationships.filter((x) => same(x.from, r) || same(x.to, r));
}

export function changesFor(r: EntityRef) {
  return changeEvents.filter((c) => same(c.entity, r)).sort((a, b) => b.date.localeCompare(a.date));
}

export function listingsLinkedTo(r: EntityRef) {
  return listings.filter((l) => l.related?.some((x) => same(x, r)));
}

/** Everything connected to an organisation (FR-DIR-04, FR-INT-16). */
export function orgGraph(slug: string) {
  const ref: EntityRef = { kind: 'org', id: slug };
  const orgProjects = projects.filter((p) => p.operator === slug || p.developer === slug);
  const orgDeals = deals.filter((d) => d.target === slug || d.acquirers.includes(slug) || d.advisers?.includes(slug));
  const orgListings = [
    ...listingsLinkedTo(ref),
    ...orgProjects.flatMap((p) => (p.partnerSought ? [getListing(p.partnerSought)!] : [])),
  ].filter((v, i, arr) => v && arr.findIndex((x) => x.ref === v.ref) === i);
  return {
    institutions: institutions.filter((i) => i.operator === slug),
    projects: orgProjects,
    deals: orgDeals.sort((a, b) => b.date.localeCompare(a.date)),
    relationships: relationshipsFor(ref),
    changes: changesFor(ref),
    articles: articlesMentioning(ref),
    listings: orgListings,
  };
}

export function countryGraph(iso: CountryCode) {
  return {
    orgs: organisations.filter((o) => o.country === iso),
    institutions: institutions.filter((i) => i.country === iso),
    projects: projects.filter((p) => p.country === iso),
    deals: deals.filter((d) => d.country === iso).sort((a, b) => b.date.localeCompare(a.date)),
    listings: listings.filter((l) => l.country === iso),
    requirements: requirements.filter((r) => r.countries.includes(iso)),
    tenders: tenders.filter((t) => t.country === iso),
    articles: articlesMentioning({ kind: 'country', id: iso }),
  };
}

export function searchAll(q: string) {
  const t = q.trim().toLowerCase();
  if (t.length < 2) return [] as { ref: EntityRef; label: string; sub: string }[];
  const hit = (s: string) => s.toLowerCase().includes(t);
  const out: { ref: EntityRef; label: string; sub: string }[] = [];
  organisations.filter((o) => hit(o.name) || hit(o.city)).forEach((o) => out.push({ ref: { kind: 'org', id: o.slug }, label: o.name, sub: `${o.types.join(', ')} · ${countryShort(o.country)}` }));
  institutions.filter((o) => hit(o.name)).forEach((o) => out.push({ ref: { kind: 'institution', id: o.slug }, label: o.name, sub: `Institution · ${o.city}` }));
  projects.filter((o) => hit(o.name) || hit(o.city)).forEach((o) => out.push({ ref: { kind: 'project', id: o.slug }, label: o.name, sub: `Project · ${o.status}` }));
  deals.filter((o) => hit(o.title)).forEach((o) => out.push({ ref: { kind: 'deal', id: o.slug }, label: o.title, sub: `Transaction · ${o.type}` }));
  listings.filter((o) => hit(o.title) || hit(o.ref)).forEach((o) => out.push({ ref: { kind: 'listing', id: o.ref }, label: o.title, sub: `Opportunity · ${categoryLabels[o.category]}` }));
  tenders.filter((o) => hit(o.title)).forEach((o) => out.push({ ref: { kind: 'tender', id: o.slug }, label: o.title, sub: `Tender · ${o.status}` }));
  articles.filter((o) => hit(o.headline)).forEach((o) => out.push({ ref: { kind: 'article', id: o.slug }, label: o.headline, sub: `Article · ${o.date}` }));
  countries.filter((o) => hit(o.name)).forEach((o) => out.push({ ref: { kind: 'country', id: o.iso }, label: o.name, sub: `Country · ${o.coverage === 'primary' ? 'Full coverage' : 'Selected coverage'}` }));
  return out.slice(0, 12);
}
