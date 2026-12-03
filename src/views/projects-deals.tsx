'use client';
import { findProject, findDeal } from '@/lib/repo';
import { useMemo, useState } from 'react';
import { Link, useRoute } from '@/lib/router';
import { filterDeals, filterProjects, useCountryFilter } from '@/lib/filters';
import { CountrySelect, FilterBar } from '@/components/FilterBar';
import { dealTypes, sectors } from '@/data/taxonomy';
import { useStore } from '@/lib/store';
import { articlesMentioning, countryShort, getInstitution, getListing, getOrg, inRegion, listingsLinkedTo, orgName } from '@/lib/graph';
import { fmtDate, fmtMoney, fmtNum, fmtUsd } from '@/lib/format';
import { countries, sources } from '@/lib/repo';
import { deals, projects } from '@/lib/repo';
import type { EntityRef, ProjectStatus } from '@/data/types';
import { Bars, Conf, Crumbs, DataTable, DemoNote, Kpi, ProjectStatusTag, StatusTag, Tag } from '@/components/ui';
import { AdvisoryPrompt, ArticleList, CorrectionLink, LinkedRecords, SideBox, SourceList } from '@/components/related';
import { ListingCard } from '@/components/cards';
import { SiteVisual } from '@/components/SiteVisual';
import { NotFound, RegionNote } from './news';

const STATUSES: ProjectStatus[] = ['Announced', 'Planning approved', 'Under construction', 'Opening announced', 'Opened', 'Delayed', 'Cancelled'];

