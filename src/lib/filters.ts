// Pure filter functions shared by the pages and the automated tests, plus the hook that keeps the
// global market filter (UAE, Saudi Arabia, GCC, Africa) and each page's country filter in sync.
import { useEffect, useState } from 'react';
import type { Article, CountryCode, Deal, Listing, Project, Region, Requirement, Segment, Tender } from '@/data/types';
import { dealSizeBands } from '@/data/taxonomy';
import { countries } from './repo';
import { inRegion } from './graph';
import { useStore } from './store';

export interface CommonCriteria { region: Region; country?: string; segment?: string }

const base = <T extends { country: CountryCode; segment: Segment }>(x: T, c: CommonCriteria) =>
  inRegion(x.country, c.region) && (!c.country || x.country === c.country) && (!c.segment || x.segment === c.segment);

export function filterProjects(list: Project[], c: CommonCriteria & { type?: string; status?: string; year?: string }) {
  return list.filter((p) => base(p, c) && (!c.type || p.type === c.type) && (!c.status || p.status === c.status) && (!c.year || String(p.openingYear) === c.year));
}

export function filterDeals(list: Deal[], c: CommonCriteria & { type?: string; party?: string; partyName?: (slug: string) => string }) {
  const q = (c.party ?? '').toLowerCase();
  return list.filter((d) => base(d, c) && (!c.type || d.type === c.type)
    && (!q || [d.target, ...d.acquirers].some((s) => (c.partyName ? c.partyName(s) : s).toLowerCase().includes(q))));
}

export function filterListings(list: Listing[], c: CommonCriteria & { category?: string; origin?: string; status?: string; size?: string; minCapacity?: number }) {
  const band = dealSizeBands.find((b) => b.id === c.size);
  return list
    .filter((l) => base(l, c) && (!c.category || l.category === c.category) && (!c.origin || l.origin === c.origin) && (!c.status || l.status === c.status))
    .filter((l) => !band || (l.metrics.dealSizeUsdMax !== undefined && l.metrics.dealSizeUsdMax >= band.min && (l.metrics.dealSizeUsdMin ?? 0) < band.max))
    .filter((l) => !c.minCapacity || (l.metrics.capacity ?? 0) >= c.minCapacity)
    // FR-MKT-17: the same ordering rule for every origin (newest first).
    .sort((a, b) => b.posted.localeCompare(a.posted));
}

export function filterRequirements(list: Requirement[], c: { region: Region; country?: string; type?: string; segment?: string }) {
  return list.filter((r) => inRegion(r.countries, c.region) && (!c.country || r.countries.includes(c.country as CountryCode))
    && (!c.type || r.requirementType === c.type) && (!c.segment || r.segments.includes(c.segment as Segment)));
}

export function filterTenders(list: Tender[], c: { region: Region; country?: string; status?: string; category?: string }) {
  return list.filter((t) => inRegion(t.country, c.region) && (!c.country || t.country === c.country) && (!c.status || t.status === c.status) && (!c.category || t.category === c.category));
}

export function filterArticles(list: Article[], c: { region: Region; country?: string; segment?: string; topic?: string; type?: string; q?: string }) {
  const q = (c.q ?? '').toLowerCase();
  return list
    .filter((a) => inRegion(a.countries, c.region) && (!c.country || a.countries.includes(c.country as CountryCode)) && (!c.segment || a.segment === c.segment)
      && (!c.topic || a.topic === c.topic) && (!c.type || a.type === c.type) && (!q || (a.headline + ' ' + a.standfirst).toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export const topicSlug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Countries a page may offer given the global market filter. */
export function countriesForRegion(region: Region) {
  return countries.filter((c) => inRegion(c.iso, region));
}

/**
 * Keeps a page's country filter consistent with the global market filter:
 * options are limited to the selected market, a UAE or Saudi Arabia market fixes the country,
 * and a country outside a newly selected market is cleared.
 */
export function useCountryFilter(initial = '') {
  const { region } = useStore();
  const [country, setCountry] = useState(initial.toUpperCase());
  useEffect(() => {
    if (country && !inRegion(country as CountryCode, region)) setCountry('');
  }, [region, country]);
  return { ...syncCountry(region, country), setCountry, options: countriesForRegion(region), region };
}

/** Pure rule behind useCountryFilter: a single-country market locks the country filter, and a
 *  country outside the selected market is dropped. */
export function syncCountry(region: Region, country: string): { country: string; locked: boolean } {
  const locked = region === 'AE' || region === 'SA';
  if (locked) return { country: region, locked };
  return { country: country && inRegion(country as CountryCode, region) ? country : '', locked };
}
