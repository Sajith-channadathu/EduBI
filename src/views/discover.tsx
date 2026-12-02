'use client';
// Global search results, sector hubs and the Education Market Monitor.
import { useState } from 'react';
import { Link, navigate, useRoute } from '@/lib/router';
import { useStore } from '@/lib/store';
import { articleHref, countryShort, entityHref, inRegion, searchGrouped } from '@/lib/graph';
import { fmtDate, fmtNum } from '@/lib/format';
import { useCountryFilter } from '@/lib/filters';
import { marketActivity, type ActivityKind } from '@/lib/monitor';
import { articles, deals, listings, organisations, projects, requirements, sectors } from '@/lib/repo';
import { pipelineStatuses } from '@/data/taxonomy';
import { Crumbs, DemoNote, Kpi, ProjectStatusTag, Tag } from '@/components/ui';
import { ListingCard, OrgCard } from '@/components/cards';
import { CountrySelect, FilterBar } from '@/components/FilterBar';
import { ArticleList, SideBox } from '@/components/related';
import { NotFound } from './news';

export function SearchPage() {
  const { query } = useRoute();
  const q = query.get('q') ?? '';
  const [text, setText] = useState(q);
  const [only, setOnly] = useState('');
  const groups = searchGrouped(q);
  const total = groups.reduce((s, g) => s + g.hits.length, 0);
  const shown = groups.filter((g) => !only || g.group === only);
  return (
    <div className="page"><div className="wrap">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Search' }]} />
      <div className="page-head"><div><h1>{q ? `Search results for “${q}”` : 'Search EduBI'}</h1><p>{q ? `${total} results across ${groups.length} record types.` : 'Search organisations, institutions, projects, transactions, opportunities, requirements, tenders, news and countries.'}</p></div></div>
      <form className="filters" onSubmit={(e) => { e.preventDefault(); setOnly(''); navigate(`/search?q=${encodeURIComponent(text)}`); }}>
        <label className="grow">Search<input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Riyadh, SEN, PPP, Nakhla" autoFocus /></label>
        <button className="btn btn-accent" type="submit" style={{ alignSelf: 'flex-end' }}>Search</button>
      </form>
      {groups.length > 0 && (
        <div className="chips scroll-row" style={{ marginBottom: 16 }}>
          <button className="chip" aria-pressed={!only} onClick={() => setOnly('')}>All ({total})</button>
          {groups.map((g) => <button key={g.group} className="chip" aria-pressed={only === g.group} onClick={() => setOnly(g.group)}>{g.group} ({g.hits.length})</button>)}
        </div>
      )}
      {q && !groups.length && <div className="empty">No results for “{q}”. Try a company, city, sector or reference number.</div>}
      <div style={{ display: 'grid', gap: 18 }}>
        {shown.map((g) => (
          <section key={g.group} className="panel panel-pad">
            <div className="sec-head" style={{ marginBottom: 6 }}><h2>{g.group}</h2><span className="small muted">{g.hits.length}</span></div>
            <ul className="rel-list">
              {g.hits.map((h) => <li key={h.ref.kind + h.ref.id} style={{ display: 'block' }}><Link to={entityHref(h.ref)}><b>{h.label}</b></Link><div className="meta">{h.sub}</div></li>)}
            </ul>
          </section>
        ))}
      </div>
    </div></div>
  );
}

export function SectorIndex() {
  return (
    <div className="page"><div className="wrap">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Sectors' }]} />
      <div className="page-head"><div><h1>Education sectors</h1><p>Browse news, projects, deals, opportunities and organisations by sector.</p></div></div>
      <div className="cards">
        {sectors.filter((s) => s.active).map((s) => (
          <Link key={s.slug} to={`/sector/${s.slug}`} className="card">
            <h3>{s.label}</h3>
            <p className="small muted" style={{ margin: 0 }}>{s.description}</p>
            <div className="small">{organisations.filter((o) => o.segments.includes(s.segment)).length} organisations · {projects.filter((p) => p.segment === s.segment).length} projects · {listings.filter((l) => l.segment === s.segment).length} opportunities</div>
          </Link>
        ))}
      </div>
    </div></div>
  );
}

