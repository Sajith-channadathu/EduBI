// Repository / data access layer. Pages and components read records only through this module,
// never from the seed files directly. Today it serves in-memory mock data that the admin
// workflow can change; in the next phase the same functions will call the real database API.
import { articles as seedArticles } from '@/data/articles';
import { countries as seedCountries, sources as seedSources } from '@/data/countries';
import { fieldHistory as seedFieldHistory } from '@/data/fieldHistory';
import { categoryLabels, listings as seedListings, originInfo, requirements as seedRequirements, tenders as seedTenders } from '@/data/marketplace';
import { changeEvents as seedChanges, institutions as seedInstitutions, organisations as seedOrgs, relationships as seedRelationships } from '@/data/organisations';
import { deals as seedDeals, projects as seedProjects } from '@/data/projects-deals';
import { sectors as seedSectors } from '@/data/taxonomy';
import exportedState from '@/data/live/exported-state.json';
import type { CountryCode, EntityKind, EntityRef, FieldVersion, KeyFact, Organisation } from '@/data/types';

export { categoryLabels, originInfo };

/** The mutable in-memory database. Collections are mutated in place so every reader sees changes. */
export const db = {
  organisations: seedOrgs,
  institutions: seedInstitutions,
  projects: seedProjects,
  deals: seedDeals,
  listings: seedListings,
  requirements: seedRequirements,
  tenders: seedTenders,
  articles: seedArticles,
  relationships: seedRelationships,
  changeEvents: seedChanges,
  fieldHistory: seedFieldHistory,
  countries: seedCountries,
  sources: seedSources,
  sectors: seedSectors,
};
export type Db = typeof db;

/** Collections that a snapshot may replace (the local app's database, or an export baked into the static site).
 *  Enquiries and subscribers are never part of a snapshot: they are private and stay in the local database. */
export const SNAPSHOT_COLLECTIONS = ['organisations', 'institutions', 'projects', 'deals', 'listings', 'requirements', 'tenders', 'articles', 'relationships', 'changeEvents', 'fieldHistory', 'sources'] as const;
export type SnapshotKey = (typeof SNAPSHOT_COLLECTIONS)[number];
export type Snapshot = Partial<Record<SnapshotKey, unknown[]>>;

/** Replace collections in place, so every module holding a reference sees the new records. */
export function applySnapshot(s: Snapshot, d: Db = db) {
  for (const k of SNAPSHOT_COLLECTIONS) {
    const rows = s[k];
    if (Array.isArray(rows) && rows.length) (d[k] as unknown[]).splice(0, (d[k] as unknown[]).length, ...rows);
  }
}
export const snapshotOf = (d: Db = db): Snapshot => Object.fromEntries(SNAPSHOT_COLLECTIONS.map((k) => [k, d[k]])) as Snapshot;

// A static build carries the content exported from the local database (empty in a plain build).
applySnapshot(((exportedState as { collections?: Snapshot }).collections) ?? {});

// Named collection exports (same array instances as db.*).
export const organisations = db.organisations;
export const institutions = db.institutions;
export const projects = db.projects;
export const deals = db.deals;
export const listings = db.listings;
export const requirements = db.requirements;
export const tenders = db.tenders;
export const articles = db.articles;
export const relationships = db.relationships;
export const changeEvents = db.changeEvents;
export const fieldHistory = db.fieldHistory;
export const countries = db.countries;
export const sources = db.sources;
export const sectors = db.sectors;

// ---------- Change notification ----------
let version = 0;
const listeners = new Set<() => void>();
export function subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }
export function getVersion() { return version; }
/** Apply a change to the database and notify every subscribed view. */
export function commit(change: (d: Db) => void) {
  change(db);
  version += 1;
  listeners.forEach((l) => l());
}

// ---------- Identity ----------
type Keyed = { id: string; slug?: string; ref?: string; slugHistory?: string[] };
function findBy<T extends Keyed>(list: T[], key: string): T | undefined {
  return list.find((x) => x.id === key || x.slug === key || x.ref === key) ?? list.find((x) => x.slugHistory?.includes(key));
}
export const findOrg = (k: string) => findBy(db.organisations, k);
export const findInstitution = (k: string) => findBy(db.institutions, k);
export const findProject = (k: string) => findBy(db.projects, k);
export const findDeal = (k: string) => findBy(db.deals, k);
export const findListing = (k: string) => findBy(db.listings, k);
export const findRequirement = (k: string) => findBy(db.requirements, k);
export const findTender = (k: string) => findBy(db.tenders, k);
export const findArticle = (k: string) => findBy(db.articles, k);
export const findCountry = (iso: string) => db.countries.find((c) => c.iso === iso.toUpperCase());

