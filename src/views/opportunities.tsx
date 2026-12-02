'use client';
import { findListing, findRequirement, findTender } from '@/lib/repo';
import { Fragment, useState } from 'react';
import { Link } from '@/lib/router';
import { filterListings, filterRequirements, filterTenders, useCountryFilter } from '@/lib/filters';
import { CountrySelect, FilterBar } from '@/components/FilterBar';
import { dealSizeBands, sectors } from '@/data/taxonomy';
import { fmtNum as fmtNumber } from '@/lib/format';
import { useStore } from '@/lib/store';
import { articlesMentioning, countryShort, inRegion } from '@/lib/graph';
import { daysUntil, fmtDate } from '@/lib/format';
import { countries } from '@/lib/repo';
import { categoryLabels, listings, originInfo, requirements, tenders } from '@/lib/repo';
import type { EntityRef, ListingCategory, ListingOrigin } from '@/data/types';
import { Crumbs, DataTable, DemoNote, OriginBadge, StatusTag, Tag } from '@/components/ui';
import { ListingCard, RequirementCard } from '@/components/cards';
import { AdvisoryPrompt, ArticleList, LinkedRecords, SideBox } from '@/components/related';
import { EnquiryForm } from '@/components/Forms';
import { NotFound, RegionNote } from './news';

const CATS = Object.keys(categoryLabels) as ListingCategory[];

function OppTabs({ active }: { active: 'listings' | 'requirements' | 'tenders' }) {
  return (
    <nav className="tabs" aria-label="Opportunity sections">
      <Link to="/opportunities" className={active === 'listings' ? 'on' : ''}>Opportunities ({listings.length})</Link>
      <Link to="/opportunities/requirements" className={active === 'requirements' ? 'on' : ''}>Investor and operator requirements ({requirements.length})</Link>
      <Link to="/opportunities/tenders" className={active === 'tenders' ? 'on' : ''}>Tenders ({tenders.length})</Link>
    </nav>
  );
}

export function OpportunitiesIndex({ category }: { category?: string }) {
  const { region } = useStore();
  const [cat, setCat] = useState<string>(category?.toUpperCase() ?? '');
  const cf = useCountryFilter();
  const [segment, setSegment] = useState('');
  const [origin, setOrigin] = useState('');
  const [status, setStatus] = useState('');
  const [size, setSize] = useState('');
  const [minCap, setMinCap] = useState('');
  const crit = { region, country: cf.country, segment, origin, status, size, minCapacity: Number(minCap) || undefined };
  const list = filterListings(listings, { ...crit, category: cat });
  const countFor = (c: string) => filterListings(listings, { ...crit, category: c }).length;
  const active = [
    ...(cat ? [{ label: categoryLabels[cat as ListingCategory], clear: () => setCat('') }] : []),
    ...(cf.country && !cf.locked ? [{ label: countryShort(cf.country as never), clear: () => cf.setCountry('') }] : []),
    ...(segment ? [{ label: segment, clear: () => setSegment('') }] : []),
    ...(origin ? [{ label: originInfo[origin as ListingOrigin].badge, clear: () => setOrigin('') }] : []),
    ...(status ? [{ label: status, clear: () => setStatus('') }] : []),
    ...(size ? [{ label: dealSizeBands.find((b) => b.id === size)!.label, clear: () => setSize('') }] : []),
    ...(minCap ? [{ label: `Capacity ${fmtNumber(Number(minCap))}+`, clear: () => setMinCap('') }] : []),
  ];
  return (
    <div className="page"><div className="wrap">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Investment opportunities', to: '/opportunities' }, ...(cat ? [{ label: categoryLabels[cat as ListingCategory] }] : [])]} />
      <div className="page-head">
        <div><h1>{cat ? categoryLabels[cat as ListingCategory] : 'Education investment opportunities'}</h1><p>Anonymised listings from owners, developers, governments and advisers. Every listing shows where it came from. Enquiries go to the EduBI team, who route them to the lister.</p></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Link to="/opportunities/submit" className="btn btn-accent">Submit an opportunity</Link><Link to="/opportunities/requirements/submit" className="btn btn-ghost">Post a requirement</Link></div>
      </div>
      <OppTabs active="listings" />
      <div className="chips scroll-row" style={{ marginBottom: 14 }} role="group" aria-label="Categories">
        <button className="chip" aria-pressed={!cat} onClick={() => setCat('')}>All categories</button>
        {CATS.map((c) => <button key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(cat === c ? '' : c)}>{categoryLabels[c]} <span className="muted">({countFor(c)})</span></button>)}
      </div>
      <FilterBar active={active} count={`${list.length} opportunities`} onClearAll={() => { setCat(''); cf.setCountry(''); setSegment(''); setOrigin(''); setStatus(''); setSize(''); setMinCap(''); }}>
        <CountrySelect value={cf.country} onChange={cf.setCountry} options={cf.options} locked={cf.locked} />
        <label>Sector<select value={segment} onChange={(e) => setSegment(e.target.value)}><option value="">All</option>{sectors.map((s) => <option key={s.slug} value={s.segment}>{s.label}</option>)}</select></label>
        <label>Deal size<select value={size} onChange={(e) => setSize(e.target.value)}><option value="">Any</option>{dealSizeBands.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</select></label>
        <label>Min. capacity (seats)<select value={minCap} onChange={(e) => setMinCap(e.target.value)}><option value="">Any</option>{[500, 1000, 1500, 2000].map((n) => <option key={n} value={n}>{fmtNumber(n)}+</option>)}</select></label>
        <label>Origin<select value={origin} onChange={(e) => setOrigin(e.target.value)}><option value="">All</option>{(Object.keys(originInfo) as ListingOrigin[]).map((o) => <option key={o} value={o}>{originInfo[o].badge}</option>)}</select></label>
        <label>Status<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option><option>Live</option><option>Under offer</option></select></label>
      </FilterBar>
      {list.length ? <div className="cards">{list.map((l) => <ListingCard key={l.ref} l={l} />)}</div> : <div className="empty">No opportunities match these filters.</div>}
      <div className="notice small" style={{ marginTop: 20 }}>
        Origin badges: <b>Olmec mandate</b> means Olmec, the platform&apos;s promoter, acts for the owner. <b>Authorised listing</b> means the owner or their adviser confirmed authority. <b>Publicly reported</b> means the source is public. All origins are ordered the same way. Not investment advice or an offer of securities.
      </div>
    </div></div>
  );
}

