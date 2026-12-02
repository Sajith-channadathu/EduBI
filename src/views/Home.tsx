'use client';
import { useState, type FormEvent } from 'react';
import { Link } from '@/lib/router';
import { useStore } from '@/lib/store';
import { articleHref, countryShort, inRegion, orgName, regionLabels } from '@/lib/graph';
import { fmtDate, fmtShortDate, fmtMoney, fmtNum, daysUntil } from '@/lib/format';
import { articles } from '@/data/articles';
import { listings, requirements, tenders } from '@/data/marketplace';
import { organisations } from '@/data/organisations';
import { deals, projects } from '@/data/projects-deals';
import { countries } from '@/data/countries';
import { InterviewCard, ListingCard, OrgCard, StoryCard } from '@/components/cards';
import { Bars, DemoNote, Kpi, LinkedChips, OriginBadge, ProjectStatusTag, SecHead, StatusTag, Tag } from '@/components/ui';
import { SiteVisual } from '@/components/SiteVisual';

const PIPELINE: string[] = ['Announced', 'Planning approved', 'Under construction', 'Opening announced', 'Delayed'];

export function Home() {
  const { region, subscribe } = useStore();
  const [subscribed, setSubscribed] = useState(false);
  const r = <T extends { countries?: string[]; country?: string }>(x: T) =>
    inRegion((x.countries ?? [x.country]) as never, region);

  const news = articles.filter((a) => (a.type === 'news' || a.type === 'feature') && r(a)).sort((a, b) => b.date.localeCompare(a.date));
  const featured = news.filter((a) => a.featured);
  const lead = featured[0] ?? news[0];
  const subs = (featured.length > 1 ? featured.slice(1, 3) : news.filter((a) => a !== lead).slice(0, 2));
  const latest = news.filter((a) => a !== lead).slice(0, 8);

  const opps = listings.filter((l) => r(l) && l.status !== 'Closed').sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || b.posted.localeCompare(a.posted)).slice(0, 4);
  const reqs = requirements.filter((q) => r(q)).sort((a, b) => b.posted.localeCompare(a.posted)).slice(0, 5);
  const prj = projects.filter((p) => r(p) && p.status !== 'Opened').sort((a, b) => (b.history.at(-1)?.date ?? '').localeCompare(a.history.at(-1)?.date ?? '')).slice(0, 6);
  const dls = deals.filter((d) => r(d)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const tnd = tenders.filter((t) => r(t) && (t.status === 'Open' || t.status === 'Closing soon')).sort((a, b) => a.deadline.localeCompare(b.deadline)).slice(0, 5);
  const intel = articles.filter((a) => a.type === 'intelligence' && r(a)).slice(0, 4);
  const orgs = organisations.filter((o) => o.featured && r(o)).concat(organisations.filter((o) => !o.featured && r(o))).slice(0, 4);
  const interviews = articles.filter((a) => a.type === 'interview' && r(a)).slice(0, 3);

  // Statistics derived live from the shared records (FR-INT-15 pipeline view).
  const pipeline = projects.filter((p) => r(p) && PIPELINE.includes(p.status));
  const seats = pipeline.reduce((s, p) => s + p.capacity, 0);
  const dealValue = deals.filter((d) => r(d) && d.value).reduce((s, d) => s + (d.value?.usd ?? 0), 0);
  const seatsByCountry = countries
    .map((c) => ({ label: countryShort(c.iso), value: pipeline.filter((p) => p.country === c.iso).reduce((s, p) => s + p.capacity, 0), to: `/country/${c.iso.toLowerCase()}` }))
    .filter((x) => x.value > 0).sort((a, b) => b.value - a.value).slice(0, 7);
  const segs = ['K-12', 'Early years', 'Higher education', 'EdTech', 'Vocational'] as const;
  const dealsBySeg = segs.map((s) => ({ label: s, value: deals.filter((d) => r(d) && d.segment === s).length, tone: 'accent' as const })).filter((x) => x.value > 0);

  const onSubscribe = (e: FormEvent) => { e.preventDefault(); subscribe(); setSubscribed(true); };

  return (
    <div className="page">
      <div className="wrap">
        <div className="meta" style={{ marginBottom: 14, justifyContent: 'space-between' }}>
          <span><b style={{ color: 'var(--ink)' }}>Wednesday 2 December 2026</b> · Showing: {regionLabels[region]}</span>
          <DemoNote />
        </div>

        {/* 1 + 2: Featured news and latest news */}
        <div className="grid">
          <section className="c8" aria-labelledby="h-featured">
            <h2 id="h-featured" className="sr">Featured education business news</h2>
            {lead ? (
              <>
                <article className="panel lead-story">
                  <Link to={articleHref(lead.slug)} className="lead-visual" title={lead.headline}>
                    <SiteVisual seed={lead.slug} />
                    <span className="visual-label">{lead.topic} · {lead.countries.map(countryShort).join(', ')}</span>
                    <span className="visual-sub">Illustration · demonstration content</span>
                  </Link>
                  <div className="lead-body">
                    <div className="meta"><Tag tone="navy">Featured</Tag><span>{fmtDate(lead.date)}</span><span>{lead.readMinutes} min read</span></div>
                    <h2><Link to={articleHref(lead.slug)}>{lead.headline}</Link></h2>
                    <p>{lead.standfirst}</p>
                    <div className="small muted" style={{ marginTop: 4 }}>Linked records</div>
                    <LinkedChips refs={lead.mentions} limit={6} />
                  </div>
                </article>
                <div className="sub-feature">{subs.map((a) => <StoryCard key={a.slug} a={a} />)}</div>
              </>
            ) : <div className="empty">No featured stories for this market yet.</div>}
          </section>
          <aside className="c4 panel panel-pad" aria-labelledby="h-latest">
            <SecHead title="Latest industry news" more="All news" to="/news" />
            <ul className="newslist">
              {latest.map((a) => (
                <li key={a.slug}>
                  <time dateTime={a.date}>{fmtShortDate(a.date)}</time>
                  <div>
                    <Link to={articleHref(a.slug)}>{a.headline}</Link>
                    <div className="meta"><span>{a.countries.map(countryShort).join(', ')}</span><span>{a.topic}</span></div>
                  </div>
                </li>
              ))}
              {!latest.length && <li><span /><span className="muted small">No news for this market yet.</span></li>}
            </ul>
          </aside>
        </div>

        {/* 3: Investment opportunities */}
        <section className="section">
          <SecHead title="Education investment opportunities" more={`All ${listings.length} opportunities`} to="/opportunities" />
          {opps.length ? <div className="cards">{opps.map((l) => <ListingCard key={l.ref} l={l} />)}</div> : <div className="empty">No live opportunities for this market.</div>}
        </section>

        {/* 4 + 7: Requirements and tenders */}
        <div className="grid section">
          <section className="c6 panel panel-pad">
            <SecHead title="Investor and operator requirements" more="All requirements" to="/opportunities/requirements" />
            <ul className="rel-list">
              {reqs.map((q) => (
                <li key={q.ref} style={{ display: 'block' }}>
                  <div className="meta" style={{ marginBottom: 2 }}><Tag tone="info">{q.requirementType}</Tag><OriginBadge o={q.origin} /><span className="ref">{q.ref}</span></div>
                  <Link to={`/opportunities/requirements/${q.ref}`}><b>{q.title}</b></Link>
                  <div className="meta">{q.countries.map(countryShort).join(', ')} · {q.ticketBand} · {q.dealTypes.join(', ')}</div>
                </li>
              ))}
              {!reqs.length && <li className="muted">No requirements for this market.</li>}
            </ul>
          </section>
          <section className="c6 panel panel-pad">
            <SecHead title="Education tenders" more="All tenders" to="/opportunities/tenders" />
            <ul className="rel-list">
              {tnd.map((t) => {
                const d = daysUntil(t.deadline);
                return (
                  <li key={t.slug} style={{ display: 'block' }}>
                    <div className="meta" style={{ marginBottom: 2 }}><StatusTag s={t.status} /><span>{t.category}</span><span>{countryShort(t.country)}</span></div>
                    <Link to={`/opportunities/tenders/${t.slug}`}><b>{t.title}</b></Link>
                    <div className="meta">{t.issuer} · Deadline {fmtDate(t.deadline)} <b style={{ color: d <= 14 ? 'var(--bad)' : 'var(--ink-2)' }}>({d} days)</b></div>
                  </li>
                );
              })}
              {!tnd.length && <li className="muted">No open tenders for this market.</li>}
            </ul>
          </section>
        </div>

        {/* 5 + 6: Projects and transactions */}
        <div className="grid section">
          <section className="c7">
            <SecHead title="New education projects" more="Projects tracker" to="/projects" />
            <div className="table-wrap panel">
              <table className="data stack">
                <thead><tr><th>Project</th><th>Status</th><th className="num">Seats</th><th className="num">Opens</th></tr></thead>
                <tbody>
                  {prj.map((p) => (
                    <tr key={p.slug}>
                      <td data-l="Project">
                        <Link to={`/projects/${p.slug}`} className="title"><b>{p.name}</b></Link>
                        <div className="sub">{p.operator ? orgName(p.operator) : 'Operator sought'} · {p.city}, {countryShort(p.country)}</div>
                      </td>
                      <td data-l="Status"><ProjectStatusTag s={p.status} /></td>
                      <td data-l="Seats" className="num">{fmtNum(p.capacity)}</td>
                      <td data-l="Opens" className="num">{p.openingYear}</td>
                    </tr>
                  ))}
                  {!prj.length && <tr><td colSpan={4} className="muted">No projects for this market.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
          <section className="c5">
            <SecHead title="Recent acquisitions and transactions" more="Transactions database" to="/deals" />
            <div className="panel" style={{ padding: '4px 16px' }}>
              <ul className="rel-list">
                {dls.map((d) => (
                  <li key={d.slug} style={{ display: 'block' }}>
                    <div className="meta" style={{ marginBottom: 2 }}><Tag tone="plain">{d.type}</Tag><span>{fmtDate(d.date)}</span><StatusTag s={d.status} /></div>
                    <Link to={`/deals/${d.slug}`}><b>{d.title}</b></Link>
                    <div className="meta">{fmtMoney(d.value)}{d.stake ? ` · ${d.stake}% stake` : ''} · {countryShort(d.country)}</div>
                  </li>
                ))}
                {!dls.length && <li className="muted">No transactions for this market.</li>}
              </ul>
            </div>
          </section>
        </div>

        {/* 8: Market intelligence and statistics */}
        <section className="section">
          <SecHead title="Market intelligence and statistics" more="Intelligence hub" to="/intelligence" />
          <div className="kpis">
            <Kpi label="Projects in pipeline" value={fmtNum(pipeline.length)} note="Announced or later, with a source" />
            <Kpi label="Seats in pipeline" value={fmtNum(seats)} note="Planned capacity, 2027–2029" />
            <Kpi label="Transactions tracked" value={fmtNum(deals.filter((d) => r(d)).length)} note="2026 to date" />
            <Kpi label="Disclosed deal value" value={`USD ${fmtNum(Math.round(dealValue))}m`} note="Where the source states a value" />
            <Kpi label="Live opportunities" value={fmtNum(listings.filter((l) => r(l) && l.status === 'Live').length)} note={`Plus ${requirements.filter((q) => r(q)).length} requirements`} />
          </div>
          <div className="grid" style={{ marginTop: 16 }}>
            <div className="c4 panel panel-pad">
              <h3 style={{ fontSize: 15, marginBottom: 12 }}>Planned seats by country</h3>
              {seatsByCountry.length ? <Bars rows={seatsByCountry} /> : <p className="muted small">No pipeline projects for this market.</p>}
              <div className="source-line">Source: EduBI projects tracker (demo). As of 2 Dec 2026.</div>
            </div>
            <div className="c3 panel panel-pad">
              <h3 style={{ fontSize: 15, marginBottom: 12 }}>Transactions by segment</h3>
              {dealsBySeg.length ? <Bars rows={dealsBySeg} /> : <p className="muted small">No transactions for this market.</p>}
              <div className="source-line">Source: EduBI transactions database (demo).</div>
            </div>
            <div className="c5 panel panel-pad">
              <h3 style={{ fontSize: 15, marginBottom: 6 }}>Latest analysis</h3>
              <ul className="rel-list">
                {intel.map((a) => (
                  <li key={a.slug} style={{ display: 'block' }}>
                    <Link to={articleHref(a.slug)}><b className="serif" style={{ fontSize: 16 }}>{a.headline}</b></Link>
                    <div className="meta">{a.topic} · {fmtDate(a.date)} · {a.readMinutes} min</div>
                  </li>
                ))}
                {!intel.length && <li className="muted">No analysis for this market yet.</li>}
              </ul>
            </div>
          </div>
        </section>

        {/* 9: Featured organisations */}
        <section className="section">
          <SecHead title="Featured education organisations" more="Directory" to="/directory" />
          <div className="cards">{orgs.map((o) => <OrgCard key={o.slug} o={o} />)}</div>
          {!orgs.length && <div className="empty">No organisations for this market.</div>}
        </section>

        {/* 10: Executive interviews */}
        <section className="section">
          <SecHead title="Executive interviews" more="All interviews" to="/interviews" />
          {interviews.length ? <div className="cards">{interviews.map((a) => <InterviewCard key={a.slug} a={a} />)}</div> : <div className="empty">No interviews for this market yet.</div>}
        </section>
      </div>

      {/* 11–13: Newsletter, submit an opportunity, advisory */}
      <section className="cta-band" aria-label="Get involved">
        <div className="wrap cta-grid">
          <div className="cta" id="newsletter">
            <span className="kicker" style={{ color: '#5fd3c3' }}>Weekly newsletter</span>
            <h3>The EduBI Weekly</h3>
            <p>Top news, new projects, deals, opportunities and selected tenders, every Monday.</p>
            {subscribed ? (
              <p style={{ color: '#9fe0bf', marginTop: 'auto' }}>✓ Thanks. In the live product you would receive a confirmation email (double opt-in). Nothing was sent from this prototype.</p>
            ) : (
              <form onSubmit={onSubscribe}>
                <label htmlFor="nl-email" className="sr">Work email</label>
                <input id="nl-email" type="email" required placeholder="Work email" />
                <button className="btn btn-accent" type="submit">Subscribe</button>
              </form>
            )}
          </div>
          <div className="cta">
            <span className="kicker" style={{ color: '#5fd3c3' }}>For owners, developers and advisers</span>
            <h3>Submit an opportunity</h3>
            <p>List a school for sale, a stake, land, a building, a franchise or a partnership. Our team confirms authority and publishes it anonymised.</p>
            <Link to="/opportunities/submit" className="btn btn-accent">Submit an opportunity</Link>
          </div>
          <div className="cta">
            <span className="kicker" style={{ color: '#5fd3c3' }}>Professional advisory</span>
            <h3>Request advisory assistance</h3>
            <p>Feasibility studies, market entry, transaction and PPP advisory. Referred to Olmec, the platform&apos;s promoter, with your consent.</p>
            <Link to="/enquire/advisory" className="btn btn-light">Request assistance</Link>
          </div>
        </div>
      </section>
    </div>
  );
}

