'use client';
import { findOrg, findInstitution, fieldVersions, keyFactsWithProvenance, sameEntity, sourceName } from '@/lib/repo';
import { ActivityTimeline, FieldHistoryTable } from '@/components/history';
import { useState } from 'react';
import { Link, useRoute } from '@/lib/router';
import { useStore } from '@/lib/store';
import { articlesMentioning, countryShort, entityHref, entityLabel, getOrg, getProject, inRegion, orgGraph, relationshipsFor } from '@/lib/graph';
import { fmtDate, fmtNum } from '@/lib/format';
import { countries, sources } from '@/lib/repo';
import { institutions, organisations } from '@/lib/repo';
import type { EntityRef, OrgType } from '@/data/types';
import { Conf, Crumbs, DataTable, DemoNote, Mono, ProjectStatusTag, StatusTag, Tag } from '@/components/ui';
import { ListingCard } from '@/components/cards';
import { AdvisoryPrompt, ArticleList, CorrectionLink, LinkedRecords, SideBox } from '@/components/related';
import { NotFound } from './news';
import { useCountryFilter } from '@/lib/filters';
import { CountrySelect, FilterBar } from '@/components/FilterBar';
import { orgTypes, sectors } from '@/data/taxonomy';

const TYPES: OrgType[] = orgTypes;

export function DirectoryIndex() {
  const { query } = useRoute();
  const { region } = useStore();
  const [tab, setTab] = useState<'orgs' | 'inst'>(query.get('tab') === 'institutions' ? 'inst' : 'orgs');
  const [q, setQ] = useState(query.get('q') ?? '');
  const [type, setType] = useState(query.get('type') ?? '');
  const cf = useCountryFilter();
  const country = cf.country;
  const [segment, setSegment] = useState(query.get('sector') ? sectors.find((x) => x.slug === query.get('sector'))?.segment ?? '' : '');
  const active = [
    ...(q ? [{ label: `“${q}”`, clear: () => setQ('') }] : []),
    ...(type ? [{ label: type, clear: () => setType('') }] : []),
    ...(cf.country && !cf.locked ? [{ label: countryShort(cf.country as never), clear: () => cf.setCountry('') }] : []),
    ...(segment ? [{ label: segment, clear: () => setSegment('') }] : []),
  ];
  const orgs = organisations.filter((o) => inRegion(o.country, region))
    .filter((o) => !q || (o.name + o.city + o.description).toLowerCase().includes(q.toLowerCase()))
    .filter((o) => !type || o.types.includes(type as OrgType))
    .filter((o) => !country || o.country === country)
    .filter((o) => !segment || o.segments.includes(segment as never));
  const insts = institutions.filter((i) => inRegion(i.country, region))
    .filter((i) => !q || (i.name + i.city).toLowerCase().includes(q.toLowerCase()))
    .filter((i) => !country || i.country === country)
    .filter((i) => !segment || i.segment === segment);
  return (
    <div className="page"><div className="wrap">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Directory' }]} />
      <div className="page-head">
        <div><h1>Education directory</h1><p>Operators, investors, developers, universities and their campuses, with ownership, relationships, sources and a change history.</p></div>
        <div style={{ display: 'flex', gap: 8 }}><Link to="/enquire/claim" className="btn btn-ghost">Claim or add an organisation</Link></div>
      </div>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'orgs'} onClick={() => setTab('orgs')}>Organisations ({orgs.length})</button>
        <button role="tab" aria-selected={tab === 'inst'} onClick={() => setTab('inst')}>Institutions and campuses ({insts.length})</button>
      </div>
      <FilterBar active={active} count={`${tab === 'orgs' ? orgs.length : insts.length} records`} onClearAll={() => { setQ(''); setType(''); cf.setCountry(''); setSegment(''); }}>
        <label className="grow">Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or city" /></label>
        {tab === 'orgs' && <label>Organisation type<select value={type} onChange={(e) => setType(e.target.value)}><option value="">All</option>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>}
        <CountrySelect value={cf.country} onChange={cf.setCountry} options={cf.options} locked={cf.locked} />
        <label>Sector<select value={segment} onChange={(e) => setSegment(e.target.value)}><option value="">All</option>{sectors.map((x) => <option key={x.slug} value={x.segment}>{x.label}</option>)}</select></label>
      </FilterBar>
      {tab === 'orgs' ? (
        <DataTable rows={orgs} rowKey={(o) => o.slug} initialSort={{ key: 'name', dir: 1 }} columns={[
          { key: 'name', label: 'Organisation', sort: (o) => o.name, render: (o) => <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Mono name={o.name} /><div><Link to={`/org/${o.slug}`} className="title">{o.name}</Link><div className="sub">{o.ownership}</div></div></div> },
          { key: 'type', label: 'Type', sort: (o) => o.types[0], render: (o) => o.types.map((t) => <Tag key={t} tone="plain">{t}</Tag>) },
          { key: 'loc', label: 'HQ', sort: (o) => o.country + o.city, render: (o) => <>{o.city}<div className="sub">{countryShort(o.country)}</div></> },
          { key: 'seg', label: 'Segments', render: (o) => <span className="small">{o.segments.join(', ')}</span> },
          { key: 'comp', label: 'Profile', num: true, sort: (o) => o.completeness, render: (o) => <div style={{ minWidth: 80 }}><div className="progress"><span style={{ width: `${o.completeness}%` }} /></div><div className="sub">{o.completeness}% complete</div></div> },
          { key: 'ver', label: 'Last verified', sort: (o) => o.lastVerified, render: (o) => <span className="nowrap small">{fmtDate(o.lastVerified)}</span> },
        ]} />
      ) : (
        <DataTable rows={insts} rowKey={(i) => i.slug} initialSort={{ key: 'name', dir: 1 }} columns={[
          { key: 'name', label: 'Institution', sort: (i) => i.name, render: (i) => <><Link to={`/institution/${i.slug}`} className="title">{i.name}</Link><div className="sub">Operator: <Link to={`/org/${i.operator}`}>{getOrg(i.operator)?.name}</Link></div></> },
          { key: 'loc', label: 'Location', sort: (i) => i.city, render: (i) => <>{i.city}<div className="sub">{countryShort(i.country)}</div></> },
          { key: 'cur', label: 'Curricula', render: (i) => i.curricula.join(', ') },
          { key: 'cap', label: 'Capacity', num: true, sort: (i) => i.capacity, render: (i) => fmtNum(i.capacity) },
          { key: 'enr', label: 'Enrolment', num: true, sort: (i) => i.enrolment, render: (i) => fmtNum(i.enrolment) },
          { key: 'util', label: 'Utilisation', num: true, sort: (i) => i.enrolment / i.capacity, render: (i) => `${Math.round((i.enrolment / i.capacity) * 100)}%` },
          { key: 'yr', label: 'Opened', num: true, sort: (i) => i.yearOpened, render: (i) => i.yearOpened },
        ]} />
      )}
      <p className="source-line">Directory search is uncapped during launch. UAE and Saudi Arabia are seeded in full; other countries include organisations that appear in news, deals or projects.</p>
    </div></div>
  );
}