export function OpportunityDetail({ refId }: { refId: string }) {
  const l = findListing(refId);
  if (!l) return <NotFound what="opportunity" />;
  const refs: EntityRef[] = [...(l.related ?? []), { kind: 'country', id: l.country }];
  const similar = listings.filter((x) => x.ref !== l.ref && (x.category === l.category || x.country === l.country)).slice(0, 3);
  const matching = requirements.filter((r) => r.countries.includes(l.country) && r.segments.includes(l.segment)).slice(0, 3);
  const news = articlesMentioning({ kind: 'listing', id: l.ref });
  return (
    <>
      <div className="detail-head"><div className="wrap">
        <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Opportunities', to: '/opportunities' }, { label: categoryLabels[l.category], to: `/opportunities/category/${l.category.toLowerCase()}` }]} />
        <div className="meta" style={{ marginBottom: 8 }}><Tag tone="plain">{categoryLabels[l.category]}</Tag><OriginBadge o={l.origin} /><StatusTag s={l.status} /><span className="ref">{l.ref}</span><span className="ref" title="Permanent internal ID">ID {l.id}</span><DemoNote text="Fictional listing" /></div>
        <h1>{l.title}</h1>
        <p className="lede">{l.summary}</p>
      </div></div>
      <div className="page"><div className="wrap grid">
        <div className="c8" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <section className="panel panel-pad">
            <h2 style={{ fontSize: 17, marginBottom: 10 }}>Key information</h2>
            <div className="kv">
              <div>Category</div><div>{categoryLabels[l.category]}</div>
              <div>Country</div><div><Link to={`/country/${l.country.toLowerCase()}`}>{countryShort(l.country)}</Link></div>
              <div>Location</div><div>{l.location}</div>
              <div>Segment</div><div>{l.segment}</div>
              <div>Deal type</div><div>{l.dealType}</div>
              {l.fields.map((f) => <Fragment key={f.label}><div>{f.label}</div><div><b>{f.value}</b></div></Fragment>)}
              <div>Listed</div><div>{fmtDate(l.posted)}</div>
              <div>Expires</div><div>{fmtDate(l.expires)}</div>
            </div>
            <h3 style={{ fontSize: 14, margin: '16px 0 8px' }}>Structured data (used by filters and matching)</h3>
            <MetricsTable m={l.metrics} />
            <p className="small muted" style={{ marginTop: 10, marginBottom: 0 }}>Financial figures are shown as bands. Identifying details are released by the lister after an enquiry is qualified.</p>
          </section>
          <OriginBadge o={l.origin} withText />
          {l.sourceUrl && <p className="small">Public source: <span className="ref">{l.sourceUrl}</span> (placeholder link)</p>}
          <section className="panel panel-pad" id="enquire">
            <EnquiryForm type="Listing enquiry" related={l.ref} marketplace title={`Enquire about ${l.ref}`}
              intro={l.origin === 'olmec_mandate' ? 'This enquiry goes to the Olmec deal team, which acts for the owner.' : 'Your enquiry goes to the EduBI team, who qualify it and forward it to the lister.'}
              extra={[
                { name: 'investorType', label: 'Investor or organisation type', type: 'select', options: ['Strategic operator', 'Private equity', 'Family office', 'Developer', 'Government or sovereign', 'Adviser', 'Other'] },
                { name: 'ticket', label: 'Ticket size band', type: 'select', options: ['Under USD 5m', 'USD 5–25m', 'USD 25–100m', 'Over USD 100m', 'Not applicable'] },
              ]}
            />
          </section>
          {similar.length > 0 && <section><h2 style={{ fontSize: 17, marginBottom: 10 }}>Similar opportunities</h2><div className="cards">{similar.map((x) => <ListingCard key={x.ref} l={x} />)}</div></section>}
        </div>
        <aside className="c4" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <LinkedRecords refs={refs} />
          {matching.length > 0 && (
            <SideBox title="Requirements that may match">
              <ul className="rel-list">{matching.map((r) => <li key={r.ref} style={{ display: 'block' }}><Link to={`/opportunities/requirements/${r.ref}`}><b>{r.title}</b></Link><div className="meta">{r.ticketBand}</div></li>)}</ul>
              <p className="small muted" style={{ margin: '8px 0 0' }}>Matching is done manually by the EduBI team in this release.</p>
            </SideBox>
          )}
          {news.length > 0 && <SideBox title="In the news"><ArticleList items={news} /></SideBox>}
          <AdvisoryPrompt context="this opportunity" />
        </aside>
      </div></div>
    </>
  );
}

