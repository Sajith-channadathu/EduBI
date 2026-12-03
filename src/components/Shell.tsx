'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, navigate, useRoute } from '@/lib/router';
import { useStore } from '@/lib/store';
import { entityHref, regionLabels, searchAll, searchGrouped } from '@/lib/graph';
import type { Region } from '@/data/types';

const NAV: { label: string; to: string; match: string[]; children?: { label: string; to: string; hint: string }[] }[] = [
  { label: 'News', to: '/news', match: ['news'] },
  { label: 'Projects', to: '/projects', match: ['projects'] },
  { label: 'Deals', to: '/deals', match: ['deals'] },
  {
    label: 'Investment Opportunities', to: '/opportunities', match: ['opportunities'],
    children: [
      { label: 'All opportunities', to: '/opportunities', hint: 'Anonymised listings in 13 categories' },
      { label: 'Investor and operator requirements', to: '/opportunities/requirements', hint: 'Who is looking for what' },
      { label: 'Education tenders', to: '/opportunities/tenders', hint: 'Selected, editor-curated tenders and PPPs' },
      { label: 'Submit an opportunity', to: '/opportunities/submit', hint: 'Admins review before publishing' },
      { label: 'Post a requirement', to: '/opportunities/requirements/submit', hint: 'Published anonymised' },
    ],
  },
  {
    label: 'Intelligence', to: '/intelligence', match: ['intelligence', 'country'],
    children: [
      { label: 'Market intelligence', to: '/intelligence', hint: 'Analysis, primers and statistics' },
      { label: 'UAE country intelligence', to: '/country/ae', hint: 'Full coverage' },
      { label: 'Saudi Arabia country intelligence', to: '/country/sa', hint: 'Full coverage' },
      { label: 'Education Market Monitor', to: '/intelligence/monitor', hint: 'Activity over 7, 30 and 90 days' },
      { label: 'All countries', to: '/intelligence?view=countries', hint: 'GCC and Africa' },
    ],
  },
  {
    label: 'Directory', to: '/directory', match: ['directory', 'org', 'institution', 'sector'],
    children: [
      { label: 'All organisations', to: '/directory', hint: 'Operators, investors, developers, suppliers' },
      { label: 'Education sectors', to: '/sector', hint: 'Browse every sector hub' },
      { label: 'K-12 schools', to: '/sector/k-12', hint: 'Private, international and PPP' },
      { label: 'Higher education', to: '/sector/higher-education', hint: 'Universities and branch campuses' },
      { label: 'SEN and specialist education', to: '/sector/sen-specialist', hint: 'Inclusion, therapy, SEN schools' },
      { label: 'Education services and suppliers', to: '/sector/education-services', hint: 'Transport, FM, fit-out, staffing' },
    ],
  },
  { label: 'Interviews', to: '/interviews', match: ['interviews'] },
  { label: 'Newsletter', to: '/newsletter', match: ['newsletter'] },
];

const REGIONS: Region[] = ['ALL', 'AE', 'SA', 'GCC', 'AFRICA'];

