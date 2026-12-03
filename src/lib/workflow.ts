// AI discovery-to-publication workflow (PRD FR-SRC-11, FR-SRC-07, ADM-05, ADM-14, FR-DATA-01/02).
// A simulated news agent turns one source announcement into a bundle of proposed changes.
// An admin approves, edits or rejects each change; applying the bundle writes the approved
// changes to the shared repository, so the news page, project tracker, organisation profile,
// country page, market monitor and newsletter all update. Pure logic, used by the UI and tests.
import type { Article, Project, Relationship } from '@/data/types';
import { TODAY } from './format';
import { commit, db, findOrg, nextId, writeField, type Db } from './repo';

export type ItemKind = 'article' | 'project' | 'operatorMatch' | 'orgField' | 'changeEvent' | 'relationship';
export type Decision = 'pending' | 'approved' | 'edited' | 'rejected';

export interface ProposedField { key: string; label: string; value: string; current?: string; span?: string; editable?: boolean }
export interface ProposedItem {
  id: string;
  kind: ItemKind;
  title: string;
  why: string;
  confidence: number;
  dependsOn?: string[]; // item ids that must be approved for this item to apply
  fields: ProposedField[];
}
export interface Bundle {
  id: string;
  agent: string;
  promptVersion: string;
  discoveredAt: string;
  source: { id: string; name: string; url: string; date: string; excerpt: string };
  items: ProposedItem[];
  decisions: Record<string, Decision>;
  edits: Record<string, Record<string, string>>; // itemId -> fieldKey -> edited value
  status: 'Awaiting review' | 'Applied';
  result?: ApplyResult;
}
export interface ApplyResult {
  applied: string[];
  skipped: { id: string; reason: string }[];
  articleSlug?: string;
  projectSlug?: string;
  projectId?: string;
  orgSlug?: string;
  country?: string;
  audit: string[];
}

const ORG = 'sandline-schools';

/** Step 1–5: the news agent discovers an announcement, drafts an article, proposes a project,
 *  matches the existing operator and proposes profile updates. */
export function discoverAnnouncement(seq = 1): Bundle {
  const org = findOrg(ORG)!;
  const campuses = org.keyFacts.find((f) => f.field === 'campuses')?.value;
  const id = `WF-${String(seq).padStart(4, '0')}`;
  return {
    id,
    agent: 'News discovery agent',
    promptVersion: 'news-v1.4',
    discoveredAt: `${TODAY} 08:14`,
    source: {
      id: 'src-sandline-ir',
      name: 'Sandline Schools investor news',
      url: 'https://example.invalid/sandline/news/riyadh-east',
      date: TODAY,
      excerpt:
        'DUBAI, 2 December 2026 (demonstration text). Sandline Schools today announced plans for its first school in Saudi Arabia, ' +
        'an 1,800-seat British-curriculum K-12 campus in east Riyadh. The school is expected to open in September 2028 under a ' +
        'long-term lease. "Saudi Arabia is our next growth market," said the group chief executive. Sandline currently operates ' +
        'three schools in Dubai and has one under construction in Abu Dhabi.',
    },
    items: [
      {
        id: `${id}-A`, kind: 'article', title: 'Draft news article', confidence: 0.86,
        why: 'Company announcement from an allowed source. Summarised in original words; no full text copied.',
        fields: [
          { key: 'headline', label: 'Headline', value: 'Sandline Schools plans first Saudi school, an 1,800-seat campus in east Riyadh', editable: true },
          { key: 'standfirst', label: 'Standfirst', value: 'The Dubai operator targets a September 2028 opening for its first school outside the UAE.', editable: true },
          { key: 'topic', label: 'Topic', value: 'New schools' },
          { key: 'countries', label: 'Countries', value: 'SA, AE' },
        ],
      },
      {
        id: `${id}-M`, kind: 'operatorMatch', title: 'Operator matched to an existing directory record', confidence: 0.97,
        why: 'Exact name match, same headquarters city and the source is the company’s own investor news page.',
        fields: [
          { key: 'name', label: 'Name in source', value: 'Sandline Schools', span: 'Sandline Schools today announced' },
          { key: 'match', label: 'Matched record', value: `${org.name} (${org.id})` },
        ],
      },
      {
        id: `${id}-P`, kind: 'project', title: 'New project record', confidence: 0.84, dependsOn: [],
        why: 'Announcement names a city, capacity, curriculum and target opening year.',
        fields: [
          { key: 'name', label: 'Project name', value: 'Sandline British School, Riyadh East', editable: true },
          { key: 'city', label: 'City', value: 'Riyadh', span: 'in east Riyadh' },
          { key: 'capacity', label: 'Capacity (seats)', value: '1800', span: 'an 1,800-seat', editable: true },
          { key: 'openingYear', label: 'Opening year', value: '2028', span: 'open in September 2028', editable: true },
          { key: 'curricula', label: 'Curriculum', value: 'British', span: 'British-curriculum' },
          { key: 'status', label: 'Status', value: 'Announced' },
        ],
      },
      {
        id: `${id}-R`, kind: 'relationship', title: 'Link operator to the new project', confidence: 0.9, dependsOn: [`${id}-M`, `${id}-P`],
        why: 'The operator is named as the school’s operator in the announcement.',
        fields: [{ key: 'type', label: 'Relationship', value: 'operates' }, { key: 'start', label: 'Start date', value: TODAY }],
      },
      {
        id: `${id}-F`, kind: 'orgField', title: 'Update organisation profile: campuses and markets', confidence: 0.8, dependsOn: [`${id}-M`],
        why: 'The announcement adds a planned campus and a new country.',
        fields: [
          { key: 'campuses', label: 'Campuses', current: campuses, value: '3 open, 1 under construction, 1 announced', editable: true },
          { key: 'markets', label: 'Markets', current: 'UAE', value: 'UAE; Saudi Arabia (entering 2028)', editable: true },
        ],
      },
      {
        id: `${id}-E`, kind: 'changeEvent', title: 'Business activity: market entry', confidence: 0.88, dependsOn: [`${id}-M`],
        why: 'First school outside the UAE is a market entry event for the timeline.',
        fields: [
          { key: 'type', label: 'Event type', value: 'Market entry' },
          { key: 'text', label: 'Description', value: 'Announced first Saudi school, an 1,800-seat British-curriculum campus in east Riyadh (opening 2028).', editable: true },
        ],
      },
    ],
    decisions: {},
    edits: {},
    status: 'Awaiting review',
  };
}