export function RequirementsIndex() {
  const { region } = useStore();
  const [type, setType] = useState('');
  const [segment, setSegment] = useState('');
  const cf = useCountryFilter();
  const list = filterRequirements(requirements, { region, country: cf.country, type, segment });
  const active = [
    ...(type ? [{ label: type, clear: () => setType('') }] : []),
    ...(segment ? [{ label: segment, clear: () => setSegment('') }] : []),
    ...(cf.country && !cf.locked ? [{ label: countryShort(cf.country as never), clear: () => cf.setCountry('') }] : []),
  ];
  return (
    <div className="page"><div className="wrap">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Opportunities', to: '/opportunities' }, { label: 'Requirements' }]} />
      <div className="page-head">
        <div><h1>Investor and operator requirements</h1><p>What investors, operators, developers and universities are looking for. Published anonymised; names appear only if the party opts in.</p></div>
        <Link to="/opportunities/requirements/submit" className="btn btn-accent">Post a requirement</Link>
      </div>
      <OppTabs active="requirements" />
      <FilterBar active={active} count={`${list.length} requirements`} onClearAll={() => { setType(''); setSegment(''); cf.setCountry(''); }}>
        <label>Requirement type<select value={type} onChange={(e) => setType(e.target.value)}><option value="">All</option>{['Investor', 'Operator', 'Developer', 'University'].map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Sector<select value={segment} onChange={(e) => setSegment(e.target.value)}><option value="">All</option>{sectors.map((s) => <option key={s.slug} value={s.segment}>{s.label}</option>)}</select></label>
        <CountrySelect value={cf.country} onChange={cf.setCountry} options={cf.options} locked={cf.locked} />
      </FilterBar>
      {list.length ? <div className="cards">{list.map((r) => <RequirementCard key={r.ref} r={r} />)}</div> : <div className="empty">No requirements match.</div>}
    </div></div>
  );
}

export function RequirementDetail({ refId }: { refId: string }) {
  const r = findRequirement(refId);
  if (!r) return <NotFound what="requirement" />;
  const matches = listings.filter((l) => r.countries.includes(l.country) && r.segments.includes(l.segment)).slice(0, 4);
  return (
    <>
      <div className="detail-head"><div className="wrap">
        <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Opportunities', to: '/opportunities' }, { label: 'Requirements', to: '/opportunities/requirements' }]} />
        <div className="meta" style={{ marginBottom: 8 }}><Tag tone="info">{r.requirementType} requirement</Tag><OriginBadge o={r.origin} /><span className="ref">{r.ref}</span><span className="ref" title="Permanent internal ID">ID {r.id}</span><DemoNote text="Fictional requirement" /></div>
        <h1>{r.title}</h1>
        <p className="lede">{r.summary}</p>
        <div className="facts">
          <div><div className="label">Markets</div><div className="value">{r.countries.map((c) => countryShort(c)).join(', ')}</div></div>
          <div><div className="label">Segments</div><div className="value">{r.segments.join(', ')}</div></div>
          <div><div className="label">Ticket size</div><div className="value">{r.ticketBand}</div></div>
          <div><div className="label">Deal types</div><div className="value">{r.dealTypes.join(', ')}</div></div>
          <div><div className="label">Posted</div><div className="value">{fmtDate(r.posted)}</div></div>
        </div>
      </div></div>
      <div className="page"><div className="wrap grid">
        <div className="c8" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <OriginBadge o={r.origin} withText />
          <section className="panel panel-pad">
            <EnquiryForm type="Listing enquiry" related={r.ref} marketplace title="Respond to this requirement" intro="Have something that fits? The EduBI team reviews your response and introduces you if there is a match." submitLabel="Send response" />
          </section>
        </div>
        <aside className="c4" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <SideBox title="Opportunities that may fit">
            {matches.length ? <ul className="rel-list">{matches.map((l) => <li key={l.ref} style={{ display: 'block' }}><Link to={`/opportunities/${l.ref}`}><b>{l.title}</b></Link><div className="meta">{categoryLabels[l.category]}</div></li>)}</ul> : <p className="small muted">No current listings match.</p>}
          </SideBox>
          <AdvisoryPrompt context="finding a deal" />
        </aside>
      </div></div>
    </>
  );
}

export function TendersIndex() {
  const { region } = useStore();
  const [status, setStatus] = useState('');
  const cf = useCountryFilter();
  const [cat, setCat] = useState('');
  const cats = [...new Set(tenders.map((t) => t.category))].sort();
  const list = filterTenders(tenders, { region, country: cf.country, status, category: cat });
  const active = [
    ...(status ? [{ label: status, clear: () => setStatus('') }] : []),
    ...(cat ? [{ label: cat, clear: () => setCat('') }] : []),
    ...(cf.country && !cf.locked ? [{ label: countryShort(cf.country as never), clear: () => cf.setCountry('') }] : []),
  ];
  return (
    <div className="page"><div className="wrap">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Opportunities', to: '/opportunities' }, { label: 'Tenders' }]} />
      <div className="page-head"><div><h1>Education tenders</h1><p>Selected education-relevant tenders and PPPs, curated by our editors. This is not a comprehensive list; always check the official notice.</p></div><DemoNote text="Fictional issuers and tenders" /></div>
      <OppTabs active="tenders" />
      <FilterBar active={active} count={`${list.length} tenders`} onClearAll={() => { setStatus(''); setCat(''); cf.setCountry(''); }}>
        <label>Status<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option>{['Open', 'Closing soon', 'Closed', 'Awarded'].map((s) => <option key={s}>{s}</option>)}</select></label>
        <CountrySelect value={cf.country} onChange={cf.setCountry} options={cf.options} locked={cf.locked} />
        <label>Category<select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All</option>{cats.map((s) => <option key={s}>{s}</option>)}</select></label>
      </FilterBar>
      <DataTable rows={list} rowKey={(t) => t.slug} initialSort={{ key: 'deadline', dir: 1 }} columns={[
        { key: 'title', label: 'Tender', sort: (t) => t.title, render: (t) => <><Link to={`/opportunities/tenders/${t.slug}`} className="title">{t.title}</Link><div className="sub">{t.issuer}</div></> },
        { key: 'country', label: 'Country', sort: (t) => t.country, render: (t) => countryShort(t.country) },
        { key: 'cat', label: 'Category', render: (t) => <Tag tone="plain">{t.category}</Tag> },
        { key: 'value', label: 'Est. value', num: true, render: (t) => t.estValue ?? '—' },
        { key: 'deadline', label: 'Deadline', sort: (t) => t.deadline, render: (t) => { const d = daysUntil(t.deadline); return <span className="nowrap">{fmtDate(t.deadline)}{d >= 0 && <div className="sub" style={{ color: d <= 14 ? 'var(--bad)' : undefined }}>{d} days left</div>}</span>; } },
        { key: 'status', label: 'Status', sort: (t) => t.status, render: (t) => <StatusTag s={t.status} /> },
      ]} />
      <p className="source-line">Know of a tender we missed? <Link to="/enquire/submit-news"><b>Submit it</b></Link>.</p>
    </div></div>
  );
}

export function TenderDetail({ slug }: { slug: string }) {
  const t = findTender(slug);
  if (!t) return <NotFound what="tender" />;
  const d = daysUntil(t.deadline);
  const refs: EntityRef[] = [...(t.related ?? []), { kind: 'country', id: t.country }];
  const news = articlesMentioning({ kind: 'tender', id: t.slug });
  return (
    <>
      <div className="detail-head"><div className="wrap">
        <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Opportunities', to: '/opportunities' }, { label: 'Tenders', to: '/opportunities/tenders' }]} />
        <div className="meta" style={{ marginBottom: 8 }}><StatusTag s={t.status} /><Tag tone="plain">{t.category}</Tag><span className="ref" title="Permanent internal ID">ID {t.id}</span><DemoNote text="Fictional tender" /></div>
        <h1>{t.title}</h1>
        <p className="lede">{t.summary}</p>
        <div className="facts">
          <div><div className="label">Issuer</div><div className="value">{t.issuer}</div></div>
          <div><div className="label">Country</div><div className="value"><Link to={`/country/${t.country.toLowerCase()}`}>{countryShort(t.country)}</Link></div></div>
          <div><div className="label">Published</div><div className="value">{fmtDate(t.published)}</div></div>
          <div><div className="label">Deadline</div><div className="value">{fmtDate(t.deadline)}{d >= 0 ? ` (${d} days)` : ''}</div></div>
          <div><div className="label">Estimated value</div><div className="value">{t.estValue ?? 'Not stated'}</div></div>
        </div>
      </div></div>
      <div className="page"><div className="wrap grid">
        <div className="c8" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <SideBox title="Documents">
            <ul className="rel-list">{t.documents.map((doc) => <li key={doc}><span>{doc}</span><span className="small muted">Available from the issuer</span></li>)}</ul>
          </SideBox>
          <div className="notice warn small">Deadlines are confirmed against the official notice by an editor (AC-TND-01.1). Always rely on the issuer&apos;s documents.</div>
          <section className="panel panel-pad">
            <EnquiryForm type="Advisory request" related={`/opportunities/tenders/${t.slug}`} title="Need help preparing a bid?" intro="Consortium building, bid strategy and PPP advisory." disclosure="Advisory requests are referred to Olmec, the platform's promoter. We pass on your details only with your consent." submitLabel="Request bid support" />
          </section>
        </div>
        <aside className="c4" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <LinkedRecords refs={refs} />
          {news.length > 0 && <SideBox title="In the news"><ArticleList items={news} /></SideBox>}
        </aside>
      </div></div>
    </>
  );
}

export function SubmitOpportunity() {
  return (
    <div className="page"><div className="wrap">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Opportunities', to: '/opportunities' }, { label: 'Submit an opportunity' }]} />
      <div className="page-head"><div><h1>Submit an opportunity</h1><p>Our team confirms your authority to list, drafts an anonymised listing with you, and a second person approves it before it goes live for six months.</p></div></div>
      <div className="grid">
        <div className="c8 panel panel-pad">
          <EnquiryForm type="Submit an opportunity" marketplace submitLabel="Submit for review" extra={[
            { name: 'category', label: 'Category', type: 'select', required: true, options: CATS.map((c) => categoryLabels[c]) },
            { name: 'authority', label: 'Your authority', type: 'select', required: true, options: ['I am the owner', 'I am an authorised adviser', 'It is publicly reported (I will share the source)'] },
            { name: 'location', label: 'Location (city, country)' },
            { name: 'size', label: 'Size (capacity, plot or enrolment band)' },
          ]} />
        </div>
        <aside className="c4" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <SideBox title="How it works">
            <ol className="small" style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 6 }}>
              <li>You submit the basics.</li><li>We confirm authority by call or document.</li><li>We draft an anonymised listing using the category template.</li><li>A second reviewer approves; the listing goes live.</li><li>Enquiries reach our inbox; we qualify and forward them to you.</li>
            </ol>
          </SideBox>
          <SideBox title="Free during launch"><p className="small muted" style={{ margin: 0 }}>Listing is free at launch. Paid packages are not part of this prototype.</p></SideBox>
        </aside>
      </div>
    </div></div>
  );
}

