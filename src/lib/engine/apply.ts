// Steps 11–12: turn one discovered article into a bundle of proposed changes to the
// intelligence database, then apply only what an editor approved (brief §12: "demonstrate how
// a discovered article can update multiple related intelligence records after editorial
// approval"). One candidate can produce: a curated external article, entity matches, new
// organisation records, a project or transaction record, relationships, timeline events,
// a profile field update and watchlist events. Hypotheses are recorded separately and can
// never become a marketplace listing.
import type { Article, CountryCode, Deal, Organisation, Project, Relationship, Segment, Source } from '@/data/types';
import { insightText } from './hypotheses';
import type { Candidate, CycleResult, EditorialScore, Hypothesis, Publisher } from './types';

export type EngineItemKind = 'article' | 'entityMatch' | 'newEntity' | 'project' | 'deal' | 'relationship' | 'orgField' | 'changeEvent' | 'watchlist' | 'hypothesis';
export type ItemDecision = 'pending' | 'approved' | 'edited' | 'rejected';

export interface EngineField { key: string; label: string; value: string; current?: string; editable?: boolean }
export interface EngineItem { id: string; kind: EngineItemKind; title: string; why: string; confidence: number; dependsOn?: string[]; fields: EngineField[]; ref?: string }
export interface EngineBundle {
  id: string;
  candidateId: string;
  cycleId: string;
  createdAt: string;
  source: { url: string; publisher: string; domain: string; headline: string; publishedAt?: string; permission: Publisher['permission']; paywalled: boolean; isNewPublisher: boolean };
  score?: number;
  band?: string;
  items: EngineItem[];
  decisions: Record<string, ItemDecision>;
  edits: Record<string, Record<string, string>>;
  status: 'Awaiting review' | 'Applied';
  result?: EngineApplyResult;
}
export interface EngineApplyResult { applied: string[]; skipped: { id: string; reason: string }[]; audit: string[]; created: { kind: string; id: string; label: string; href: string }[] }

/** The parts of the repository the apply step writes to (structurally the portal's db). */
export interface WritableDb {
  organisations: Organisation[];
  projects: Project[];
  deals: Deal[];
  articles: Article[];
  relationships: Relationship[];
  changeEvents: { id: string; entity: { kind: 'org' | 'project' | 'deal'; id: string } | { kind: string; id: string }; type: string; date: string; text: string; sourceId: string; layer?: 'live_pilot' }[];
  sources: Source[];
  fieldHistory: { entityId: string; field: string; value: string; validFrom: string; validTo?: string; sourceId: string; confidence: 'A' | 'B' | 'C'; verifiedAt: string; verifiedBy: string; acceptedBy: string }[];
}

export const SECTOR_SEGMENT: Record<string, Segment> = {
  'k-12': 'K-12', 'higher-education': 'Higher education', 'early-years': 'Early years', 'sen-specialist': 'SEN and specialist',
  edtech: 'EdTech', vocational: 'Vocational', 'education-services': 'Education services', 'education-real-estate': 'Education real estate',
};
const CC: CountryCode[] = ['AE', 'SA', 'QA', 'KW', 'BH', 'OM', 'EG', 'MA', 'NG', 'KE', 'ZA'];
const asCountry = (c?: string): CountryCode | undefined => (CC.includes(c as CountryCode) ? (c as CountryCode) : undefined);
const CITIES = ['Riyadh', 'Jeddah', 'Dammam', 'Khobar', 'Makkah', 'Madinah', 'NEOM', 'Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Ras Al Khaimah', 'Al Ain', 'Doha', 'Kuwait City', 'Manama', 'Muscat', 'Cairo', 'Lagos', 'Nairobi', 'Johannesburg', 'Cape Town', 'Casablanca', 'Accra'];
const cityIn = (t: string) => CITIES.find((x) => new RegExp(`\\b${x}\\b`, 'i').test(t));
const COUNTRY_NAME: Record<string, string> = { AE: 'UAE', SA: 'Saudi Arabia', QA: 'Qatar', KW: 'Kuwait', BH: 'Bahrain', OM: 'Oman', EG: 'Egypt', MA: 'Morocco', NG: 'Nigeria', KE: 'Kenya', ZA: 'South Africa' };
export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);

