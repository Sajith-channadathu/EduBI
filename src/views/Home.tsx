'use client';
import { useState, type FormEvent } from 'react';
import { Link } from '@/lib/router';
import { useStore } from '@/lib/store';
import { articleHref, countryShort, inRegion, orgName, regionLabels } from '@/lib/graph';
import { fmtDate, fmtShortDate, fmtMoney, fmtNum, daysUntil } from '@/lib/format';
import { articles, countries, deals, listings, organisations, projects, requirements, sectors, tenders } from '@/lib/repo';
import { marketActivity } from '@/lib/monitor';
import { validateEmail } from '@/lib/validation';
import { InterviewCard, ListingCard, OrgCard, StoryCard } from '@/components/cards';
import { Bars, DemoNote, LinkedChips, OriginBadge, ProjectStatusTag, SecHead, StatusTag, Tag } from '@/components/ui';
import { SiteVisual } from '@/components/SiteVisual';

const PIPELINE: string[] = ['Announced', 'Planning approved', 'Under construction', 'Opening announced', 'Delayed'];

/**
 * Homepage (PRD 6.1). Stage 3 hierarchy: news first, then a 30-day market snapshot, opportunities,
 * projects and transactions, requirements and tenders, intelligence, sectors, organisations and
 * interviews. Each block shows 3–5 records with a View all link; phones show fewer (cap-mobile).
 */
