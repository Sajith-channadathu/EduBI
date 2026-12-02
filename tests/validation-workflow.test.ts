// Form validation, enquiry references and the AI approval workflow (FR-ENQ-10/11, FR-SRC-07, ADM-05).
import { describe, expect, it } from 'vitest';
import { nextEnquiryRef, validateEnquiry, validateNewsletter } from '@/lib/validation';
import { applyBundle, discoverAnnouncement, isDecided, valueOf, type Bundle } from '@/lib/workflow';
import { currentVersion, db, findOrg, findProject, type Db } from '@/lib/repo';
import { marketActivity } from '@/lib/monitor';
import { nextIssue } from '@/lib/newsletter';
import { orgGraph } from '@/lib/graph';

const good = { name: 'Test Person', email: 'test@example.com', organisation: 'Org', role: 'Analyst', message: 'Interested in this listing.', consent: true };

describe('enquiry validation', () => {
  it('accepts a complete enquiry', () => expect(validateEnquiry(good)).toEqual({ ok: true, spam: false, errors: {} }));
  it('reports each missing or invalid field', () => {
    const r = validateEnquiry({ name: '', email: 'not-an-email', organisation: '', role: '', message: 'short', consent: false });
    expect(r.ok).toBe(false);
    expect(Object.keys(r.errors).sort()).toEqual(['consent', 'email', 'message', 'name', 'organisation', 'role']);
  });
  it('treats a filled honeypot as spam', () => expect(validateEnquiry({ ...good, honeypot: 'http://spam' }).spam).toBe(true));
  it('issues unique, increasing references', () => {
    const refs = ['EBI-ENQ-25871', 'EBI-ENQ-25866'];
    const a = nextEnquiryRef(refs); refs.push(a);
    const b = nextEnquiryRef(refs);
    expect(a).toBe('EBI-ENQ-25872');
    expect(b).toBe('EBI-ENQ-25873');
    expect(nextEnquiryRef([])).toBe('EBI-ENQ-25001');
  });
  it('newsletter needs a valid email and explicit consent', () => {
    expect(validateNewsletter({ email: 'x@example.com', consent: true, markets: [] }).ok).toBe(true);
    expect(validateNewsletter({ email: 'x@example.com', consent: false, markets: [] }).errors.consent).toBeTruthy();
    expect(validateNewsletter({ email: 'x', consent: true, markets: [] }).errors.email).toBeTruthy();
  });
});

const decideAll = (b: Bundle, d: 'approved' | 'rejected' = 'approved') => { b.items.forEach((i) => { b.decisions[i.id] = d; }); return b; };
const clone = (): Db => ({ ...db, projects: [...db.projects], articles: [...db.articles], relationships: [...db.relationships], changeEvents: [...db.changeEvents], fieldHistory: [...db.fieldHistory] });

describe('AI approval workflow', () => {
  it('the agent proposes an article, project, operator match, profile updates, event and relationship', () => {
    const b = discoverAnnouncement();
    expect(b.items.map((i) => i.kind).sort()).toEqual(['article', 'changeEvent', 'operatorMatch', 'orgField', 'project', 'relationship']);
    expect(b.source.excerpt).toContain('1,800-seat');
    expect(isDecided(b)).toBe(false);
  });

  it('cannot apply until every change has a decision', () => {
    expect(() => applyBundle(discoverAnnouncement(), 'tester', clone())).toThrow(/decision/);
  });

  it('rejecting the operator match skips the changes that depend on it', () => {
    const d = clone();
    const b = decideAll(discoverAnnouncement());
    const match = b.items.find((i) => i.kind === 'operatorMatch')!;
    b.decisions[match.id] = 'rejected';
    const before = findOrg('sandline-schools')!.keyFacts.map((f) => f.value).join('|');
    const r = applyBundle(b, 'tester', d);
    expect(r.skipped.map((s) => s.id).sort()).toEqual([match.id, ...b.items.filter((i) => i.dependsOn?.includes(match.id)).map((i) => i.id)].sort());
    const p = d.projects.find((x) => x.slug === r.projectSlug)!;
    expect(p.operator).toBeUndefined();
    expect(findOrg('sandline-schools')!.keyFacts.map((f) => f.value).join('|')).toBe(before);
    expect(db.projects.some((x) => x.slug === r.projectSlug)).toBe(false); // the shared db was not touched
  });

  it('rejecting everything changes nothing', () => {
    const d = clone();
    const n = d.projects.length + d.articles.length + d.relationships.length;
    const r = applyBundle(decideAll(discoverAnnouncement(), 'rejected'), 'tester', d);
    expect(r.applied).toEqual([]);
    expect(d.projects.length + d.articles.length + d.relationships.length).toBe(n);
  });

  it('approved and edited changes update projects, the profile, the country, news, the monitor and the newsletter', () => {
    const b = decideAll(discoverAnnouncement());
    const proj = b.items.find((i) => i.kind === 'project')!;
    b.edits[proj.id] = { capacity: '1850' };
    b.decisions[proj.id] = 'edited';
    expect(valueOf(b, proj.id, 'capacity')).toBe('1850');
    const before = marketActivity({ days: 7, region: 'ALL', country: 'SA' }).counts.Project;

    const r = applyBundle(b, 'tester');
    expect(r.skipped).toEqual([]);

    const p = findProject(r.projectSlug!)!;
    expect(p.id).toBe(r.projectId);
    expect(p.capacity).toBe(1850);
    expect(p.operator).toBe('sandline-schools');
    expect(p.history[0].sourceId).toBe(b.source.id);

    const org = findOrg('sandline-schools')!;
    expect(currentVersion(org.id, 'campuses')?.value).toBe('3 open, 1 under construction, 1 announced');
    expect(db.fieldHistory.filter((v) => v.entityId === org.id && v.field === 'campuses' && v.validTo).length).toBeGreaterThanOrEqual(2); // history kept
    expect(db.changeEvents.some((c) => c.entity.id === 'sandline-schools' && c.type === 'Market entry')).toBe(true);
    expect(db.relationships.some((x) => x.to.id === p.slug && x.type === 'operates')).toBe(true);
    expect(JSON.stringify(orgGraph('sandline-schools'))).toContain(p.slug);

    const art = db.articles.find((a) => a.slug === r.articleSlug)!;
    expect(art.newsletterReady).toBe(true);
    expect(art.mentions).toEqual(expect.arrayContaining([{ kind: 'project', id: p.slug }, { kind: 'country', id: 'SA' }]));
    expect(nextIssue().stories[0].slug).toBe(art.slug);
    expect(marketActivity({ days: 7, region: 'ALL', country: 'SA' }).counts.Project).toBe(before + 1);
    expect(b.status).toBe('Applied');
    expect(() => applyBundle(b, 'tester')).toThrow(/already/);
  });
});