const REL_VERB: Record<string, [string, string]> = {
  owns: ['Owns', 'Owned by'], operates: ['Operates', 'Operated by'], 'invests in': ['Investor in', 'Investor'],
  'JV partner of': ['JV partner of', 'JV partner'], 'subsidiary of': ['Subsidiary of', 'Parent of'], 'developer of': ['Developer of', 'Developed by'],
  'franchisee of': ['Franchisee of', 'Franchisor of'], 'branch campus of': ['Has branch campus', 'Branch campus of'], 'manages under contract': ['Manages', 'Managed by'],
};

function Relationships({ me }: { me: EntityRef }) {
  const [showEnded, setShowEnded] = useState(true);
  const all = relationshipsFor(me);
  const rels = all.filter((r) => showEnded || !r.end);
  if (!all.length) return <p className="small muted">No relationships recorded yet.</p>;
  const ended = all.filter((r) => r.end).length;
  return (
    <>
      {ended > 0 && <div style={{ marginBottom: 8 }}><button className="chip" aria-pressed={!showEnded} onClick={() => setShowEnded((v) => !v)}>{showEnded ? `Hide ${ended} ended` : 'Show ended relationships'}</button></div>}
      <DataTable rows={rels} rowKey={(r) => r.from.id + r.to.id + r.type + r.start} columns={[
        { key: 'rel', label: 'Relationship', render: (r) => { const out = sameEntity(r.from, me); return <b>{REL_VERB[r.type]?.[out ? 0 : 1] ?? r.type}</b>; } },
        { key: 'who', label: 'Record', render: (r) => { const other = sameEntity(r.from, me) ? r.to : r.from; return <Link to={entityHref(other)}>{entityLabel(other)}</Link>; } },
        { key: 'stake', label: 'Stake', num: true, render: (r) => (r.stake ? `${r.stake}%` : '—') },
        { key: 'period', label: 'Period', render: (r) => <span className="nowrap small">{fmtDate(r.start)} – {r.end ? fmtDate(r.end) : 'present'}</span> },
        { key: 'state', label: 'Status', render: (r) => (r.end ? <Tag tone="plain">Ended</Tag> : <Tag tone="good">Current</Tag>) },
        { key: 'conf', label: 'Source', render: (r) => <span className="small" title={sourceName(r.sourceId)}><Conf c={r.confidence} /> {sourceName(r.sourceId)}</span> },
      ]} />
    </>
  );
}