export function SectorPage({ slug }: { slug: string }) {
  const { region } = useStore();
  const s = sectors.find((x) => x.slug === slug);
  if (!s) return <NotFound what="sector" />;
  const seg = s.segment;
  const orgs = organisations.filter((o) => o.segments.includes(seg) && inRegion(o.country, region));
  const prj = projects.filter((p) => p.segment === seg && inRegion(p.country, region));
  const dls = deals.filter((d) => d.segment === seg && inRegion(d.country, region)).sort((a, b) => b.date.localeCompare(a.date));
  const opps = listings.filter((l) => l.segment === seg && inRegion(l.country, region));
  const reqs = requirements.filter((r) => r.segments.includes(seg) && inRegion(r.countries, region));
  const news = articles.filter((a) => (a.segment === seg || a.mentions.some((m) => m.kind === 'org' && orgs.some((o) => o.slug === m.id))) && inRegion(a.countries, region)).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <div className="detail-head"><div className="wrap">
        <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Sectors', to: '/sector' }]} />
        <div className="meta" style={{ marginBottom: 8 }}><Tag tone="navy">Sector</Tag>{s.includes.map((x) => <Tag key={x} tone="plain">{x}</Tag>)}</div>
        <h1>{s.label}</h1>
        <p className="lede">{s.description}</p>
        <div className="kpis" style={{ marginTop: 14 }}>
          <Kpi label="Organisations" value={fmtNum(orgs.length)} />
          <Kpi label="Projects" value={fmtNum(prj.length)} note={`${fmtNum(prj.filter((p) => pipelineStatuses.includes(p.status)).reduce((n, p) => n + p.capacity, 0))} seats in pipeline`} />
          <Kpi label="Transactions" value={fmtNum(dls.length)} />
          <Kpi label="Opportunities" value={fmtNum(opps.length)} note={`${reqs.length} requirements`} />
        </div>
      </div></div>
      <div className="page"><div className="wrap grid">
        <div className="c8" style={{ display: 'grid', gap: 20 }}>
          {opps.length > 0 && <section><div className="sec-head"><h2>Opportunities</h2><Link to="/opportunities" className="more">All →</Link></div><div className="cards">{opps.slice(0, 4).map((l) => <ListingCard key={l.ref} l={l} />)}</div></section>}
          <section><div className="sec-head"><h2>Projects</h2><Link to={`/projects?sector=${s.slug}`} className="more">Tracker →</Link></div>
            <ul className="rel-list panel" style={{ padding: '4px 16px' }}>{prj.map((p) => <li key={p.id}><Link to={`/projects/${p.slug}`}>{p.name}</Link><ProjectStatusTag s={p.status} /></li>)}{!prj.length && <li className="muted small">No projects tracked.</li>}</ul>
          </section>
          <section><div className="sec-head"><h2>Transactions</h2><Link to="/deals" className="more">Database →</Link></div>
            <ul className="rel-list panel" style={{ padding: '4px 16px' }}>{dls.map((d) => <li key={d.id}><Link to={`/deals/${d.slug}`}>{d.title}</Link><span className="small muted nowrap">{fmtDate(d.date)}</span></li>)}{!dls.length && <li className="muted small">No transactions recorded.</li>}</ul>
          </section>
          <section><div className="sec-head"><h2>Organisations</h2><Link to={`/directory?sector=${s.slug}`} className="more">Directory →</Link></div><div className="cards">{orgs.slice(0, 4).map((o) => <OrgCard key={o.slug} o={o} />)}</div>{!orgs.length && <div className="empty">No organisations yet.</div>}</section>
        </div>
        <aside className="c4" style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          <SideBox title="Latest coverage"><ArticleList items={news.slice(0, 6)} /></SideBox>
          <SideBox title="Other sectors"><div className="chips">{sectors.filter((x) => x.slug !== s.slug).map((x) => <Link key={x.slug} to={`/sector/${x.slug}`} className="chip">{x.label}</Link>)}</div></SideBox>
        </aside>
      </div></div>
    </>
  );
}

const KIND_TONE: Record<ActivityKind, string> = { Project: '#0f8b7d', Transaction: '#1c3c66', Opportunity: '#8fb3df', Tender: '#b7791f', Requirement: '#7a6aa8' };