export function ProjectsIndex() {
  const { region } = useStore();
  const { query } = useRoute();
  const cf = useCountryFilter(query.get('country') ?? '');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [year, setYear] = useState('');
  const [segment, setSegment] = useState(query.get('sector') ? sectors.find((s) => s.slug === query.get('sector'))?.segment ?? '' : '');
  const list = filterProjects(projects, { region, country: cf.country, type, status, year, segment });
  const pipe = list.filter((p) => p.status !== 'Opened' && p.status !== 'Cancelled');
  const years = [...new Set(projects.map((p) => p.openingYear).filter(Boolean))].sort();
  const byYear = years.map((y) => ({ label: String(y), value: pipe.filter((p) => p.openingYear === y).reduce((s, p) => s + p.capacity, 0) })).filter((x) => x.value);
  const active = [
    ...(cf.country && !cf.locked ? [{ label: countryShort(cf.country as never), clear: () => cf.setCountry('') }] : []),
    ...(type ? [{ label: type, clear: () => setType('') }] : []),
    ...(segment ? [{ label: segment, clear: () => setSegment('') }] : []),
    ...(status ? [{ label: status, clear: () => setStatus('') }] : []),
    ...(year ? [{ label: `Opens ${year}`, clear: () => setYear('') }] : []),
  ];
  return (
    <div className="page"><div className="wrap">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Projects' }]} />
      <div className="page-head"><div><h1>Projects and new institutions tracker</h1><p>New schools, universities, branch campuses and expansions, with status history and a source for every change.</p></div><DemoNote /></div>
      <div className="kpis" style={{ marginBottom: 16 }}>
        <Kpi label="Projects shown" value={fmtNum(list.length)} />
        <Kpi label="Seats in pipeline" value={fmtNum(pipe.reduce((s, p) => s + p.capacity, 0))} note="Excludes opened and cancelled" />
        <Kpi label="Under construction" value={fmtNum(list.filter((p) => p.status === 'Under construction').length)} />
        <Kpi label="Seeking a partner" value={fmtNum(list.filter((p) => p.partnerSought).length)} note="Linked to an opportunity" />
      </div>
      <FilterBar active={active} count={`${list.length} projects`} onClearAll={() => { cf.setCountry(''); setType(''); setStatus(''); setYear(''); setSegment(''); }}>
        <CountrySelect value={cf.country} onChange={cf.setCountry} options={cf.options} locked={cf.locked} />
        <label>Type<select value={type} onChange={(e) => setType(e.target.value)}><option value="">All</option>{['New school', 'University', 'Branch campus', 'Expansion', 'Refurbishment'].map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Sector<select value={segment} onChange={(e) => setSegment(e.target.value)}><option value="">All</option>{sectors.map((s) => <option key={s.slug} value={s.segment}>{s.label}</option>)}</select></label>
        <label>Status<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Opening year<select value={year} onChange={(e) => setYear(e.target.value)}><option value="">All</option>{years.map((y) => <option key={y}>{y}</option>)}</select></label>
      </FilterBar>
      <div className="grid">
        <div className="c9">
          <DataTable
            rows={list} rowKey={(p) => p.id} initialSort={{ key: 'opens', dir: 1 }}
            columns={[
              { key: 'name', label: 'Project', sort: (p) => p.name, render: (p) => (<><Link to={`/projects/${p.slug}`} className="title">{p.name}</Link><div className="sub">{p.type} · {p.segment}{p.partnerSought ? ' · Partner sought' : ''}</div></>) },
              { key: 'operator', label: 'Operator / developer', render: (p) => (<>{p.operator ? <Link to={`/org/${p.operator}`}>{orgName(p.operator)}</Link> : <span className="muted">Operator sought</span>}{p.developer && <div className="sub">Dev: <Link to={`/org/${p.developer}`}>{orgName(p.developer)}</Link></div>}</>) },
              { key: 'loc', label: 'Location', sort: (p) => p.country + p.city, render: (p) => <>{p.city}<div className="sub">{countryShort(p.country)}</div></> },
              { key: 'status', label: 'Status', sort: (p) => STATUSES.indexOf(p.status), render: (p) => <ProjectStatusTag s={p.status} /> },
              { key: 'cap', label: 'Seats', num: true, sort: (p) => p.capacity, render: (p) => fmtNum(p.capacity) },
              { key: 'opens', label: 'Opens', num: true, sort: (p) => p.openingYear, render: (p) => p.openingYear || '—' },
              { key: 'conf', label: 'Conf.', render: (p) => <Conf c={p.confidence} /> },
            ]}
          />
        </div>
        <aside className="c3" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <SideBox title="Pipeline seats by opening year">
            {byYear.length ? <Bars rows={byYear} /> : <p className="small muted">No pipeline projects.</p>}
            <div className="source-line">Counts projects with status announced or later and at least one source (AC-INT-15.1).</div>
          </SideBox>
          <SideBox title="Know of a new project?">
            <p className="small muted">Developers and operators can submit projects for verification.</p>
            <Link to="/enquire/submit-news" className="btn btn-ghost btn-sm">Submit a project</Link>
          </SideBox>
        </aside>
      </div>
    </div></div>
  );
}

export function ProjectDetail({ slug }: { slug: string }) {
  const p = findProject(slug);
  if (!p) return <NotFound what="project" />;
  const ref: EntityRef = { kind: 'project', id: p.slug };
  const opp = p.partnerSought ? getListing(p.partnerSought) : undefined;
  const opps = [...(opp ? [opp] : []), ...listingsLinkedTo(ref).filter((l) => l.ref !== opp?.ref)];
  const partyDeals = deals.filter((d) => [p.operator, p.developer].some((s) => s && (d.target === s || d.acquirers.includes(s))));
  const news = articlesMentioning(ref);
  const inst = p.institution ? getInstitution(p.institution) : undefined;
  const refs: EntityRef[] = [
    ...(p.operator ? [{ kind: 'org' as const, id: p.operator }] : []),
    ...(p.developer ? [{ kind: 'org' as const, id: p.developer }] : []),
    ...(inst ? [{ kind: 'institution' as const, id: inst.slug }] : []),
    ...partyDeals.map((d) => ({ kind: 'deal' as const, id: d.slug })),
    ...opps.map((l) => ({ kind: 'listing' as const, id: l.ref })),
    { kind: 'country', id: p.country },
  ];
  return (
    <>
      <div className="detail-head"><div className="wrap">
        <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Projects', to: '/projects' }, { label: countryShort(p.country), to: `/country/${p.country.toLowerCase()}` }]} />
        <div className="meta" style={{ marginBottom: 8 }}><ProjectStatusTag s={p.status} /><Tag tone="plain">{p.type}</Tag><Tag tone="plain">{p.segment}</Tag><span>Confidence <Conf c={p.confidence} /></span><span className="ref" title="Permanent internal ID">ID {p.id}</span>{p.layer === 'live_pilot' ? <span className="live-note">Live pilot: from web discovery, unverified</span> : <DemoNote text="Fictional project" />}</div>
        <h1>{p.name}</h1>
        <p className="lede">{p.description}</p>
        <div className="facts">
          <div><div className="label">Operator</div><div className="value">{p.operator ? <Link to={`/org/${p.operator}`}>{orgName(p.operator)}</Link> : 'Being sought'}</div></div>
          <div><div className="label">Developer</div><div className="value">{p.developer ? <Link to={`/org/${p.developer}`}>{orgName(p.developer)}</Link> : 'Not disclosed'}</div></div>
          <div><div className="label">Location</div><div className="value">{p.city}, <Link to={`/country/${p.country.toLowerCase()}`}>{countryShort(p.country)}</Link></div></div>
          <div><div className="label">Planned capacity</div><div className="value">{p.capacity ? `${fmtNum(p.capacity)} seats` : 'Not stated'}</div></div>
          <div><div className="label">Opening</div><div className="value">{p.openingYear || 'Not stated'}</div></div>
          <div><div className="label">Investment</div><div className="value">{p.investment ? <>{fmtMoney(p.investment)} ({fmtUsd(p.investment)})<div className="small muted">FX rate as of {fmtDate(p.investment.fxDate)}</div></> : 'Not public'}</div></div>
          <div><div className="label">Curricula</div><div className="value">{p.curricula.join(', ')}</div></div>
        </div>
      </div></div>
      <div className="page"><div className="wrap grid">
        <div className="c8" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {opp && (
            <div className="notice" style={{ borderColor: '#a9d8cf', background: 'var(--accent-soft)' }}>
              <b>Partner sought.</b> This project has a linked opportunity in the marketplace: <Link to={`/opportunities/${opp.ref}`}><b>{opp.title}</b></Link> ({opp.ref}).
            </div>
          )}
          {inst && (
            <div className="notice"><b>Now open.</b> This project was converted to an institution record: <Link to={`/institution/${inst.slug}`}><b>{inst.name}</b></Link>. History is kept.</div>
          )}
          <section className="panel panel-pad">
            <h2 style={{ fontSize: 17, marginBottom: 14 }}>Status history</h2>
            <ol className="timeline">
              {[...p.history].reverse().map((h, i) => (
                <li key={h.date + h.status} className={i === 0 ? 'current' : ''}>
                  <div><b>{h.status}</b></div>
                  <div className="when">{fmtDate(h.date)} · Source: {sources.find((s) => s.id === h.sourceId)?.name}</div>
                </li>
              ))}
            </ol>
            <p className="small muted" style={{ margin: 0 }}>Every status change needs a dated source (FR-PRJ-02).</p>
          </section>
          <div className="panel lead-visual" style={{ minHeight: 240, borderRadius: 6 }}>
            <SiteVisual seed={p.slug} />
            <span className="visual-label">{p.city} · {fmtNum(p.capacity)} seats · {p.openingYear}</span>
            <span className="visual-sub">Illustrative site graphic, not the actual plan</span>
          </div>
          {opps.length > 0 && (<section><h2 style={{ fontSize: 17, marginBottom: 10 }}>Related opportunities</h2><div className="cards">{opps.map((l) => <ListingCard key={l.ref} l={l} />)}</div></section>)}
          {partyDeals.length > 0 && (
            <section>
              <h2 style={{ fontSize: 17, marginBottom: 10 }}>Transactions involving the operator or developer</h2>
              <DealsTable rows={partyDeals} />
            </section>
          )}
          <CorrectionLink page={`/projects/${p.slug}`} />
        </div>
        <aside className="c4" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <LinkedRecords refs={refs} />
          <SideBox title="News about this project"><ArticleList items={news} /></SideBox>
          <SideBox title="Sources"><SourceList ids={p.history.map((h) => h.sourceId)} /></SideBox>
          <AdvisoryPrompt context="school development" />
        </aside>
      </div></div>
    </>
  );
}

function DealsTable({ rows }: { rows: typeof deals }) {
  return (
    <DataTable
      rows={rows} rowKey={(d) => d.slug} initialSort={{ key: 'date', dir: -1 }}
      columns={[
        { key: 'date', label: 'Date', sort: (d) => d.date, render: (d) => <span className="nowrap">{fmtDate(d.date)}</span> },
        { key: 'deal', label: 'Transaction', sort: (d) => d.title, render: (d) => (<><Link to={`/deals/${d.slug}`} className="title">{d.title}</Link><div className="sub">{d.segment} · {countryShort(d.country)}</div></>) },
        { key: 'type', label: 'Type', sort: (d) => d.type, render: (d) => <Tag tone="plain">{d.type}</Tag> },
        { key: 'stake', label: 'Stake', num: true, sort: (d) => d.stake ?? 0, render: (d) => (d.stake ? `${d.stake}%` : '—') },
        { key: 'value', label: 'Value (USD)', num: true, sort: (d) => d.value?.usd ?? -1, render: (d) => (d.value ? <>{fmtUsd(d.value)}<div className="sub">FX {fmtDate(d.value.fxDate)}</div></> : <span className="muted">Undisclosed</span>) },
        { key: 'status', label: 'Status', render: (d) => <StatusTag s={d.status} /> },
      ]}
    />
  );
}

export function DealsIndex() {
  const { region } = useStore();
  const cf = useCountryFilter();
  const [type, setType] = useState('');
  const [segment, setSegment] = useState('');
  const [party, setParty] = useState('');
  const list = filterDeals(deals, { region, country: cf.country, type, segment, party, partyName: orgName });
  const value = list.reduce((s, d) => s + (d.value?.usd ?? 0), 0);
  const active = [
    ...(party ? [{ label: `Party: ${party}`, clear: () => setParty('') }] : []),
    ...(cf.country && !cf.locked ? [{ label: countryShort(cf.country as never), clear: () => cf.setCountry('') }] : []),
    ...(type ? [{ label: type, clear: () => setType('') }] : []),
    ...(segment ? [{ label: segment, clear: () => setSegment('') }] : []),
  ];
  return (
    <div className="page"><div className="wrap">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Deals' }]} />
      <div className="page-head"><div><h1>Transactions database</h1><p>M&amp;A, investments, joint ventures and funding rounds in education. Values appear only where a source states them, with the exchange-rate date for the USD equivalent.</p></div><DemoNote /></div>
      <div className="kpis" style={{ marginBottom: 16 }}>
        <Kpi label="Transactions" value={fmtNum(list.length)} />
        <Kpi label="Disclosed value" value={`USD ${fmtNum(Math.round(value))}m`} note={`${list.filter((d) => d.value).length} of ${list.length} disclosed`} />
        <Kpi label="Acquisitions" value={fmtNum(list.filter((d) => d.type === 'Acquisition').length)} />
        <Kpi label="Minority and growth" value={fmtNum(list.filter((d) => d.type === 'Minority investment' || d.type === 'Funding round').length)} />
      </div>
      <FilterBar active={active} count={`${list.length} transactions`} onClearAll={() => { setParty(''); cf.setCountry(''); setType(''); setSegment(''); }}>
        <label className="grow">Party name<input value={party} onChange={(e) => setParty(e.target.value)} placeholder="Target, acquirer or investor" /></label>
        <CountrySelect value={cf.country} onChange={cf.setCountry} options={cf.options} locked={cf.locked} />
        <label>Deal type<select value={type} onChange={(e) => setType(e.target.value)}><option value="">All</option>{dealTypes.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Sector<select value={segment} onChange={(e) => setSegment(e.target.value)}><option value="">All</option>{sectors.map((s) => <option key={s.slug} value={s.segment}>{s.label}</option>)}</select></label>
      </FilterBar>
      <DealsTable rows={list} />
      <p className="source-line">Full history is free until paid plans launch (R3). Every transaction needs at least one source and editor approval (AC-INT-02.1).</p>
    </div></div>
  );
}

export function DealDetail({ slug }: { slug: string }) {
  const d = findDeal(slug);
  if (!d) return <NotFound what="transaction" />;
  const parties = [d.target, ...d.acquirers];
  const relProjects = projects.filter((p) => parties.some((s) => p.operator === s || p.developer === s));
  const refs: EntityRef[] = [
    ...parties.map((s) => ({ kind: 'org' as const, id: s })),
    ...(d.advisers ?? []).map((s) => ({ kind: 'org' as const, id: s })),
    ...relProjects.map((p) => ({ kind: 'project' as const, id: p.slug })),
    ...relProjects.filter((p) => p.partnerSought).map((p) => ({ kind: 'listing' as const, id: p.partnerSought! })),
    { kind: 'country', id: d.country },
  ];
  const news = articlesMentioning({ kind: 'deal', id: d.slug });
  const target = getOrg(d.target);
  return (
    <>
      <div className="detail-head"><div className="wrap">
        <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Deals', to: '/deals' }]} />
        <div className="meta" style={{ marginBottom: 8 }}><Tag tone="plain">{d.type}</Tag><StatusTag s={d.status} /><Tag tone="plain">{d.segment}</Tag><span>Confidence <Conf c={d.confidence} /></span><span className="ref" title="Permanent internal ID">ID {d.id}</span>{d.layer === 'live_pilot' ? <span className="live-note">Live pilot: from web discovery, unverified</span> : <DemoNote text="Fictional transaction" />}</div>
        <h1>{d.title}</h1>
        <p className="lede">{d.summary}</p>
        <div className="facts">
          <div><div className="label">Date</div><div className="value">{fmtDate(d.date)}</div></div>
          <div><div className="label">Target</div><div className="value"><Link to={`/org/${d.target}`}>{orgName(d.target)}</Link></div></div>
          <div><div className="label">{d.type === 'Funding round' ? 'Lead investor' : d.type === 'Joint venture' ? 'JV partner' : 'Acquirer / investor'}</div><div className="value">{d.acquirers.map((a) => <Link key={a} to={`/org/${a}`}>{orgName(a)}</Link>)}</div></div>
          <div><div className="label">Value</div><div className="value">{d.value ? `${fmtMoney(d.value)}` : 'Undisclosed'}</div></div>
          <div><div className="label">USD equivalent</div><div className="value">{fmtUsd(d.value)}{d.value && <div className="small muted">Rate as of {fmtDate(d.value.fxDate)}</div>}</div></div>
          <div><div className="label">Stake</div><div className="value">{d.stake ? `${d.stake}%` : '—'}</div></div>
          <div><div className="label">Country</div><div className="value"><Link to={`/country/${d.country.toLowerCase()}`}>{countryShort(d.country)}</Link></div></div>
          <div><div className="label">Advisers</div><div className="value">{d.advisers?.length ? d.advisers.map((a) => <Link key={a} to={`/org/${a}`}>{orgName(a)}</Link>) : '—'}</div></div>
        </div>
      </div></div>
      <div className="page"><div className="wrap grid">
        <div className="c8" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {target && (
            <section className="panel panel-pad">
              <h2 style={{ fontSize: 17, marginBottom: 8 }}>About the target</h2>
              <p><Link to={`/org/${target.slug}`}><b>{target.name}</b></Link>: {target.description}</p>
              <div className="chips">{target.keyFacts.map((f) => <Tag key={f.label} tone="plain">{f.label}: {f.value} <Conf c={f.confidence} /></Tag>)}</div>
            </section>
          )}
          {relProjects.length > 0 && (
            <section>
              <h2 style={{ fontSize: 17, marginBottom: 10 }}>Projects of the parties</h2>
              <DataTable rows={relProjects} rowKey={(p) => p.slug} columns={[
                { key: 'n', label: 'Project', render: (p) => <Link to={`/projects/${p.slug}`} className="title">{p.name}</Link> },
                { key: 's', label: 'Status', render: (p) => <ProjectStatusTag s={p.status} /> },
                { key: 'c', label: 'Seats', num: true, render: (p) => fmtNum(p.capacity) },
                { key: 'o', label: 'Opens', num: true, render: (p) => p.openingYear || '—' },
              ]} />
            </section>
          )}
          <p className="small muted">Values are shown in the original currency with a USD equivalent at the deal date (GEO-06). Value fields stay empty unless a source states them.</p>
          <CorrectionLink page={`/deals/${d.slug}`} />
        </div>
        <aside className="c4" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <LinkedRecords refs={refs} />
          <SideBox title="Sources"><SourceList ids={d.sourceIds} /></SideBox>
          <SideBox title="Coverage"><ArticleList items={news} /></SideBox>
          <AdvisoryPrompt context="a transaction" />
        </aside>
      </div></div>
    </>
  );
}