export const valueOf = (b: Bundle, itemId: string, key: string) =>
  b.edits[itemId]?.[key] ?? b.items.find((i) => i.id === itemId)?.fields.find((f) => f.key === key)?.value ?? '';

export const isDecided = (b: Bundle) => b.items.every((i) => b.decisions[i.id] && b.decisions[i.id] !== 'pending');
const ok = (b: Bundle, id: string) => b.decisions[id] === 'approved' || b.decisions[id] === 'edited';

/** Steps 7–9: apply every approved change to the database. Rejected items and items whose
 *  dependencies were rejected are skipped with a reason. Returns what changed. */
export function applyBundle(b: Bundle, actor: string, d: Db = db): ApplyResult {
  if (!isDecided(b)) throw new Error('Every proposed change needs a decision before the bundle can be applied.');
  if (b.status === 'Applied') throw new Error('Bundle already applied.');
  const res: ApplyResult = { applied: [], skipped: [], audit: [] };
  const item = (k: ItemKind) => b.items.find((i) => i.kind === k)!;
  const v = (k: ItemKind, key: string) => valueOf(b, item(k).id, key);
  const src = b.source.id;
  const org = findOrg(ORG)!;
  const matched = ok(b, item('operatorMatch').id);

  const run = (d2: Db) => {
    for (const it of b.items) {
      if (!ok(b, it.id)) { res.skipped.push({ id: it.id, reason: 'Rejected by reviewer' }); continue; }
      const missing = (it.dependsOn ?? []).filter((dep) => !ok(b, dep));
      if (missing.length) { res.skipped.push({ id: it.id, reason: `Depends on ${missing.join(', ')}, which was rejected` }); continue; }
      switch (it.kind) {
        case 'operatorMatch':
          res.orgSlug = org.slug;
          res.audit.push(`Confirmed operator match ${org.name} (${org.id}) for ${b.id}`);
          break;
        case 'project': {
          const p: Project = {
            id: nextIdIn(d2, 'project'), slug: slugify(v('project', 'name')), name: v('project', 'name'), type: 'New school',
            operator: matched ? org.slug : undefined, country: 'SA', city: v('project', 'city'), segment: 'K-12',
            curricula: [v('project', 'curricula')], capacity: Number(v('project', 'capacity')) || 0,
            openingYear: Number(v('project', 'openingYear')) || 2028, status: 'Announced',
            history: [{ status: 'Announced', date: TODAY, sourceId: src }], confidence: 'B',
            description: `${matched ? org.name : 'An operator'} plans a ${v('project', 'capacity')}-seat ${v('project', 'curricula')}-curriculum K-12 school in ${v('project', 'city')}, targeting ${v('project', 'openingYear')}. Added from ${b.id} after editorial review.`,
          };
          d2.projects.push(p);
          res.projectSlug = p.slug; res.projectId = p.id; res.country = 'SA';
          res.audit.push(`Created project ${p.id} "${p.name}" from ${b.id}`);
          break;
        }
        case 'relationship': {
          const r: Relationship = { from: { kind: 'org', id: org.slug }, to: { kind: 'project', id: res.projectSlug! }, type: 'operates', start: TODAY, sourceId: src, confidence: 'B' };
          d2.relationships.push(r);
          res.audit.push(`Linked ${org.name} → ${res.projectId} (operates)`);
          break;
        }
        case 'orgField': {
          for (const f of it.fields) {
            const val = valueOf(b, it.id, f.key);
            writeField(d2, { entityId: org.id, field: f.key, value: val, validFrom: TODAY, sourceId: src, confidence: 'B', verifiedAt: TODAY, verifiedBy: actor, acceptedBy: actor });
            const fact = org.keyFacts.find((k) => k.field === f.key);
            if (fact) fact.value = val; else org.keyFacts.push({ field: f.key, label: f.label, value: val, confidence: 'B' });
          }
          res.audit.push(`Updated ${org.name}: ${it.fields.map((f) => f.label.toLowerCase()).join(', ')} (new field versions, source ${src})`);
          break;
        }
        case 'changeEvent':
          d2.changeEvents.push({ id: nextIdIn(d2, 'change'), entity: { kind: 'org', id: org.slug }, type: v('changeEvent', 'type'), date: TODAY, text: v('changeEvent', 'text'), sourceId: src });
          res.audit.push(`Added business activity event "${v('changeEvent', 'type')}" to ${org.name}`);
          break;
        case 'article':
          break; // written last so it can mention the records created above
      }
      res.applied.push(it.id);
    }
    const art = item('article');
    if (ok(b, art.id)) {
      const a: Article = {
        id: nextIdIn(d2, 'article'), slug: slugify(v('article', 'headline')), type: 'news', headline: v('article', 'headline'),
        standfirst: v('article', 'standfirst'),
        body: [
          `${matched ? org.name : 'A Dubai school operator'} has announced plans for its first school in Saudi Arabia, a ${Number(v('project', 'capacity') || 1800).toLocaleString('en-GB')}-seat British-curriculum K-12 campus in east Riyadh.`,
          'The school is expected to open in 2028 under a long-term lease. The operator currently runs three schools in Dubai and is building a fourth in Abu Dhabi.',
          'EduBI has added the project to its tracker and will follow planning and construction milestones. This article was drafted by an AI agent and approved by an editor.',
        ],
        author: 'EduBI newsroom (AI-assisted)', date: TODAY, countries: ['SA', 'AE'], segment: 'K-12', topic: v('article', 'topic'),
        mentions: [
          ...(matched ? [{ kind: 'org' as const, id: org.slug }] : []),
          ...(res.projectSlug ? [{ kind: 'project' as const, id: res.projectSlug }] : []),
          { kind: 'country', id: 'SA' },
        ],
        sourceIds: [src], aiAssisted: true, readMinutes: 2, newsletterReady: true,
      };
      d2.articles.push(a);
      res.articleSlug = a.slug;
      res.audit.push(`Published news article ${a.id} "${a.headline}" and queued it for the newsletter`);
    }
  };
  if (d === db) commit(run); else run(d);
  b.status = 'Applied';
  b.result = res;
  return res;
}