export function Home() {
  const { region, addSubscriber } = useStore();
  const [subscribed, setSubscribed] = useState(false);
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [err, setErr] = useState('');
  const r = <T extends { countries?: string[]; country?: string }>(x: T) =>
    inRegion((x.countries ?? [x.country]) as never, region);

  const news = articles.filter((a) => (a.type === 'news' || a.type === 'feature') && r(a)).sort((a, b) => b.date.localeCompare(a.date));
  const lead = news.find((a) => a.featured) ?? news[0];
  const latest = news.filter((a) => a !== lead).slice(0, 5);
  const subs = latest.slice(0, 2);

  const opps = listings.filter((l) => r(l) && l.status !== 'Closed').sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || b.posted.localeCompare(a.posted)).slice(0, 4);
  const prj = projects.filter((p) => r(p) && p.status !== 'Opened').sort((a, b) => (b.history.at(-1)?.date ?? '').localeCompare(a.history.at(-1)?.date ?? '')).slice(0, 5);
  const dls = deals.filter((d) => r(d)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const reqs = requirements.filter((q) => r(q)).sort((a, b) => b.posted.localeCompare(a.posted)).slice(0, 3);
  const tnd = tenders.filter((t) => r(t) && (t.status === 'Open' || t.status === 'Closing soon')).sort((a, b) => a.deadline.localeCompare(b.deadline)).slice(0, 3);
  const intel = articles.filter((a) => a.type === 'intelligence' && r(a)).slice(0, 3);
  const orgs = organisations.filter((o) => o.featured && r(o)).concat(organisations.filter((o) => !o.featured && r(o))).slice(0, 4);
  const interviews = articles.filter((a) => a.type === 'interview' && r(a)).slice(0, 3);

  // Live statistics derived from the shared records.
  const monitor = marketActivity({ days: 30, region });
  const pipeline = projects.filter((p) => r(p) && PIPELINE.includes(p.status));
  const seatsByCountry = countries
    .map((c) => ({ label: countryShort(c.iso), value: pipeline.filter((p) => p.country === c.iso).reduce((s, p) => s + p.capacity, 0), to: `/country/${c.iso.toLowerCase()}` }))
    .filter((x) => x.value > 0).sort((a, b) => b.value - a.value).slice(0, 5);

  const onSubscribe = (e: FormEvent) => {
    e.preventDefault();
    if (!validateEmail(email)) return setErr('Enter a valid work email address.');
    if (!consent) return setErr('Tick the box to agree to receive the newsletter.');
    addSubscriber({ email: email.trim(), markets: region === 'ALL' ? [] : [regionLabels[region]], source: 'Homepage' });
    setSubscribed(true);
  };

  const snapshot: { label: string; kind: 'Project' | 'Transaction' | 'Opportunity' | 'Tender' | 'Requirement' }[] = [
    { label: 'Project updates', kind: 'Project' }, { label: 'Transactions', kind: 'Transaction' }, { label: 'New opportunities', kind: 'Opportunity' },
    { label: 'Tenders published', kind: 'Tender' }, { label: 'New requirements', kind: 'Requirement' },
  ];

  return (
    <div className="page">
      <div className="wrap">
        <div className="meta" style={{ marginBottom: 14, justifyContent: 'space-between' }}>
          <span><b style={{ color: 'var(--ink)' }}>Wednesday 2 December 2026</b> · Showing: {regionLabels[region]}</span>
          <DemoNote />
        </div>

        {/* 1. Lead story and latest news */}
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
                    <LinkedChips refs={lead.mentions} limit={5} />
                  </div>
                </article>
                <div className="sub-feature hide-mobile">{subs.map((a) => <StoryCard key={a.slug} a={a} />)}</div>
              </>
            ) : <div className="empty">No featured stories for this market yet.</div>}
          </section>
          <aside className="c4 panel panel-pad" aria-labelledby="h-latest">
            <SecHead title="Latest news" more="View all news" to="/news" />
            <ul className="newslist cap-mobile">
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

        {/* 2. 30-day market snapshot (from the Market Monitor) */}
        <section className="section" aria-labelledby="h-monitor">
          <SecHead id="h-monitor" title="Market activity, last 30 days" more="Open Market Monitor" to="/intelligence/monitor" />
          <div className="kpis">
            {snapshot.map((k) => (
              <Link key={k.kind} to={`/intelligence/monitor?days=30&kind=${k.kind}`} className="kpi kpi-btn">
                <div className="label">{k.label}</div>
                <div className="value">{fmtNum(monitor.counts[k.kind])}</div>
                <div className="note">{regionLabels[region]}</div>
              </Link>
            ))}
          </div>
        </section>

        {/* 3. Investment opportunities */}
        <section className="section">
          <SecHead title="Investment opportunities" more={`View all ${listings.filter((l) => r(l) && l.status !== 'Closed').length}`} to="/opportunities" />
          {opps.length ? <div className="cards cap-mobile">{opps.map((l) => <ListingCard key={l.ref} l={l} />)}</div> : <div className="empty">No live opportunities for this market.</div>}
        </section>

        {/* 4. Projects and transactions */}
        <div className="grid section">
          <section className="c6 panel panel-pad">
            <SecHead title="Project tracker" more="View all projects" to="/projects" />
            <ul className="rel-list compact-list cap-mobile">
              {prj.map((p) => (
                <li key={p.slug} style={{ display: 'block' }}>
                  <div className="meta" style={{ marginBottom: 2 }}><ProjectStatusTag s={p.status} /><span>{p.segment}</span><span>{p.city}, {countryShort(p.country)}</span></div>
                  <Link to={`/projects/${p.slug}`}><b>{p.name}</b></Link>
                  <div className="meta">{p.operator ? orgName(p.operator) : 'Operator sought'} · {fmtNum(p.capacity)} seats · opens {p.openingYear}</div>
                </li>
              ))}
              {!prj.length && <li className="muted">No projects for this market.</li>}
            </ul>
          </section>
          <section className="c6 panel panel-pad">
            <SecHead title="Transactions" more="View all transactions" to="/deals" />
            <ul className="rel-list compact-list cap-mobile">
              {dls.map((d) => (
                <li key={d.slug} style={{ display: 'block' }}>
                  <div className="meta" style={{ marginBottom: 2 }}><Tag tone="plain">{d.type}</Tag><span>{fmtDate(d.date)}</span><StatusTag s={d.status} /></div>
                  <Link to={`/deals/${d.slug}`}><b>{d.title}</b></Link>
                  <div className="meta">{fmtMoney(d.value)}{d.stake ? ` · ${d.stake}% stake` : ''} · {countryShort(d.country)}</div>
                </li>
              ))}
              {!dls.length && <li className="muted">No transactions for this market.</li>}
            </ul>
          </section>
        </div>

        {/* 5. Requirements and tenders */}
        <div className="grid section">
          <section className="c6 panel panel-pad">
            <SecHead title="Investor and operator requirements" more="View all" to="/opportunities/requirements" />
            <ul className="rel-list compact-list">
              {reqs.map((q) => (
                <li key={q.ref} style={{ display: 'block' }}>
                  <div className="meta" style={{ marginBottom: 2 }}><Tag tone="info">{q.requirementType}</Tag><OriginBadge o={q.origin} /></div>
                  <Link to={`/opportunities/requirements/${q.ref}`}><b>{q.title}</b></Link>
                  <div className="meta">{q.countries.map(countryShort).join(', ')} · {q.ticketBand}</div>
                </li>
              ))}
              {!reqs.length && <li className="muted">No requirements for this market.</li>}
            </ul>
          </section>
          <section className="c6 panel panel-pad">
            <SecHead title="Tenders closing soon" more="View all" to="/opportunities/tenders" />
            <ul className="rel-list compact-list">
              {tnd.map((t) => {
                const d = daysUntil(t.deadline);
                return (
                  <li key={t.slug} style={{ display: 'block' }}>
                    <div className="meta" style={{ marginBottom: 2 }}><StatusTag s={t.status} /><span>{t.category}</span><span>{countryShort(t.country)}</span></div>
                    <Link to={`/opportunities/tenders/${t.slug}`}><b>{t.title}</b></Link>
                    <div className="meta">Deadline {fmtDate(t.deadline)} <b style={{ color: d <= 14 ? 'var(--bad)' : 'var(--ink-2)' }}>({d} days)</b></div>
                  </li>
                );
              })}
              {!tnd.length && <li className="muted">No open tenders for this market.</li>}
            </ul>
          </section>
        </div>

        {/* 6. Intelligence */}
        <section className="section">
          <SecHead title="Market intelligence" more="Intelligence hub" to="/intelligence" />
          <div className="grid">
            <div className="c7 panel panel-pad">
              <ul className="rel-list compact-list">
                {intel.map((a) => (
                  <li key={a.slug} style={{ display: 'block' }}>
                    <Link to={articleHref(a.slug)}><b className="serif" style={{ fontSize: 16 }}>{a.headline}</b></Link>
                    <div className="meta">{a.topic} · {fmtDate(a.date)} · {a.readMinutes} min</div>
                  </li>
                ))}
                {!intel.length && <li className="muted">No analysis for this market yet.</li>}
              </ul>
            </div>
            <div className="c5 panel panel-pad">
              <h3 style={{ fontSize: 15, marginBottom: 12 }}>Planned seats in the pipeline, by country</h3>
              {seatsByCountry.length ? <Bars rows={seatsByCountry} /> : <p className="muted small">No pipeline projects for this market.</p>}
              <div className="source-line">Derived from the projects tracker (demo data). As of 2 Dec 2026.</div>
            </div>
          </div>
        </section>

        {/* 7. Sectors */}
        <section className="section" aria-labelledby="h-sectors">
          <SecHead id="h-sectors" title="Browse by education sector" more="All sectors" to="/sector" />
          <div className="chips scroll-row">
            {sectors.filter((x) => x.active).map((x) => <Link key={x.slug} to={`/sector/${x.slug}`} className="chip">{x.label}</Link>)}
          </div>
        </section>

        {/* 8. Organisations and interviews */}
        <section className="section">
          <SecHead title="Featured organisations" more="View directory" to="/directory" />
          {orgs.length ? <div className="cards cap-mobile">{orgs.map((o) => <OrgCard key={o.slug} o={o} />)}</div> : <div className="empty">No organisations for this market.</div>}
        </section>
        <section className="section">
          <SecHead title="Executive interviews" more="All interviews" to="/interviews" />
          {interviews.length ? <div className="cards cap-mobile">{interviews.map((a) => <InterviewCard key={a.slug} a={a} />)}</div> : <div className="empty">No interviews for this market yet.</div>}
        </section>
      </div>

      {/* 9. Newsletter, submit an opportunity, advisory */}
      <section className="cta-band" aria-label="Get involved">
        <div className="wrap cta-grid">
          <div className="cta" id="newsletter">
            <span className="kicker" style={{ color: '#5fd3c3' }}>Weekly newsletter</span>
            <h3>The EduBI Weekly</h3>
            <p>Top news, new projects, deals, opportunities and selected tenders, every Monday.</p>
            {subscribed ? (
              <p role="status" style={{ color: '#9fe0bf', marginTop: 'auto' }}>✓ Recorded as a pending subscriber with your consent. In the live product you would get a confirmation email (double opt-in). Nothing was sent.</p>
            ) : (
              <form onSubmit={onSubscribe} noValidate>
                <label htmlFor="nl-email" className="sr">Work email</label>
                <input id="nl-email" type="email" placeholder="Work email" value={email} onChange={(e) => { setEmail(e.target.value); setErr(''); }} aria-invalid={!!err} />
                <button className="btn btn-accent" type="submit">Subscribe</button>
                <label className="check" style={{ color: '#cfd8e3', flexBasis: '100%', fontSize: 13 }}><input type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); setErr(''); }} /> I agree to receive the EduBI Weekly and can unsubscribe at any time.</label>
                {err && <div className="field-error" role="alert" style={{ flexBasis: '100%', color: '#ffb4a8' }}>{err}</div>}
              </form>
            )}
          </div>
          <div className="cta">
            <span className="kicker" style={{ color: '#5fd3c3' }}>For owners, developers and advisers</span>
            <h3>Submit an opportunity</h3>
            <p>List a school, a stake, land, a building or a partnership. Our team confirms authority and publishes it anonymised.</p>
            <Link to="/opportunities/submit" className="btn btn-accent">Submit an opportunity</Link>
          </div>
          <div className="cta">
            <span className="kicker" style={{ color: '#5fd3c3' }}>Professional advisory</span>
            <h3>Request advisory assistance</h3>
            <p>Feasibility, market entry, transaction and PPP advisory. Referred to Olmec, the platform&apos;s promoter, only with your consent.</p>
            <Link to="/enquire/advisory" className="btn btn-light">Request assistance</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