/** Build the review bundle for one candidate. */
export function proposeBundle(c: Candidate, cycle: Pick<CycleResult, 'id' | 'publishers' | 'hypotheses' | 'watchlists' | 'watchlistEvents'>, score: EditorialScore | undefined, lookup: { orgName: (id: string) => Organisation | undefined }, seq: number): EngineBundle {
  const pub = cycle.publishers.find((p) => p.id === c.publisherId);
  const id = `EB-${c.id.replace(/^CND-/, '')}`;
  const items: EngineItem[] = [];
  const add = (it: Omit<EngineItem, 'id'>, suffix: string) => { const x = { ...it, id: `${id}-${suffix}` }; items.push(x); return x.id; };
  const country = asCountry(c.countries[0]);
  const segment = SECTOR_SEGMENT[c.sectors[0]] ?? 'K-12';

  const art = add({
    kind: 'article', title: `Curated external item (${c.label})`, confidence: 0.9,
    why: `Linked, not reproduced. ${pub?.paywalled ? 'Paywalled publisher: link only, nothing behind the paywall was read. ' : ''}${c.permission === 'link_only' ? 'Publisher permission is link only, so no summary is shown. ' : `Summary written by ${c.summaryMethod === 'claude' ? 'Claude' : 'the rules engine'} from the headline and search snippet.`}`,
    fields: [
      { key: 'headline', label: 'Headline (original, attributed)', value: c.originalHeadline, editable: true },
      { key: 'summary', label: 'Our brief summary', value: c.summary || '(link only: no summary)', editable: c.permission !== 'link_only' },
      { key: 'why', label: 'Why it matters', value: c.whyItMatters, editable: true },
      { key: 'label', label: 'Label', value: c.label },
      { key: 'link', label: 'Source link', value: `Read at ${pub?.name ?? 'publisher'} → ${c.url}` },
    ],
  }, 'A');

  // Entities: confirm matches to existing records, or propose new organisations (live pilot layer).
  const orgItems: { itemId: string; name: string; existingId?: string; role: string }[] = [];
  c.entities.filter((e) => e.mention.kind !== 'person' && e.mention.kind !== 'country').slice(0, 3).forEach((e, i) => {
    if (e.matchedId) {
      const org = lookup.orgName(e.matchedId);
      const itemId = add({ kind: 'entityMatch', title: `Match “${e.mention.name}” to ${e.matchedLabel}`, confidence: e.score, ref: e.matchedId,
        why: `${e.method === 'exact_alias' ? 'Exact name or alias match' : `Token overlap ${Math.round(e.score * 100)}%`}. Confirm before the article is linked to the profile.`,
        fields: [{ key: 'name', label: 'Name in source', value: e.mention.name }, { key: 'match', label: 'Matched record', value: `${e.matchedLabel} (${org?.id ?? e.matchedId})` }] }, `M${i}`);
      orgItems.push({ itemId, name: e.matchedLabel!, existingId: e.matchedId, role: e.mention.kind });
    } else {
      const itemId = add({ kind: 'newEntity', title: `New organisation: ${e.mention.name}`, confidence: 0.55,
        why: 'Not found in the intelligence database. Created in the live pilot layer, unverified, with this article as its only source.',
        fields: [
          { key: 'name', label: 'Name', value: e.mention.name, editable: true },
          { key: 'type', label: 'Type', value: e.mention.kind === 'investor' ? 'Investor' : e.mention.kind === 'university' ? 'University' : e.mention.kind === 'developer' ? 'Developer' : e.mention.kind === 'regulator' ? 'Government body' : 'Operator', editable: true },
          { key: 'country', label: 'Country', value: country ?? '', editable: true },
        ] }, `N${i}`);
      orgItems.push({ itemId, name: e.mention.name, role: e.mention.kind });
    }
  });
  const lead = orgItems[0];

  // Project or transaction record, by class.
  let recordItem: string | undefined;
  const amount = c.extracted.amounts[0];
  if (c.classes.includes('education_project') && country) {
    recordItem = add({ kind: 'project', title: 'New project record', confidence: 0.6, dependsOn: lead ? [lead.itemId] : [],
      why: 'The item describes new capacity. Fields come from the headline and snippet; blanks need checking at the source.',
      fields: [
        { key: 'name', label: 'Project name', value: `${lead?.name ?? 'Unnamed operator'} ${segment === 'Higher education' ? 'campus' : 'school'}, ${cityIn(`${c.originalHeadline} ${c.snippet}`) ?? COUNTRY_NAME[country] ?? country}`, editable: true },
        { key: 'city', label: 'City', value: cityIn(`${c.originalHeadline} ${c.snippet}`) ?? '', editable: true },
        { key: 'country', label: 'Country', value: country },
        { key: 'capacity', label: 'Capacity (seats)', value: c.extracted.capacity ? String(c.extracted.capacity) : '', editable: true },
        { key: 'openingYear', label: 'Opening year', value: c.extracted.years.find((y) => y >= Number(c.discoveredAt.slice(0, 4))) ? String(c.extracted.years.find((y) => y >= Number(c.discoveredAt.slice(0, 4)))) : '', editable: true },
        { key: 'segment', label: 'Segment', value: segment },
      ] }, 'P');
  } else if (c.classes.includes('transaction') && country) {
    recordItem = add({ kind: 'deal', title: 'New transaction record', confidence: 0.6, dependsOn: orgItems.slice(0, 2).map((o) => o.itemId),
      why: 'The item reports a transaction. Status starts as Announced until confirmed by a second source or the parties.',
      fields: [
        { key: 'title', label: 'Title', value: c.originalHeadline.slice(0, 90), editable: true },
        { key: 'type', label: 'Type', value: /stake|minority/i.test(c.originalHeadline + c.snippet) ? 'Minority investment' : /fund|rais|round/i.test(c.originalHeadline + c.snippet) ? 'Funding round' : 'Acquisition', editable: true },
        { key: 'target', label: 'Target', value: orgItems[1]?.name ?? lead?.name ?? '', editable: true },
        { key: 'acquirer', label: 'Acquirer or investor', value: orgItems[1] ? lead?.name ?? '' : '', editable: true },
        { key: 'value', label: 'Value', value: amount ? `${amount.text} (≈ USD ${amount.usdMillions}m)` : '', editable: true },
        { key: 'country', label: 'Country', value: country },
      ] }, 'D');
  }

  if (recordItem && lead) {
    add({ kind: 'relationship', title: `Link ${lead.name} to the ${c.classes.includes('transaction') ? 'transaction' : 'project'}`, confidence: 0.6, dependsOn: [lead.itemId, recordItem],
      why: 'Verified relationship, sourced to this article. It appears on both profiles.',
      fields: [{ key: 'type', label: 'Relationship', value: c.classes.includes('transaction') ? 'invests in' : 'operates' }] }, 'R');
  }
  if (lead?.existingId && country) {
    const org = lookup.orgName(lead.existingId);
    if (org && org.country !== country) {
      const cur = org.keyFacts.find((k) => k.field === 'markets')?.value ?? org.country;
      add({ kind: 'orgField', title: `Update ${org.name}: markets`, confidence: 0.5, dependsOn: [lead.itemId], ref: org.id,
        why: 'The item places the organisation in a market not on its profile. Writes a new field version; history is kept.',
        fields: [{ key: 'markets', label: 'Markets', current: cur, value: `${cur}; ${country} (reported ${c.publishedAt ?? c.discoveredAt.slice(0, 10)})`, editable: true }] }, 'F');
    }
  }
  if (lead) {
    add({ kind: 'changeEvent', title: `Timeline event for ${lead.name}`, confidence: 0.7, dependsOn: [lead.itemId],
      why: 'Adds the development to the business-activity timeline with the source link.',
      fields: [
        { key: 'type', label: 'Event type', value: c.primaryClass === 'transaction' ? 'Transaction' : c.primaryClass === 'education_project' ? 'New project' : c.primaryClass === 'leadership_appointment' ? 'Leadership change' : c.primaryClass === 'regulatory' ? 'Regulatory' : 'News', editable: true },
        { key: 'text', label: 'Description', value: (c.summary || c.originalHeadline).slice(0, 220), editable: true },
      ] }, 'E');
  }
  for (const ev of cycle.watchlistEvents.filter((e) => e.candidateId === c.id)) {
    const w = cycle.watchlists.find((x) => x.id === ev.watchlistId);
    add({ kind: 'watchlist', title: `Watchlist: ${w?.name ?? ev.watchlistId}`, confidence: 0.8, why: ev.summary, fields: [{ key: 'list', label: 'Watchlist', value: w?.name ?? ev.watchlistId }] }, `W${ev.watchlistId.slice(-2)}`);
  }
  for (const h of cycle.hypotheses.filter((x) => c.hypothesisIds.includes(x.id))) {
    add({ kind: 'hypothesis', title: `Hypothesis (unconfirmed): ${h.statement}`, confidence: h.confidence, ref: h.id,
      why: 'Stored as a hypothesis with its evidence, apart from verified relationships. It is never published as a listing or a confirmed opportunity.',
      fields: [{ key: 'statement', label: 'Statement', value: h.statement, editable: true }, { key: 'evidence', label: 'Evidence', value: `${h.evidence.length} source(s): ${h.evidence.map((e) => e.url).join(', ').slice(0, 200)}` }, { key: 'status', label: 'Status', value: h.status }] }, `H${h.id.slice(-3)}`);
  }
  void art; void seq;
  return {
    id, candidateId: c.id, cycleId: cycle.id, createdAt: c.discoveredAt,
    source: { url: c.url, publisher: pub?.name ?? '', domain: pub?.domain ?? '', headline: c.originalHeadline, publishedAt: c.publishedAt, permission: c.permission, paywalled: c.paywalled, isNewPublisher: pub?.status === 'new' },
    score: score?.total, band: score?.band, items, decisions: {}, edits: {}, status: 'Awaiting review',
  };
}