export function MarketMonitor() {
  const { region } = useStore();
  const { query } = useRoute();
  const [days, setDays] = useState(Number(query.get('days')) || 30);
  const cf = useCountryFilter();
  const [segment, setSegment] = useState('');
  const [kind, setKind] = useState<ActivityKind | ''>((query.get('kind') as ActivityKind) || '');
  const m = marketActivity({ days, region, country: cf.country, segment });
  const max = Math.max(1, ...m.buckets.map((b) => b.total));
  const feed = m.items.filter((i) => !kind || i.kind === kind);
  const active = [
    ...(cf.country && !cf.locked ? [{ label: countryShort(cf.country as never), clear: () => cf.setCountry('') }] : []),
    ...(segment ? [{ label: segment, clear: () => setSegment('') }] : []),
    ...(kind ? [{ label: kind, clear: () => setKind('') }] : []),
  ];
  return (
    <div className="page"><div className="wrap">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Intelligence', to: '/intelligence' }, { label: 'Market monitor' }]} />
      <div className="page-head">
        <div><h1>Education Market Monitor</h1><p>New projects and status changes, transactions, opportunities, tenders and requirements, calculated live from the EduBI database.</p></div>
        <div className="chips" role="group" aria-label="Time window">{[7, 30, 90].map((d) => <button key={d} className="chip" aria-pressed={days === d} onClick={() => setDays(d)}>Last {d} days</button>)}</div>
      </div>
      <FilterBar active={active} count={`${m.items.length} events · to 2 Dec 2026`} onClearAll={() => { cf.setCountry(''); setSegment(''); setKind(''); }}>
        <CountrySelect value={cf.country} onChange={cf.setCountry} options={cf.options} locked={cf.locked} />
        <label>Sector<select value={segment} onChange={(e) => setSegment(e.target.value)}><option value="">All</option>{sectors.map((s) => <option key={s.slug} value={s.segment}>{s.label}</option>)}</select></label>
        <label>Activity type<select value={kind} onChange={(e) => setKind(e.target.value as ActivityKind)}><option value="">All</option>{m.kinds.map((k) => <option key={k}>{k}</option>)}</select></label>
      </FilterBar>
      <div className="kpis">
        {m.kinds.map((k) => (
          <button key={k} className="kpi kpi-btn" aria-pressed={kind === k} onClick={() => setKind(kind === k ? '' : k)} style={{ borderTop: `3px solid ${KIND_TONE[k]}` }}>
            <div className="label">{k === 'Project' ? 'Project announcements and updates' : k === 'Transaction' ? 'Transactions' : k === 'Opportunity' ? 'New opportunities' : k === 'Tender' ? 'Tenders published' : 'New requirements'}</div>
            <div className="value">{m.counts[k]}</div>
            <div className="note">Last {days} days</div>
          </button>
        ))}
      </div>
      <div className="grid" style={{ marginTop: 16 }}>
        <section className="c8 panel panel-pad">
          <h3 style={{ fontSize: 15, marginBottom: 12 }}>Activity {days <= 7 ? 'by day' : 'by week'}</h3>
          <div className="colchart" role="img" aria-label="Market activity over time">
            {m.buckets.map((b) => (
              <div key={b.label} className="col" title={`${b.label}: ${b.total} events`}>
                <div className="stack-col" style={{ height: `${(b.total / max) * 100}%` }}>
                  {m.kinds.map((k) => b.counts[k] > 0 && <span key={k} style={{ flex: b.counts[k], background: KIND_TONE[k] }} />)}
                </div>
                <div className="col-label">{b.label.slice(3)}/{b.label.slice(0, 2)}</div>
              </div>
            ))}
          </div>
          <div className="legend">{m.kinds.map((k) => <span key={k}><i style={{ background: KIND_TONE[k] }} />{k}</span>)}</div>
          <div className="source-line">Calculated from project status histories, transaction dates, listing and requirement posting dates and tender publication dates in the shared database (demo data).</div>
        </section>
        <section className="c4 panel panel-pad">
          <h3 style={{ fontSize: 15, marginBottom: 8 }}>By country</h3>
          <table className="data"><thead><tr><th>Country</th><th className="num">Events</th><th className="num">Projects</th><th className="num">Deals</th></tr></thead>
            <tbody>{m.byCountry.map((c) => <tr key={c.iso}><td><Link to={`/country/${c.iso.toLowerCase()}`}>{countryShort(c.iso)}</Link></td><td className="num"><b>{c.total}</b></td><td className="num">{c.Project}</td><td className="num">{c.Transaction}</td></tr>)}</tbody>
          </table>
          {!m.byCountry.length && <p className="small muted">No activity in this window.</p>}
        </section>
      </div>
      <section className="section">
        <div className="sec-head"><h2>Activity feed</h2><span className="small muted">{feed.length} events</span></div>
        <div className="panel" style={{ padding: '4px 16px' }}>
          <ul className="rel-list">
            {feed.slice(0, 40).map((i, n) => (
              <li key={n} style={{ display: 'grid', gridTemplateColumns: '84px minmax(0,1fr)', gap: 10 }}>
                <span className="small muted nowrap">{fmtDate(i.date)}</span>
                <span><Tag tone="plain">{i.kind}</Tag> <Link to={i.href}><b>{i.title}</b></Link><div className="meta">{i.detail} · {countryShort(i.country)}{i.segment ? ` · ${i.segment}` : ''}</div></span>
              </li>
            ))}
            {!feed.length && <li className="muted small">No activity matches these filters.</li>}
          </ul>
        </div>
      </section>
      <p className="small muted">Want this as a weekly email? <Link to="/newsletter"><b>Subscribe to the EduBI Weekly</b></Link>. {articles.length ? '' : ''}</p>
    </div></div>
  );
}

export { articleHref };
