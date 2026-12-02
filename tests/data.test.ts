// Data integrity: permanent IDs, provenance, money dates and linked references (ENT-*, FR-DATA-*).
import { describe, expect, it } from 'vitest';
import { db, findArticle, findOrg, idOf, nextId } from '@/lib/repo';
import { entityLabel } from '@/lib/graph';
import type { EntityRef, Money } from '@/data/types';

const collections = {
  ORG: db.organisations, INS: db.institutions, PRJ: db.projects, DEA: db.deals,
  LST: db.listings, REQ: db.requirements, TND: db.tenders, ART: db.articles,
} as const;

function resolves(r: EntityRef) {
  if (r.kind === 'country') return db.countries.some((c) => c.iso === r.id);
  return idOf(r) !== r.id || Object.values(collections).some((list) => (list as { id: string }[]).some((x) => x.id === r.id));
}

describe('permanent internal IDs', () => {
  it.each(Object.entries(collections))('%s records have unique, well-formed IDs', (prefix, list) => {
    const ids = (list as { id: string }[]).map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => expect(id).toMatch(new RegExp(`^${prefix}-\\d{6}$`)));
  });

  it('IDs are separate from slugs and old slugs still resolve', () => {
    const nakhla = findOrg('ORG-000001')!;
    expect(nakhla.slug).not.toBe(nakhla.id);
    expect(findOrg('nakhla-schools')?.id).toBe('ORG-000001'); // historical slug
    expect(findOrg(nakhla.slug)?.id).toBe('ORG-000001');
  });

  it('nextId never reuses an ID', () => {
    const n = nextId('project');
    expect(db.projects.some((p) => p.id === n)).toBe(false);
    expect(Number(n.slice(4))).toBe(Math.max(...db.projects.map((p) => Number(p.id.slice(4)))) + 1);
  });
});

describe('provenance and money', () => {
  it('every money value carries an exchange-rate date', () => {
    const money: Money[] = [...db.deals.map((d) => d.value), ...db.projects.map((p) => p.investment)].filter(Boolean) as Money[];
    expect(money.length).toBeGreaterThan(5);
    money.forEach((m) => expect(m.fxDate).toMatch(/^\d{4}-\d{2}-\d{2}$/));
  });

  it('field versions never overlap and at most one is current per field', () => {
    const byField = new Map<string, typeof db.fieldHistory>();
    db.fieldHistory.forEach((v) => byField.set(`${v.entityId}:${v.field}`, [...(byField.get(`${v.entityId}:${v.field}`) ?? []), v]));
    byField.forEach((vs) => {
      expect(vs.filter((v) => !v.validTo).length).toBeLessThanOrEqual(1);
      vs.forEach((v) => { if (v.validTo) expect(v.validTo > v.validFrom).toBe(true); expect(v.sourceId).toBeTruthy(); });
    });
  });

  it('ended relationships end after they start', () => {
    const ended = db.relationships.filter((r) => r.end);
    expect(ended.length).toBeGreaterThanOrEqual(3);
    ended.forEach((r) => expect(r.end! >= r.start).toBe(true));
  });
});

describe('linked references', () => {
  it('every relationship endpoint resolves to a record', () => {
    db.relationships.forEach((r) => { expect(resolves(r.from)).toBe(true); expect(resolves(r.to)).toBe(true); });
  });
  it('every article mention resolves and has a label', () => {
    db.articles.forEach((a) => a.mentions.forEach((m) => { expect(resolves(m), `${a.slug} → ${m.kind}:${m.id}`).toBe(true); expect(entityLabel(m)).toBeTruthy(); }));
  });
  it('project operators and developers exist in the directory', () => {
    db.projects.forEach((p) => [p.operator, p.developer].filter(Boolean).forEach((s) => expect(findOrg(s!), `${p.slug} → ${s}`).toBeTruthy()));
  });
  it('article lookup accepts ID or slug', () => {
    const a = db.articles[0];
    expect(findArticle(a.id)).toBe(a);
    expect(findArticle(a.slug)).toBe(a);
  });
  it('taxonomy includes SEN, education services and suppliers', () => {
    expect(db.sectors.map((s) => s.slug)).toEqual(expect.arrayContaining(['sen-specialist', 'education-services']));
    expect(db.organisations.some((o) => o.types.includes('Supplier'))).toBe(true);
    expect(db.organisations.some((o) => o.segments.includes('SEN and specialist'))).toBe(true);
  });
});