export function OrgProfile({ slug }: { slug: string }) {
  const o = findOrg(slug);
  const { query: q0 } = useRoute();
  const t0 = q0.get('tab');
  const [tab, setTab] = useState<'overview' | 'activity' | 'fields'>(t0 === 'fields' || t0 === 'activity' ? t0 : 'overview');
  if (!o) return <NotFound what="organisation" />;
  const g = orgGraph(o.slug);
  const refs: EntityRef[] = [
    ...g.institutions.map((i) => ({ kind: 'institution' as const, id: i.slug })),
    ...g.projects.map((p) => ({ kind: 'project' as const, id: p.slug })),
    ...g.deals.map((d) => ({ kind: 'deal' as const, id: d.slug })),
    ...g.listings.map((l) => ({ kind: 'listing' as const, id: l.ref })),
    { kind: 'country', id: o.country },
  ];
  return (
    <>
      <div className="detail-head"><div className="wrap">
        <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Directory', to: '/directory' }, { label: countryShort(o.country), to: `/country/${o.country.toLowerCase()}` }]} />
        <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <Mono name={o.name} size="lg" />
          <div style={{ flex: 1, minWidth: 260 }}>
            <div className="meta" style={{ marginBottom: 6 }}>{o.types.map((t) => <Tag key={t} tone="navy">{t}</Tag>)}{o.claimed ? <Tag tone="good" title="Claimed by the organisation; owner edits go through review">Claimed profile</Tag> : <Tag tone="plain">Unclaimed</Tag>}{o.layer === 'live_pilot' ? <span className="live-note">Live pilot: created from web discovery, unverified</span> : <DemoNote text="Fictional organisation" />}</div>
            <h1>{o.name}</h1>
            <p className="lede">{o.description}</p>
            <div className="meta" style={{ marginTop: 8 }}>
              <span>{o.city}, {countryShort(o.country)}</span>{o.founded > 0 && <span>Founded {o.founded}</span>}<span>{o.ownership}</span>
              <span>Last verified {fmtDate(o.lastVerified)}</span><span className="ref" title="Permanent internal ID; never changes even if the name or URL changes">ID {o.id}</span>
            </div>
          </div>
          <div style={{ minWidth: 200 }} className="small">
            <div className="muted">Profile completeness</div>
            <div className="progress" style={{ margin: '4px 0' }}><span style={{ width: `${o.completeness}%` }} /></div>
            <b>{o.completeness}%</b>
            <div style={{ marginTop: 10, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {!o.claimed && <Link to={`/enquire/claim?org=${o.slug}`} className="btn btn-ghost btn-sm">Claim this profile</Link>}
              <Link to={`/enquire/correction?page=/org/${o.slug}`} className="btn btn-ghost btn-sm">Suggest a correction</Link>
            </div>
          </div>
        </div>
        <div className="facts">
          {keyFactsWithProvenance(o).map((f) => (
            <div key={f.field} title={`Source: ${sourceName(f.sourceId)} · Effective ${fmtDate(f.effectiveDate)} · Verified ${fmtDate(f.verifiedAt)} by ${f.verifiedBy}`}>
              <div className="label">{f.label}</div>
              <div className="value">{f.value} <Conf c={f.confidence} /></div>
              <div className="fact-prov">Verified {fmtDate(f.verifiedAt)} · {sourceName(f.sourceId)}</div>
            </div>
          ))}
          <div><div className="label">Size</div><div className="value">{o.sizeBand}</div></div>
          <div><div className="label">Segments</div><div className="value">{o.segments.join(', ')}</div></div>
        </div>
      </div></div>
      <div className="page"><div className="wrap grid">
        <div className="c8">
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'overview'} onClick={() => setTab('overview')}>Overview</button>
            <button role="tab" aria-selected={tab === 'activity'} onClick={() => setTab('activity')}>Business activity timeline</button>
            <button role="tab" aria-selected={tab === 'fields'} onClick={() => setTab('fields')}>Field history and sources ({fieldVersions(o.id).length})</button>
          </div>
          {tab === 'overview' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <section><h2 style={{ fontSize: 17, marginBottom: 10 }}>Ownership and relationships</h2><Relationships me={{ kind: 'org', id: o.slug }} /></section>
              {g.institutions.length > 0 && (
                <section><h2 style={{ fontSize: 17, marginBottom: 10 }}>Institutions operated</h2>
                  <DataTable rows={g.institutions} rowKey={(i) => i.slug} columns={[
                    { key: 'n', label: 'Institution', render: (i) => <><Link to={`/institution/${i.slug}`} className="title">{i.name}</Link><div className="sub">{i.curricula.join(', ')}</div></> },
                    { key: 'c', label: 'City', render: (i) => i.city },
                    { key: 'cap', label: 'Capacity', num: true, render: (i) => fmtNum(i.capacity) },
                    { key: 'e', label: 'Enrolment', num: true, render: (i) => <>{fmtNum(i.enrolment)} <Conf c={i.confidence} /></> },
                    { key: 'y', label: 'Opened', num: true, render: (i) => i.yearOpened },
                  ]} />
                </section>
              )}
              {g.projects.length > 0 && (
                <section><h2 style={{ fontSize: 17, marginBottom: 10 }}>Projects and expansion pipeline</h2>
                  <DataTable rows={g.projects} rowKey={(p) => p.slug} columns={[
                    { key: 'n', label: 'Project', render: (p) => <><Link to={`/projects/${p.slug}`} className="title">{p.name}</Link><div className="sub">{p.operator === o.slug ? 'Operator' : 'Developer'}</div></> },
                    { key: 's', label: 'Status', render: (p) => <ProjectStatusTag s={p.status} /> },
                    { key: 'c', label: 'Seats', num: true, render: (p) => fmtNum(p.capacity) },
                    { key: 'o', label: 'Opens', num: true, render: (p) => p.openingYear },
                  ]} />
                </section>
              )}
              {g.deals.length > 0 && (
                <section><h2 style={{ fontSize: 17, marginBottom: 10 }}>Transactions</h2>
                  <DataTable rows={g.deals} rowKey={(d) => d.slug} columns={[
                    { key: 'd', label: 'Date', render: (d) => <span className="nowrap">{fmtDate(d.date)}</span> },
                    { key: 't', label: 'Transaction', render: (d) => <><Link to={`/deals/${d.slug}`} className="title">{d.title}</Link><div className="sub">{d.target === o.slug ? 'Target' : d.acquirers.includes(o.slug) ? 'Acquirer / investor' : 'Adviser'}</div></> },
                    { key: 's', label: 'Status', render: (d) => <StatusTag s={d.status} /> },
                  ]} />
                </section>
              )}
              {g.listings.length > 0 && <section><h2 style={{ fontSize: 17, marginBottom: 10 }}>Related opportunities</h2><div className="cards">{g.listings.map((l) => <ListingCard key={l.ref} l={l} />)}</div></section>}
            </div>
          ) : tab === 'activity' ? (
            <ActivityTimeline orgSlug={o.slug} />
          ) : (
            <FieldHistoryTable entityId={o.id} facts={keyFactsWithProvenance(o)} />
          )}
          <CorrectionLink page={`/org/${o.slug}`} />
        </div>
        <aside className="c4" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <SideBox title="News and interviews"><ArticleList items={g.articles} /></SideBox>
          <LinkedRecords refs={refs} title="Connected records" />
          <SideBox title="Data quality">
            <div className="small" style={{ display: 'grid', gap: 6 }}>
              <div><Conf c="A" /> Confirmed by the organisation or an official register</div>
              <div><Conf c="B" /> Reported by a reliable source</div>
              <div><Conf c="C" /> Single secondary source; shown as an estimate</div>
            </div>
          </SideBox>
          <AdvisoryPrompt context="this organisation or its market" />
        </aside>
      </div></div>
    </>
  );
}