function nextIdIn(d: Db, kind: 'project' | 'article' | 'change') {
  if (d === db) return nextId(kind);
  const list = kind === 'project' ? d.projects : kind === 'article' ? d.articles : d.changeEvents;
  const p = kind === 'project' ? 'PRJ' : kind === 'article' ? 'ART' : 'CHG';
  return `${p}-${String(Math.max(0, ...list.map((x) => Number(x.id.split('-').pop()) || 0)) + 1).padStart(6, '0')}`;
}

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);

// ---------- Shared workflow state (survives navigation between admin and portal) ----------
let bundles: Bundle[] = [];
let wfVersion = 0;
const wfListeners = new Set<() => void>();
const bump = () => { wfVersion += 1; wfListeners.forEach((l) => l()); };
export const workflow = {
  subscribe(l: () => void) { wfListeners.add(l); return () => { wfListeners.delete(l); }; },
  version: () => wfVersion,
  list: () => bundles,
  /** Local app: restore saved bundles from the database. */
  load(saved: Bundle[]) { bundles = Array.isArray(saved) ? saved : []; bump(); },
  run(): Bundle {
    // One simulated announcement per session: running again returns the existing bundle
    // (the live agent de-duplicates by source URL in the same way).
    if (bundles.length) return bundles[0];
    const b = discoverAnnouncement(1);
    bundles = [b, ...bundles];
    bump();
    return b;
  },
  decide(bundleId: string, itemId: string, dec: Decision) {
    const b = bundles.find((x) => x.id === bundleId); if (!b || b.status === 'Applied') return;
    b.decisions = { ...b.decisions, [itemId]: dec }; bundles = [...bundles]; bump();
  },
  edit(bundleId: string, itemId: string, key: string, value: string) {
    const b = bundles.find((x) => x.id === bundleId); if (!b || b.status === 'Applied') return;
    b.edits = { ...b.edits, [itemId]: { ...(b.edits[itemId] ?? {}), [key]: value } }; bundles = [...bundles]; bump();
  },
  apply(bundleId: string, actor: string): ApplyResult {
    const b = bundles.find((x) => x.id === bundleId)!;
    const r = applyBundle(b, actor);
    bundles = [...bundles]; bump();
    return r;
  },
};