export const valueOf = (b: EngineBundle, itemId: string, key: string) =>
  b.edits[itemId]?.[key] ?? b.items.find((i) => i.id === itemId)?.fields.find((f) => f.key === key)?.value ?? '';
export const isDecided = (b: EngineBundle) => b.items.every((i) => b.decisions[i.id] && b.decisions[i.id] !== 'pending');

/** Apply approved items. Records created here carry layer 'live_pilot' and confidence C. */
export function applyEngineBundle(b: EngineBundle, c: Candidate, hyps: Hypothesis[], actor: string, today: string, d: WritableDb, newId: (prefix: 'ORG' | 'PRJ' | 'DEA' | 'ART' | 'CHG') => string, hypothesisStore?: Hypothesis[]): EngineApplyResult {
  if (!isDecided(b)) throw new Error('Every proposed change needs a decision before the bundle can be applied.');
  if (b.status === 'Applied') throw new Error('Bundle already applied.');
  const ok = (id: string) => b.decisions[id] === 'approved' || b.decisions[id] === 'edited';
  const v = (it: EngineItem, key: string) => valueOf(b, it.id, key);
  const res: EngineApplyResult = { applied: [], skipped: [], audit: [], created: [] };
  const orgFor = new Map<string, Organisation>();   // item id -> organisation record
  let project: Project | undefined, deal: Deal | undefined;

  // Source record for the publisher (newly discovered publishers become sources here).
  const sourceId = `pub-${b.source.domain}`;
  if (!d.sources.some((s) => s.id === sourceId)) {
    d.sources.push({ id: sourceId, name: b.source.publisher, type: 'Established media', permission: b.source.permission === 'link_only' ? 'Allowed (headlines only)' : 'Allowed', reliability: b.source.isNewPublisher ? 'Low' : 'Medium', country: 'Multi', lastFetched: today, itemsThisMonth: 1 });
    res.audit.push(`Added source ${b.source.publisher} (${b.source.domain})${b.source.isNewPublisher ? ', newly discovered' : ''}`);
  }

  for (const it of b.items) {
    if (!ok(it.id)) { res.skipped.push({ id: it.id, reason: 'Rejected by reviewer' }); continue; }
    const missing = (it.dependsOn ?? []).filter((x) => !ok(x));
    if (missing.length) { res.skipped.push({ id: it.id, reason: `Depends on ${missing.join(', ')}, which was rejected` }); continue; }
    switch (it.kind) {
      case 'entityMatch': {
        const o = d.organisations.find((x) => x.id === it.ref || x.slug === it.ref);
        if (o) { orgFor.set(it.id, o); res.audit.push(`Confirmed match to ${o.name} (${o.id})`); }
        break;
      }
      case 'newEntity': {
        const name = v(it, 'name');
        const existing = d.organisations.find((x) => x.name.toLowerCase() === name.toLowerCase());
        if (existing) { orgFor.set(it.id, existing); res.audit.push(`${name} already exists as ${existing.id}; linked instead of duplicating`); break; }
        const country = asCountry(v(it, 'country')) ?? 'AE';
        const o: Organisation = {
          id: newId('ORG'), slug: uniqueSlug(slugify(name), d.organisations.map((x) => x.slug)), name, types: [v(it, 'type') as Organisation['types'][number]], country, city: '—',
          segments: [SECTOR_SEGMENT[c.sectors[0]] ?? 'K-12'], ownership: 'Not yet researched', sizeBand: 'Not yet researched', founded: 0,
          description: `Added from live web discovery on ${today}. Unverified: the only source so far is ${b.source.publisher}. EduBI research has not yet reviewed this profile.`,
          keyFacts: [], lastVerified: today, completeness: 10, claimed: false, layer: 'live_pilot',
        };
        d.organisations.push(o);
        orgFor.set(it.id, o);
        res.created.push({ kind: 'Organisation', id: o.id, label: o.name, href: `/org/${o.slug}` });
        res.audit.push(`Created organisation ${o.id} “${o.name}” (live pilot layer, unverified)`);
        break;
      }
      case 'project': {
        const op = [...orgFor.values()][0];
        project = {
          id: newId('PRJ'), slug: uniqueSlug(slugify(v(it, 'name')), d.projects.map((x) => x.slug)), name: v(it, 'name'), type: SECTOR_SEGMENT[c.sectors[0]] === 'Higher education' ? 'Branch campus' : 'New school',
          operator: op?.slug, country: asCountry(v(it, 'country')) ?? 'AE', city: v(it, 'city') || '—', segment: v(it, 'segment') as Segment, curricula: [],
          capacity: Number(v(it, 'capacity')) || 0, openingYear: Number(v(it, 'openingYear')) || 0, status: 'Announced',
          history: [{ status: 'Announced', date: c.publishedAt ?? today, sourceId }], confidence: 'C',
          description: `Reported by ${b.source.publisher}${c.publishedAt ? ` on ${c.publishedAt}` : ''}. ${c.summary} Unverified live pilot record.`, layer: 'live_pilot',
        };
        d.projects.push(project);
        res.created.push({ kind: 'Project', id: project.id, label: project.name, href: `/projects/${project.slug}` });
        res.audit.push(`Created project ${project.id} “${project.name}” (live pilot layer)`);
        break;
      }
      case 'deal': {
        const orgs = [...orgFor.values()];
        const amt = c.extracted.amounts[0];
        deal = {
          id: newId('DEA'), slug: uniqueSlug(slugify(v(it, 'title')), d.deals.map((x) => x.slug)), title: v(it, 'title'), type: v(it, 'type') as Deal['type'], date: c.publishedAt ?? today,
          target: (orgs.find((o) => o.name === v(it, 'target')) ?? orgs[0])?.slug ?? '', acquirers: orgs.filter((o) => o.name === v(it, 'acquirer')).map((o) => o.slug),
          value: amt ? { amount: amt.value, currency: amt.currency, usd: amt.usdMillions ?? 0, fxDate: today } : undefined, status: 'Announced',
          segment: SECTOR_SEGMENT[c.sectors[0]] ?? 'K-12', country: asCountry(v(it, 'country')) ?? 'AE', confidence: 'C', sourceIds: [sourceId],
          summary: `${c.summary || c.originalHeadline} Reported by ${b.source.publisher}; unverified live pilot record.`, layer: 'live_pilot',
        };
        d.deals.push(deal);
        res.created.push({ kind: 'Transaction', id: deal.id, label: deal.title, href: `/deals/${deal.slug}` });
        res.audit.push(`Created transaction ${deal.id} “${deal.title}” (live pilot layer)`);
        break;
      }
      case 'relationship': {
        const from = orgFor.get(it.dependsOn![0]);
        if (!from) break;
        const to = project ? { kind: 'project' as const, id: project.slug } : deal ? { kind: 'deal' as const, id: deal.slug } : undefined;
        if (!to) break;
        d.relationships.push({ from: { kind: 'org', id: from.slug }, to, type: v(it, 'type') as Relationship['type'], start: c.publishedAt ?? today, sourceId, confidence: 'C', layer: 'live_pilot' });
        res.audit.push(`Linked ${from.name} → ${project?.id ?? deal?.id} (${v(it, 'type')})`);
        break;
      }
      case 'orgField': {
        const o = d.organisations.find((x) => x.id === it.ref);
        if (!o) break;
        for (const f of it.fields) {
          const val = v(it, f.key);
          d.fieldHistory.filter((x) => x.entityId === o.id && x.field === f.key && !x.validTo).forEach((x) => { x.validTo = today; });
          d.fieldHistory.push({ entityId: o.id, field: f.key, value: val, validFrom: today, sourceId, confidence: 'C', verifiedAt: today, verifiedBy: actor, acceptedBy: actor });
          const k = o.keyFacts.find((x) => x.field === f.key);
          if (k) k.value = val; else o.keyFacts.push({ field: f.key, label: f.label, value: val, confidence: 'C', sourceId });
        }
        res.audit.push(`Updated ${o.name}: ${it.fields.map((f) => f.label.toLowerCase()).join(', ')} (new field version)`);
        break;
      }
      case 'changeEvent': {
        const o = orgFor.get(it.dependsOn![0]);
        if (!o) break;
        d.changeEvents.push({ id: newId('CHG'), entity: { kind: 'org', id: o.slug }, type: v(it, 'type'), date: c.publishedAt ?? today, text: `${v(it, 'text')} (Source: ${b.source.publisher})`, sourceId, layer: 'live_pilot' });
        res.audit.push(`Added timeline event to ${o.name}`);
        break;
      }
      case 'watchlist':
        res.audit.push(`Recorded watchlist event: ${v(it, 'list')}`);
        break;
      case 'hypothesis': {
        const h = hyps.find((x) => x.id === it.ref);
        if (h && hypothesisStore && !hypothesisStore.some((x) => x.id === h.id)) hypothesisStore.push({ ...h, statement: v(it, 'statement') });
        res.audit.push(`Stored hypothesis ${it.ref} as unconfirmed (${insightText({ ...h!, statement: v(it, 'statement') }).slice(0, 60)}…); no listing created`);
        break;
      }
      case 'article':
        break; // written last so it can mention the records above
    }
    res.applied.push(it.id);
  }

  const art = b.items.find((i) => i.kind === 'article');
  if (art && ok(art.id)) {
    const mentions: Article['mentions'] = [
      ...[...orgFor.values()].map((o) => ({ kind: 'org' as const, id: o.slug })),
      ...(project ? [{ kind: 'project' as const, id: project.slug }] : []),
      ...(deal ? [{ kind: 'deal' as const, id: deal.slug }] : []),
      ...c.countries.filter((x) => asCountry(x)).map((x) => ({ kind: 'country' as const, id: x })),
    ];
    const pub = b.source;
    const a: Article = {
      id: newId('ART'), slug: uniqueSlug(slugify(v(art, 'headline')), d.articles.map((x) => x.slug)), type: c.primaryClass === 'interview' ? 'interview' : c.primaryClass === 'research_report' || c.primaryClass === 'analysis' ? 'intelligence' : 'news',
      headline: v(art, 'headline'), standfirst: c.permission === 'link_only' ? '' : v(art, 'summary'), body: [],
      author: pub.publisher, date: c.publishedAt ?? today, countries: c.countries.filter((x) => asCountry(x)) as CountryCode[], segment: SECTOR_SEGMENT[c.sectors[0]] ?? 'K-12',
      topic: c.primaryClass.replace('_', ' '), mentions, sourceIds: [sourceId], aiAssisted: true, readMinutes: 1, newsletterReady: true, layer: 'live_pilot',
      external: { url: c.url, publisher: pub.publisher, publisherDomain: pub.domain, originalHeadline: c.originalHeadline, author: c.author, publishedAt: c.publishedAt, discoveredAt: c.discoveredAt,
        label: c.label, permission: c.permission, verification: c.verification, paywalled: c.paywalled, imageRights: c.imageRights, whyItMatters: v(art, 'why'), score: b.score, candidateId: c.id, cycleId: c.cycleId },
    };
    d.articles.push(a);
    res.created.unshift({ kind: 'Curated article', id: a.id, label: a.headline, href: `/news/${a.slug}` });
    res.applied.push(art.id);
    res.audit.push(`Published curated external item ${a.id} linking to ${pub.domain}; ${mentions.length} record(s) linked`);
  }
  b.status = 'Applied';
  b.result = res;
  return res;
}

function uniqueSlug(base: string, taken: string[]) {
  let s = base || 'item'; let n = 2;
  while (taken.includes(s)) s = `${base}-${n++}`;
  return s;
}
