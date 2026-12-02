'use client';
import { useEffect, useState } from 'react';
import { Link, useRoute } from '@/lib/router';
import { useStore } from '@/lib/store';
import { articleHref, countryGraph, countryShort, getCountry, inRegion, orgName } from '@/lib/graph';
import { fmtDate, fmtNum, fmtUsd } from '@/lib/format';
import { articles } from '@/data/articles';
import { countries } from '@/data/countries';
import { categoryLabels } from '@/data/marketplace';
import { deals, projects } from '@/data/projects-deals';
import { Bars, Conf, Crumbs, DataTable, DemoNote, Kpi, ProjectStatusTag, StatusTag, Tag } from '@/components/ui';
import { ListingCard, OrgCard } from '@/components/cards';
import { AdvisoryPrompt, ArticleList, SideBox } from '@/components/related';
import { NotFound, RegionNote } from './news';

const PIPE = ['Announced', 'Planning approved', 'Under construction', 'Opening announced', 'Delayed'];

export function IntelligenceIndex() {
  const { region } = useStore();
  const { query } = useRoute();
  useEffect(() => {
    if (query.get('view') === 'countries') setTimeout(() => document.getElementById('countries')?.scrollIntoView(), 50);
  }, [query]);
  const intel = articles.filter((a) => a.type === 'intelligence' && inRegion(a.countries, region));
  const pipe = projects.filter((p) => inRegion(p.country, region) && PIPE.includes(p.status));
  const statusRows = PIPE.map((s) => ({ label: s, value: pipe.filter((p) => p.status === s).reduce((n, p) => n + p.capacity, 0), tone: s === 'Delayed' ? undefined : 'accent' as const })).filter((r) => r.value);
  const dealsR = deals.filter((d) => inRegion(d.country, region));
  const byType = ['Acquisition', 'Minority investment', 'Joint venture', 'Funding round'].map((t) => ({ label: t, value: dealsR.filter((d) => d.type === t).length })).filter((r) => r.value);
  const segRows = ['K-12', 'Early years', 'Higher education', 'Vocational'].map((s) => ({ label: s, value: pipe.filter((p) => p.segment === s).reduce((n, p) => n + p.capacity, 0), tone: 'light' as const })).filter((r) => r.value);
  return (
    <div className="page"><div className="wrap">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Intelligence' }]} />
      <div className="page-head"><div><h1>Market intelligence</h1><p>Analysis, country primers and statistics built from the EduBI database. Every figure shows its source and as-of date.</p></div><DemoNote text="Demonstration statistics: fictional" /></div>
      <RegionNote />
      <div className="kpis">
        <Kpi label="Projects in pipeline" value={fmtNum(pipe.length)} note="Announced or later, sourced" />
        <Kpi label="Planned seats" value={fmtNum(pipe.reduce((s, p) => s + p.capacity, 0))} />
        <Kpi label="Transactions 2026" value={fmtNum(dealsR.length)} />
        <Kpi label="Disclosed value" value={`USD ${fmtNum(Math.round(dealsR.reduce((s, d) => s + (d.value?.usd ?? 0), 0)))}m`} />
      </div>
      <div className="grid" style={{ marginTop: 16 }}>
        <div className="c4 panel panel-pad"><h3 style={{ fontSize: 15, marginBottom: 12 }}>Pipeline seats by status</h3><Bars rows={statusRows} /><div className="source-line">Source: EduBI projects tracker (demo), 2 Dec 2026.</div></div>
        <div className="c4 panel panel-pad"><h3 style={{ fontSize: 15, marginBottom: 12 }}>Pipeline seats by segment</h3><Bars rows={segRows} /><div className="source-line">Source: EduBI projects tracker (demo).</div></div>
        <div className="c4 panel panel-pad"><h3 style={{ fontSize: 15, marginBottom: 12 }}>Transactions by type</h3><Bars rows={byType} /><div className="source-line">Source: EduBI transactions database (demo).</div></div>
      </div>
      <div className="grid section">
        <div className="c8">
          <div className="sec-head"><h2>Analysis and country primers</h2></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {intel.map((a) => (
              <article key={a.slug} className="panel" style={{ padding: '16px 18px' }}>
                <div className="meta"><span className="kicker">{a.topic}</span><span>{a.countries.map(countryShort).join(', ')}</span><span>{fmtDate(a.date)}</span><span>{a.readMinutes} min</span></div>
                <h3 className="serif" style={{ fontSize: 21, fontWeight: 600, margin: '4px 0' }}><Link to={articleHref(a.slug)}>{a.headline}</Link></h3>
                <p className="muted" style={{ margin: 0 }}>{a.standfirst}</p>
              </article>
            ))}
            {!intel.length && <div className="empty">No analysis for this market yet.</div>}
          </div>
        </div>
        <aside className="c4" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <SideBox title="Custom research">
            <p className="small muted">Need a feasibility study, market sizing or a competitor scan? Custom research is delivered by Olmec with your consent.</p>
            <Link to="/enquire/advisory" className="btn btn-navy btn-sm">Request research</Link>
          </SideBox>
        </aside>
      </div>
      <section className="section" id="countries">
        <div className="sec-head"><h2>Country intelligence</h2><span className="small muted">Full coverage: UAE and Saudi Arabia. Selected coverage: rest of GCC and Africa.</span></div>
        <div className="cards tight">
          {countries.filter((c) => inRegion(c.iso, region)).map((c) => {
            const g = countryGraph(c.iso);
            return (
              <Link key={c.iso} to={`/country/${c.iso.toLowerCase()}`} className="card">
                <div className="row" style={{ justifyContent: 'space-between' }}><b>{c.name}</b><Tag tone={c.coverage === 'primary' ? 'accent' : 'plain'}>{c.coverage === 'primary' ? 'Full coverage' : 'Selected coverage'}</Tag></div>
                <div className="small muted">{c.region} · {c.currency}</div>
                <div className="small">{g.projects.length} projects · {g.deals.length} deals · {g.listings.length} opportunities</div>
              </Link>
            );
          })}
        </div>
      </section>
    </div></div>
  );
}

