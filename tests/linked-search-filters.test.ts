// Linked entities, global search, filters, market monitor and field history (FR-INT-*, FR-SRCH-*).
import { describe, expect, it } from 'vitest';
import { db, valueOn } from '@/lib/repo';
import { entityHref, inRegion, orgGraph, searchAll, searchGrouped } from '@/lib/graph';
import { filterArticles, filterListings, filterProjects, filterRequirements, syncCountry, topicSlug } from '@/lib/filters';
import { marketActivity } from '@/lib/monitor';
import { nextIssue } from '@/lib/newsletter';

describe('linked entities', () => {
  it('entity links use the current slug even when given an ID or old slug', () => {
    expect(entityHref({ kind: 'org', id: 'ORG-000001' })).toBe(`/org/${db.organisations[0].slug}`);
    expect(entityHref({ kind: 'org', id: 'nakhla-schools' })).toBe(`/org/${db.organisations[0].slug}`);
    expect(entityHref({ kind: 'country', id: 'SA' })).toBe('/country/sa');
  });
  it('an organisation graph connects institutions, projects, deals and news', () => {
    const g = orgGraph('sandline-schools') as unknown as Record<string, unknown[]>;
    const total = Object.values(g).filter(Array.isArray).reduce((s, a) => s + a.length, 0);
    expect(total).toBeGreaterThan(4);
  });
  it('field history answers "what was the value on a date"', () => {
    expect(valueOn('ORG-000002', 'campuses', '2024-01-01')).toBe('2 open, 1 under construction');
    expect(valueOn('ORG-000002', 'campuses', '2026-01-01')).toBe('3 open, 1 under construction');
    expect(valueOn('ORG-000002', 'campuses', '2020-01-01')).toBeUndefined();
  });
});

describe('global search', () => {
  it('groups results by entity type', () => {
    const groups = searchGrouped('riyadh').map((g) => g.group);
    expect(groups).toEqual(expect.arrayContaining(['Projects']));
    expect(new Set(groups).size).toBe(groups.length);
  });
  it('includes investor and operator requirements', () => {
    const anyReq = db.requirements[0];
    const word = anyReq.title.split(' ').find((w) => w.length > 5)!;
    expect(searchGrouped(word).some((g) => g.group === 'Investor and operator requirements')).toBe(true);
  });
  it('matches every term (AND) and ignores very short queries', () => {
    const one = searchGrouped('school').reduce((n, g) => n + g.hits.length, 0);
    const two = searchGrouped('school riyadh').reduce((n, g) => n + g.hits.length, 0);
    expect(two).toBeLessThanOrEqual(one);
    expect(searchGrouped('a')).toEqual([]);
    expect(searchAll('school').length).toBeLessThanOrEqual(10);
  });
  it('finds records by permanent ID and by SEN sector', () => {
    expect(searchGrouped('PRJ-000015').some((g) => g.group === 'Projects')).toBe(true);
    expect(searchGrouped('SEN').length).toBeGreaterThan(0);
  });
});

describe('filters', () => {
  it('market filter: GCC excludes Africa and vice versa', () => {
    expect(inRegion('AE', 'GCC')).toBe(true);
    expect(inRegion('ZA' as never, 'GCC')).toBe(false);
    filterProjects(db.projects, { region: 'AFRICA' }).forEach((p) => expect(inRegion(p.country, 'AFRICA')).toBe(true));
  });
  it('regional and local country filters stay in sync', () => {
    expect(syncCountry('SA', '')).toEqual({ country: 'SA', locked: true });
    expect(syncCountry('SA', 'AE')).toEqual({ country: 'SA', locked: true });
    expect(syncCountry('GCC', 'AE')).toEqual({ country: 'AE', locked: false });
    expect(syncCountry('AFRICA', 'AE')).toEqual({ country: '', locked: false });
    expect(syncCountry('ALL', 'QA')).toEqual({ country: 'QA', locked: false });
  });
  it('opportunity deal-size band and capacity use structured fields', () => {
    const big = filterListings(db.listings, { region: 'ALL', size: 'gt100' });
    expect(big.length).toBeGreaterThan(0);
    big.forEach((l) => expect(l.metrics.dealSizeUsdMax!).toBeGreaterThanOrEqual(100));
    filterListings(db.listings, { region: 'ALL', minCapacity: 1500 }).forEach((l) => expect(l.metrics.capacity!).toBeGreaterThanOrEqual(1500));
  });
  it('listings sort newest first whatever their origin (FR-MKT-17)', () => {
    const l = filterListings(db.listings, { region: 'ALL' });
    for (let i = 1; i < l.length; i++) expect(l[i - 1].posted >= l[i].posted).toBe(true);
  });
  it('topic routes map to a topic', () => {
    const topics = [...new Set(db.articles.map((a) => a.topic))];
    const t = topics.find((x) => topicSlug(x) === 'ppp-and-tenders');
    expect(t).toBe('PPP and tenders');
    filterArticles(db.articles, { region: 'ALL', topic: t }).forEach((a) => expect(a.topic).toBe(t));
  });
  it('requirements filter by country and segment', () => {
    filterRequirements(db.requirements, { region: 'ALL', country: 'SA' }).forEach((r) => expect(r.countries).toContain('SA'));
  });
});

describe('market monitor', () => {
  it('counts are derived from the data and grow with the window', () => {
    const m7 = marketActivity({ days: 7, region: 'ALL' }), m30 = marketActivity({ days: 30, region: 'ALL' }), m90 = marketActivity({ days: 90, region: 'ALL' });
    expect(m7.items.length).toBeLessThanOrEqual(m30.items.length);
    expect(m30.items.length).toBeLessThanOrEqual(m90.items.length);
    expect(Object.values(m30.counts).reduce((a, b) => a + b, 0)).toBe(m30.items.length);
    expect(m30.buckets.reduce((s, b) => s + b.total, 0)).toBe(m30.items.length);
  });
  it('geography and sector filters apply', () => {
    marketActivity({ days: 90, region: 'ALL', country: 'SA' }).items.forEach((i) => expect(i.country).toBe('SA'));
    marketActivity({ days: 90, region: 'ALL', segment: 'K-12' }).items.forEach((i) => expect(i.segment).toBe('K-12'));
  });
  it('newsletter issue is assembled from shared records', () => {
    const issue = nextIssue();
    expect(issue.stories.length).toBeGreaterThan(0);
    expect(issue.openTenders.every((t) => t.status === 'Open' || t.status === 'Closing soon')).toBe(true);
  });
});
