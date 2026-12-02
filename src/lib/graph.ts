// Linked-intelligence helpers. Every page reads the same structured records and
// derives its related items here, so one record shows up everywhere it is relevant.
import {
  articles, categoryLabels, changeEvents, countries, deals, findArticle, findCountry, findDeal, findInstitution, findListing, findOrg, findProject, findRequirement, findTender,
  institutions, listings, organisations, projects, relationships, requirements, sameEntity, tenders,
} from './repo';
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

// Lookups accept a permanent ID, the current slug or a historical slug (FR-DATA-10).
export const getOrg = findOrg;
export const getInstitution = findInstitution;
export const getProject = findProject;
export const getDeal = findDeal;
export const getListing = findListing;
export const getRequirement = findRequirement;
export const getTender = findTender;
export const getArticle = findArticle;
export const getCountry = findCountry;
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
    // URLs always use the current slug, whatever key the reference holds.
    case 'org': return `/org/${findOrg(r.id)?.slug ?? r.id}`;
    case 'institution': return `/institution/${findInstitution(r.id)?.slug ?? r.id}`;
    case 'project': return `/projects/${findProject(r.id)?.slug ?? r.id}`;
    case 'deal': return `/deals/${findDeal(r.id)?.slug ?? r.id}`;
    case 'listing': return `/opportunities/${findListing(r.id)?.ref ?? r.id}`;
    case 'requirement': return `/opportunities/requirements/${findRequirement(r.id)?.ref ?? r.id}`;
    case 'tender': return `/opportunities/tenders/${findTender(r.id)?.slug ?? r.id}`;
    case 'country': return `/country/${r.id.toLowerCase()}`;
    case 'article': return articleHref(findArticle(r.id)?.slug ?? r.id);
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

const same = sameEntity;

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

export interface SearchHit { ref: EntityRef; label: string; sub: string; group: string }

/** Global search across every entity type, grouped for the results page (incl. requirements). */
export function searchGrouped(q: string): { group: string; hits: SearchHit[] }[] {
  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length || q.trim().length < 2) return [];
  const hit = (...parts: (string | undefined)[]) => { const hay = parts.filter(Boolean).join(' ').toLowerCase(); return terms.every((t) => hay.includes(t)); };
  const groups: { group: string; hits: SearchHit[] }[] = [
    { group: 'Organisations', hits: organisations.filter((o) => hit(o.name, o.city, o.description, o.types.join(' '), o.segments.join(' '), o.id)).map((o) => ({ ref: { kind: 'org', id: o.slug }, label: o.name, sub: `${o.types.join(', ')} · ${countryShort(o.country)}`, group: 'Organisations' })) },
    { group: 'Institutions', hits: institutions.filter((o) => hit(o.name, o.city, o.curricula.join(' '), o.segment, o.id)).map((o) => ({ ref: { kind: 'institution', id: o.slug }, label: o.name, sub: `${o.segment} · ${o.city}`, group: 'Institutions' })) },
    { group: 'Projects', hits: projects.filter((o) => hit(o.name, o.city, o.description, o.segment, o.status, o.id)).map((o) => ({ ref: { kind: 'project', id: o.slug }, label: o.name, sub: `${o.status} · opens ${o.openingYear}`, group: 'Projects' })) },
    { group: 'Transactions', hits: deals.filter((o) => hit(o.title, o.summary, o.type, o.segment, o.id)).map((o) => ({ ref: { kind: 'deal', id: o.slug }, label: o.title, sub: `${o.type} · ${o.date}`, group: 'Transactions' })) },
    { group: 'Investment opportunities', hits: listings.filter((o) => hit(o.title, o.ref, o.summary, o.location, categoryLabels[o.category], o.segment, o.id)).map((o) => ({ ref: { kind: 'listing', id: o.ref }, label: o.title, sub: `${categoryLabels[o.category]} · ${o.ref}`, group: 'Investment opportunities' })) },
    { group: 'Investor and operator requirements', hits: requirements.filter((o) => hit(o.title, o.ref, o.id, o.summary, o.requirementType, o.segments.join(' '), o.dealTypes.join(' '))).map((o) => ({ ref: { kind: 'requirement', id: o.ref }, label: o.title, sub: `${o.requirementType} requirement · ${o.ticketBand}`, group: 'Investor and operator requirements' })) },
    { group: 'Tenders', hits: tenders.filter((o) => hit(o.title, o.summary, o.issuer, o.category, o.id)).map((o) => ({ ref: { kind: 'tender', id: o.slug }, label: o.title, sub: `${o.status} · deadline ${o.deadline}`, group: 'Tenders' })) },
    { group: 'News, analysis and interviews', hits: articles.filter((o) => hit(o.headline, o.standfirst, o.topic, o.interviewee?.name, o.id)).map((o) => ({ ref: { kind: 'article', id: o.slug }, label: o.headline, sub: `${o.type === 'intelligence' ? 'Analysis' : o.type === 'interview' ? 'Interview' : 'News'} · ${o.date}`, group: 'News, analysis and interviews' })) },
    { group: 'Countries', hits: countries.filter((o) => hit(o.name, o.iso)).map((o) => ({ ref: { kind: 'country', id: o.iso }, label: o.name, sub: o.coverage === 'primary' ? 'Full coverage' : 'Selected coverage', group: 'Countries' })) },
  ];
  return groups.filter((g) => g.hits.length);
}

/** Flat top results for the header search dropdown. */
export function searchAll(q: string) {
  return searchGrouped(q).flatMap((g) => g.hits.slice(0, 3)).slice(0, 10);
}