export function InstitutionProfile({ slug }: { slug: string }) {
  const i = findInstitution(slug);
  if (!i) return <NotFound what="institution" />;
  const op = getOrg(i.operator);
  const prj = i.projectSlug ? getProject(i.projectSlug) : undefined;
  const ref: EntityRef = { kind: 'institution', id: i.slug };
  const siblings = institutions.filter((x) => x.operator === i.operator && x.slug !== i.slug);
  const news = articlesMentioning(ref);
  const refs: EntityRef[] = [{ kind: 'org', id: i.operator }, ...(prj ? [{ kind: 'project' as const, id: prj.slug }] : []), ...siblings.map((s) => ({ kind: 'institution' as const, id: s.slug })), { kind: 'country', id: i.country }];
  return (
    <>
      <div className="detail-head"><div className="wrap">
        <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Directory', to: '/directory?tab=institutions' }, { label: op?.name ?? '', to: `/org/${i.operator}` }]} />
        <div className="meta" style={{ marginBottom: 8 }}><Tag tone="navy">Institution</Tag><Tag tone="plain">{i.segment}</Tag><DemoNote text="Fictional institution" /></div>
        <h1>{i.name}</h1>
        <p className="lede">Operated by <Link to={`/org/${i.operator}`}><b>{op?.name}</b></Link> in {i.city}, {countryShort(i.country)}. Last verified {fmtDate(i.lastVerified)}.</p>
        <div className="facts">
          <div><div className="label">Curricula</div><div className="value">{i.curricula.join(', ')}</div></div>
          <div><div className="label">Capacity</div><div className="value">{fmtNum(i.capacity)} <Conf c={i.confidence} /></div></div>
          <div><div className="label">Enrolment</div><div className="value">{fmtNum(i.enrolment)} <Conf c={i.confidence} /></div></div>
          <div><div className="label">Utilisation</div><div className="value">{Math.round((i.enrolment / i.capacity) * 100)}%</div></div>
          <div><div className="label">Annual fees</div><div className="value">{i.feeBand}</div></div>
          <div><div className="label">Opened</div><div className="value">{i.yearOpened}</div></div>
          <div><div className="label">Accreditation</div><div className="value">{i.accreditation}</div></div>
        </div>
      </div></div>
      <div className="page"><div className="wrap grid">
        <div className="c8" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {prj && (
            <section className="panel panel-pad">
              <h2 style={{ fontSize: 17, marginBottom: 6 }}>Project history</h2>
              <p className="small muted">This institution was tracked as a project before it opened (FR-PRJ-04). <Link to={`/projects/${prj.slug}`}><b>View project record</b></Link></p>
              <ol className="timeline">{[...prj.history].reverse().map((h, n) => <li key={h.date} className={n === 0 ? 'current' : ''}><b>{h.status}</b><div className="when">{fmtDate(h.date)}</div></li>)}</ol>
            </section>
          )}
          <section><h2 style={{ fontSize: 17, marginBottom: 10 }}>Ownership and relationships</h2><Relationships me={ref} /></section>
          {siblings.length > 0 && (
            <section><h2 style={{ fontSize: 17, marginBottom: 10 }}>Other campuses of {op?.name}</h2>
              <ul className="rel-list panel" style={{ padding: '4px 16px' }}>{siblings.map((s) => <li key={s.slug}><Link to={`/institution/${s.slug}`}>{s.name}</Link><span className="small muted">{fmtNum(s.capacity)} seats</span></li>)}</ul>
            </section>
          )}
          <section><h2 style={{ fontSize: 17, marginBottom: 10 }}>Field history and sources</h2>
            <FieldHistoryTable entityId={i.id} facts={[
              { field: 'capacity', label: 'Capacity', value: fmtNum(i.capacity), confidence: i.confidence, sourceId: i.country === 'AE' ? 'src-ae-reg' : i.country === 'SA' ? 'src-sa-reg' : 'src-afr-edu', effectiveDate: `${i.yearOpened}-09-01`, verifiedAt: i.lastVerified, verifiedBy: 'R. Editor (demo)' },
              { field: 'enrolment', label: 'Enrolment', value: fmtNum(i.enrolment), confidence: i.confidence, sourceId: i.country === 'AE' ? 'src-ae-reg' : i.country === 'SA' ? 'src-sa-reg' : 'src-afr-edu', effectiveDate: '2026-09-01', verifiedAt: i.lastVerified, verifiedBy: 'R. Editor (demo)' },
            ]} />
          </section>
          <CorrectionLink page={`/institution/${i.slug}`} />
        </div>
        <aside className="c4" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <LinkedRecords refs={refs} />
          <SideBox title="Coverage"><ArticleList items={news} /></SideBox>
        </aside>
      </div></div>
    </>
  );
}