export function CountryPage({ iso }: { iso: string }) {
  const c = getCountry(iso);
  const [tab, setTab] = useState<'overview' | 'projects' | 'deals' | 'opps' | 'directory' | 'news'>('overview');
  if (!c) return <NotFound what="country" />;
  const g = countryGraph(c.iso);
  const pipe = g.projects.filter((p) => PIPE.includes(p.status));
  const byYear = [...new Set(pipe.map((p) => p.openingYear))].sort().map((y) => ({ label: String(y), value: pipe.filter((p) => p.openingYear === y).reduce((s, p) => s + p.capacity, 0) }));
  const TABS: [typeof tab, string, number?][] = [['overview', 'Overview'], ['news', 'News', g.articles.length], ['projects', 'Projects', g.projects.length], ['deals', 'Deals', g.deals.length], ['opps', 'Opportunities and tenders', g.listings.length + g.tenders.length + g.requirements.length], ['directory', 'Directory', g.orgs.length + g.institutions.length]];
  return (
    <>
      <div className="detail-head"><div className="wrap">
        <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Intelligence', to: '/intelligence' }, { label: 'Countries', to: '/intelligence?view=countries' }]} />
        <div className="meta" style={{ marginBottom: 8 }}><Tag tone={c.coverage === 'primary' ? 'accent' : 'plain'}>{c.coverage === 'primary' ? 'Full coverage' : 'Selected coverage'}</Tag><Tag tone="plain">{c.region}</Tag><Tag tone="plain">Currency {c.currency}</Tag><DemoNote text="Demonstration statistics" /></div>
        <h1>{c.name}: education market intelligence</h1>
        <p className="lede">{c.summary}</p>
      </div></div>
      <div className="page"><div className="wrap">
        <div className="tabs" role="tablist">
          {TABS.map(([k, label, n]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{label}{n !== undefined ? ` (${n})` : ''}</button>)}
        </div>
        {tab === 'overview' && (
          <div className="grid">
            <div className="c8" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <section>
                <div className="kpis">
                  {c.stats.map((s) => (
                    <div className="kpi" key={s.label}>
                      <div className="label">{s.label}</div>
                      <div className="value">{s.value}</div>
                      <div className="note">{s.source} · {s.asOf} <Conf c={s.confidence} />{s.confidence === 'C' && ' estimate'}</div>
                    </div>
                  ))}
                </div>
                <p className="source-line">Every figure shows its source and as-of date (AC-INT-01.1). Figures are fictional for this prototype.</p>
              </section>
              <section className="panel panel-pad">
                <h2 style={{ fontSize: 17, marginBottom: 8 }}>Regulation and curricula</h2>
                <p>{c.regulatorNote}</p>
                <div className="chips">{c.curricula.map((x) => <Tag key={x} tone="plain">{x}</Tag>)}</div>
              </section>
              <section>
                <div className="sec-head"><h2>Latest deals</h2><button className="more" style={{ border: 0, background: 'none', cursor: 'pointer' }} onClick={() => setTab('deals')}>All deals →</button></div>
                <ul className="rel-list panel" style={{ padding: '4px 16px' }}>
                  {g.deals.slice(0, 4).map((d) => <li key={d.slug}><Link to={`/deals/${d.slug}`}>{d.title}</Link><span className="small muted nowrap">{fmtDate(d.date)}</span></li>)}
                  {!g.deals.length && <li className="muted small">No transactions recorded.</li>}
                </ul>
              </section>
              {g.listings.length > 0 && <section><div className="sec-head"><h2>Open opportunities</h2></div><div className="cards">{g.listings.slice(0, 3).map((l) => <ListingCard key={l.ref} l={l} />)}</div></section>}
            </div>
            <aside className="c4" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <SideBox title="Pipeline seats by opening year">{byYear.length ? <Bars rows={byYear} /> : <p className="small muted">No pipeline projects.</p>}</SideBox>
              <SideBox title="Key operators">
                <ul className="rel-list">{g.orgs.filter((o) => o.types.includes('Operator') || o.types.includes('University')).slice(0, 6).map((o) => <li key={o.slug}><Link to={`/org/${o.slug}`}>{o.name}</Link><span className="small muted">{o.sizeBand}</span></li>)}</ul>
              </SideBox>
              <SideBox title="Latest news"><ArticleList items={g.articles.slice(0, 4)} /></SideBox>
              <AdvisoryPrompt context={`entering ${c.name}`} />
            </aside>
          </div>
        )}
        {tab === 'news' && <div className="panel panel-pad"><ArticleList items={g.articles} /></div>}
        {tab === 'projects' && (
          <DataTable rows={g.projects} rowKey={(p) => p.slug} empty="No projects tracked." columns={[
            { key: 'n', label: 'Project', render: (p) => <><Link to={`/projects/${p.slug}`} className="title">{p.name}</Link><div className="sub">{p.operator ? orgName(p.operator) : 'Operator sought'}</div></> },
            { key: 'c', label: 'City', render: (p) => p.city },
            { key: 's', label: 'Status', render: (p) => <ProjectStatusTag s={p.status} /> },
            { key: 'cap', label: 'Seats', num: true, render: (p) => fmtNum(p.capacity) },
            { key: 'o', label: 'Opens', num: true, render: (p) => p.openingYear },
          ]} />
        )}
        {tab === 'deals' && (
          <DataTable rows={g.deals} rowKey={(d) => d.slug} empty="No transactions recorded." columns={[
            { key: 'd', label: 'Date', render: (d) => <span className="nowrap">{fmtDate(d.date)}</span> },
            { key: 't', label: 'Transaction', render: (d) => <Link to={`/deals/${d.slug}`} className="title">{d.title}</Link> },
            { key: 'ty', label: 'Type', render: (d) => <Tag tone="plain">{d.type}</Tag> },
            { key: 'v', label: 'Value (USD)', num: true, render: (d) => fmtUsd(d.value) },
            { key: 's', label: 'Status', render: (d) => <StatusTag s={d.status} /> },
          ]} />
        )}
        {tab === 'opps' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <section><div className="sec-head"><h2>Opportunities</h2></div>{g.listings.length ? <div className="cards">{g.listings.map((l) => <ListingCard key={l.ref} l={l} />)}</div> : <div className="empty">None listed.</div>}</section>
            <section><div className="sec-head"><h2>Requirements targeting {c.name}</h2></div>
              <ul className="rel-list panel" style={{ padding: '4px 16px' }}>{g.requirements.map((r) => <li key={r.ref}><Link to={`/opportunities/requirements/${r.ref}`}>{r.title}</Link><span className="small muted">{r.ticketBand}</span></li>)}{!g.requirements.length && <li className="muted small">None.</li>}</ul>
            </section>
            <section><div className="sec-head"><h2>Tenders</h2></div>
              <ul className="rel-list panel" style={{ padding: '4px 16px' }}>{g.tenders.map((t) => <li key={t.slug}><Link to={`/opportunities/tenders/${t.slug}`}>{t.title}</Link><StatusTag s={t.status} /></li>)}{!g.tenders.length && <li className="muted small">None.</li>}</ul>
            </section>
            <p className="small muted">Opportunity categories: {Object.values(categoryLabels).slice(0, 5).join(', ')} and more.</p>
          </div>
        )}
        {tab === 'directory' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="cards">{g.orgs.map((o) => <OrgCard key={o.slug} o={o} />)}</div>
            {g.institutions.length > 0 && <ul className="rel-list panel" style={{ padding: '4px 16px' }}>{g.institutions.map((i) => <li key={i.slug}><Link to={`/institution/${i.slug}`}>{i.name}</Link><span className="small muted">{fmtNum(i.capacity)} seats</span></li>)}</ul>}
          </div>
        )}
      </div></div>
    </>
  );
}