export function SubmitRequirement() {
  return (
    <div className="page"><div className="wrap">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Opportunities', to: '/opportunities' }, { label: 'Requirements', to: '/opportunities/requirements' }, { label: 'Post a requirement' }]} />
      <div className="page-head"><div><h1>Post an investor or operator requirement</h1><p>Tell the market what you are looking for. We publish it anonymised and introduce matching owners and developers.</p></div></div>
      <div className="grid">
        <div className="c8 panel panel-pad">
          <EnquiryForm type="Post a requirement" submitLabel="Submit for review" extra={[
            { name: 'reqType', label: 'You are', type: 'select', required: true, options: ['Investor', 'Operator', 'Developer', 'University'] },
            { name: 'ticket', label: 'Ticket size band', type: 'select', options: ['Under USD 5m', 'USD 5–25m', 'USD 25–100m', 'Over USD 100m', 'Not applicable'] },
            { name: 'markets', label: 'Target countries' },
            { name: 'dealTypes', label: 'Deal types (e.g. acquisition, lease, JV)' },
          ]} />
          <label className="check" style={{ marginTop: 12 }}><input type="checkbox" /> Show my organisation&apos;s name on the published requirement (off by default).</label>
        </div>
        <aside className="c4"><SideBox title="Anonymous by default"><p className="small muted" style={{ margin: 0 }}>Published requirements show ticket size, countries, segments and deal types, never your name unless you opt in (AC-MKT-10.1).</p></SideBox></aside>
      </div>
    </div></div>
  );
}