/** Permanent internal ID for any reference (refs in seed data are authored by slug for readability). */
export function idOf(r: EntityRef): string {
  switch (r.kind) {
    case 'org': return findOrg(r.id)?.id ?? r.id;
    case 'institution': return findInstitution(r.id)?.id ?? r.id;
    case 'project': return findProject(r.id)?.id ?? r.id;
    case 'deal': return findDeal(r.id)?.id ?? r.id;
    case 'listing': return findListing(r.id)?.id ?? r.id;
    case 'requirement': return findRequirement(r.id)?.id ?? r.id;
    case 'tender': return findTender(r.id)?.id ?? r.id;
    case 'article': return findArticle(r.id)?.id ?? r.id;
    case 'country': return r.id;
  }
}
export const sameEntity = (a: EntityRef, b: EntityRef) => a.kind === b.kind && idOf(a) === idOf(b);

const PREFIX: Partial<Record<EntityKind, [string, () => { id: string }[]]>> = {
  org: ['ORG', () => db.organisations], institution: ['INS', () => db.institutions], project: ['PRJ', () => db.projects],
  deal: ['DEA', () => db.deals], listing: ['LST', () => db.listings], requirement: ['REQ', () => db.requirements],
  tender: ['TND', () => db.tenders], article: ['ART', () => db.articles],
};
/** Next permanent ID for a new record, e.g. PRJ-000016. IDs are never reused. */
export function nextId(kind: EntityKind | 'change'): string {
  if (kind === 'change') return `CHG-${String(maxSeq(db.changeEvents.map((c) => c.id)) + 1).padStart(6, '0')}`;
  const [p, list] = PREFIX[kind]!;
  return `${p}-${String(maxSeq(list().map((x) => x.id)) + 1).padStart(6, '0')}`;
}
function maxSeq(ids: string[]) { return Math.max(0, ...ids.map((i) => Number(i.split('-').pop()) || 0)); }

// ---------- Field history and provenance ----------
export function fieldVersions(entityId: string, field?: string): FieldVersion[] {
  return db.fieldHistory.filter((v) => v.entityId === entityId && (!field || v.field === field)).sort((a, b) => b.validFrom.localeCompare(a.validFrom));
}
export function currentVersion(entityId: string, field: string): FieldVersion | undefined {
  return fieldVersions(entityId, field).find((v) => !v.validTo);
}
/** Value of a tracked field on a given date (AC-DATA-01.1). */
export function valueOn(entityId: string, field: string, date: string): string | undefined {
  return fieldVersions(entityId, field).find((v) => v.validFrom <= date && (!v.validTo || v.validTo > date))?.value;
}

const DEFAULT_SOURCE: Partial<Record<CountryCode, string>> = { AE: 'src-ae-reg', SA: 'src-sa-reg' };
/** Key facts with field-level provenance: source, effective date, verification date, verifier, confidence. */
export function keyFactsWithProvenance(o: Organisation): Required<KeyFact>[] {
  return o.keyFacts.map((f) => {
    const v = currentVersion(o.id, f.field);
    return {
      ...f,
      value: v?.value ?? f.value,
      confidence: v?.confidence ?? f.confidence,
      sourceId: v?.sourceId ?? f.sourceId ?? DEFAULT_SOURCE[o.country] ?? 'src-gulf-biz',
      effectiveDate: v?.validFrom ?? f.effectiveDate ?? o.lastVerified,
      verifiedAt: v?.verifiedAt ?? f.verifiedAt ?? o.lastVerified,
      verifiedBy: v?.verifiedBy ?? f.verifiedBy ?? 'EduBI research (demo)',
    };
  });
}

/** Write a new version of a tracked field, closing the current one. Never overwrites history (FR-DATA-01). */
export function writeField(d: Db, v: Omit<FieldVersion, 'validTo'>) {
  d.fieldHistory.filter((x) => x.entityId === v.entityId && x.field === v.field && !x.validTo).forEach((x) => { x.validTo = v.validFrom; });
  d.fieldHistory.push(v);
}

export const sourceName = (id: string) => db.sources.find((s) => s.id === id)?.name ?? id;