function SearchBox() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const results = searchAll(q);
  const total = q.trim().length >= 2 ? searchGrouped(q).reduce((n, g) => n + g.hits.length, 0) : 0;
  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  return (
    <div className="search" ref={box}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <label htmlFor="global-search" className="sr">Search EduBI</label>
      <input
        id="global-search" type="search" placeholder="Search organisations, projects, deals, opportunities…" value={q} autoComplete="off"
        onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === 'Enter' && q.trim()) { navigate(`/search?q=${encodeURIComponent(q.trim())}`); setOpen(false); setQ(''); } if (e.key === 'Escape') setOpen(false); }}
      />
      {open && q.trim().length >= 2 && (
        <div className="search-results" role="listbox">
          {results.length ? results.map((r) => (
            <Link key={r.ref.kind + r.ref.id} to={entityHref(r.ref)} onClick={() => { setOpen(false); setQ(''); }}>
              <div>{r.label}</div><div className="sub">{r.sub}</div>
            </Link>
          )) : <div style={{ padding: 14 }} className="small muted">No matches in the demonstration data.</div>}
          {results.length > 0 && <Link className="search-all" to={`/search?q=${encodeURIComponent(q.trim())}`} onClick={() => { setOpen(false); setQ(''); }}>See all {total} results, grouped by type →</Link>}
        </div>
      )}
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { region, setRegion } = useStore();
  const { parts } = useRoute();
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [parts.join('/')]);
  const section = parts[0] ?? '';
  return (
    <>
      <div className="utility">
        <div className="wrap">
          <span className="demo-flag"><b>DEMO</b> Interactive prototype. Organisations, people and figures are fictional demonstration data, except items marked “Live pilot”, which link to real published sources.</span>
          <span className="spacer" />
          <div className="regions" role="group" aria-label="Market filter">
            {REGIONS.map((r) => (
              <button key={r} aria-pressed={region === r} onClick={() => setRegion(r)}>{regionLabels[r]}</button>
            ))}
          </div>
          <Link to="/admin">Admin dashboard</Link>
        </div>
      </div>
      <header className="masthead">
        <div className="wrap">
          <Link to="/" className="logo" title="EduBI home">
            <span className="logo-mark">Edu<span>BI</span></span>
            <span className="logo-tag">Education business intelligence<br />GCC and Africa</span>
          </Link>
          <SearchBox />
          <Link to="/enquire" className="btn btn-accent">Submit or enquire</Link>
        </div>
      </header>
      <nav className={`mainnav ${menu ? 'open' : ''}`} aria-label="Main">
        <div className="wrap">
          <button className="navtoggle" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M3 6h18M3 12h18M3 18h18" /></svg>
            Menu
          </button>
          <ul>
            {NAV.map((n) => (
              <li key={n.label}>
                <Link to={n.to} className={`navlink ${n.match.includes(section) ? 'active' : ''}`}>
                  {n.label}{n.children && <span aria-hidden style={{ fontSize: 10, opacity: 0.7 }}>▼</span>}
                </Link>
                {n.children && (
                  <div className="dropdown">
                    {n.children.map((c) => <Link key={c.to} to={c.to}>{c.label}<small>{c.hint}</small></Link>)}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      </nav>
      <main>{children}</main>
      <footer className="site">
        <div className="wrap">
          <div className="cols">
            <div>
              <div className="logo-mark" style={{ color: '#fff' }}>Edu<span style={{ color: '#5fd3c3' }}>BI</span></div>
              <p style={{ marginTop: 8 }}>News, data and opportunities for the business of education in the GCC and Africa. Promoted by Olmec; editorially independent.</p>
              <p className="small">Prototype build for review. Not a live service. Content is fictional demonstration data, except items marked “Live pilot”.</p>
            </div>
            <div><h4>Coverage</h4><ul>
              <li><Link to="/news">News</Link></li><li><Link to="/projects">Projects tracker</Link></li><li><Link to="/deals">Transactions</Link></li><li><Link to="/intelligence">Market intelligence</Link></li><li><Link to="/interviews">Interviews</Link></li>
            </ul></div>
            <div><h4>Opportunities</h4><ul>
              <li><Link to="/opportunities">Investment opportunities</Link></li><li><Link to="/opportunities/requirements">Investor requirements</Link></li><li><Link to="/opportunities/tenders">Tenders</Link></li><li><Link to="/opportunities/submit">Submit an opportunity</Link></li>
            </ul></div>
            <div><h4>Markets</h4><ul>
              <li><Link to="/country/ae">United Arab Emirates</Link></li><li><Link to="/country/sa">Saudi Arabia</Link></li><li><Link to="/intelligence?view=countries">Rest of GCC</Link></li><li><Link to="/intelligence?view=countries">Africa</Link></li>
            </ul></div>
            <div><h4>EduBI</h4><ul>
              <li><Link to="/directory">Directory</Link></li><li><Link to="/newsletter">Newsletter</Link></li><li><Link to="/enquire">Contact and enquiries</Link></li><li><Link to="/enquire/advisory">Advisory assistance</Link></li><li><Link to="/enquire/correction">Corrections</Link></li><li><Link to="/admin">Admin (prototype)</Link></li>
            </ul></div>
          </div>
          <div className="legal">
            <span>© 2026 EduBI (working name). Prototype for internal review.</span>
            <span>Marketplace information is supplied by listers or public sources and is not investment advice or an offer of securities.</span>
          </div>
        </div>
      </footer>
    </>
  );
}