const usdM = (n?: number) => (n === undefined ? undefined : `USD ${n >= 1 ? n.toLocaleString('en-GB') + 'm' : Math.round(n * 1000) + 'k'}`);
const range = (a?: string, b?: string) => (a && b ? (a === b ? a : `${a} – ${b}`) : a ?? b);

/** Numeric and categorical fields behind each listing (ENT-LISTING structured fields). */
function MetricsTable({ m }: { m: import('@/data/types').ListingMetrics }) {
  const rows: [string, string | undefined][] = [
    ['Deal size (USD m)', range(usdM(m.dealSizeUsdMin), usdM(m.dealSizeUsdMax))],
    ['Revenue (USD m)', range(usdM(m.revenueUsdMin), usdM(m.revenueUsdMax))],
    ['EBITDA margin, minimum', m.ebitdaMarginMin !== undefined ? `${m.ebitdaMarginMin}%` : undefined],
    ['Stake offered', range(m.stakeMinPct !== undefined ? `${m.stakeMinPct}%` : undefined, m.stakeMaxPct !== undefined ? `${m.stakeMaxPct}%` : undefined)],
    ['Capacity (seats)', m.capacity?.toLocaleString('en-GB')],
    ['Enrolment', m.enrolment?.toLocaleString('en-GB')],
    ['Plot area (sqm)', m.plotSqm?.toLocaleString('en-GB')],
    ['Built-up area (sqm)', m.builtUpSqm?.toLocaleString('en-GB')],
    ['Target year', m.targetYear?.toString()],
    ['Tenure', m.tenure],
    ['Model', m.model],
  ];
  const shown = rows.filter((r) => r[1]);
  if (!shown.length) return <p className="small muted">No structured metrics recorded.</p>;
  return (
    <table className="data metrics"><tbody>{shown.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td className="num">{v}</td></tr>)}</tbody></table>
  );
}
