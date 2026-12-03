'use client';
import { findArticle } from '@/lib/repo';
import { useMemo, useState } from 'react';
import { Link, navigate, useRoute } from '@/lib/router';
import { filterArticles, topicSlug, useCountryFilter } from '@/lib/filters';
import { FilterBar, CountrySelect } from '@/components/FilterBar';
import { sectors } from '@/data/taxonomy';
import { useStore } from '@/lib/store';
import { articleHref, countryShort, getOrg, inRegion, regionLabels } from '@/lib/graph';
import { fmtDate } from '@/lib/format';
import { articles } from '@/lib/repo';
import { countries } from '@/lib/repo';
import type { Article, ArticleType } from '@/data/types';
import { Crumbs, DemoNote, LinkedChips, Tag } from '@/components/ui';
import { AdvisoryPrompt, ArticleList, CorrectionLink, LinkedRecords, SideBox, SourceList } from '@/components/related';
import { InterviewCard } from '@/components/cards';
import { EnquiryForm } from '@/components/Forms';
import { SiteVisual } from '@/components/SiteVisual';

export function RegionNote() {
  const { region, setRegion } = useStore();
  if (region === 'ALL') return null;
  return (
    <div className="notice small" style={{ marginBottom: 12, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
      Market filter is set to <b>{regionLabels[region]}</b>.
      <button className="btn btn-ghost btn-sm" onClick={() => setRegion('ALL')}>Show all markets</button>
    </div>
  );
}

const TYPE_LABEL: Record<ArticleType, string> = { news: 'News', feature: 'Feature', intelligence: 'Market intelligence', interview: 'Interview' };

export function NewsIndex({ topicSlugParam }: { topicSlugParam?: string }) {
  const { query } = useRoute();
  const { region } = useStore();
  const pool = articles.filter((a) => a.type !== 'interview');
  const topics = [...new Set(pool.map((a) => a.topic))].sort();
  const fromSlug = topicSlugParam ? topics.find((t) => topicSlug(t) === topicSlugParam) ?? '' : '';
  const cf = useCountryFilter(query.get('country') ?? '');
  const [segment, setSegment] = useState(query.get('sector') ? sectors.find((s) => s.slug === query.get('sector'))?.segment ?? '' : '');
  const [topic, setTopic] = useState(fromSlug || (query.get('topic') ?? ''));
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  const list = filterArticles(pool, { region, country: cf.country, segment, topic, type, q });
  const active = [
    ...(q ? [{ label: `“${q}”`, clear: () => setQ('') }] : []),
    ...(cf.country && !cf.locked ? [{ label: countryShort(cf.country as never), clear: () => cf.setCountry('') }] : []),
    ...(segment ? [{ label: segment, clear: () => setSegment('') }] : []),
    ...(topic ? [{ label: `Topic: ${topic}`, clear: () => { setTopic(''); if (topicSlugParam) navigate('/news'); } }] : []),
    ...(type ? [{ label: TYPE_LABEL[type as ArticleType], clear: () => setType('') }] : []),
  ];
  return (
    <div className="page"><div className="wrap">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'News', to: topic ? '/news' : undefined }, ...(topic ? [{ label: topic }] : [])]} />
      <div className="page-head">
        <div><h1>{topic ? `${topic}: news` : 'Education business news'}</h1><p>Deals, new schools, regulation and expansion across the GCC and Africa. Every story links to the organisations, projects and deals it mentions.</p></div>
        <DemoNote />
      </div>
      <FilterBar active={active} count={`${list.length} articles`} onClearAll={() => { setQ(''); cf.setCountry(''); setSegment(''); setTopic(''); setType(''); if (topicSlugParam) navigate('/news'); }}>
        <label className="grow">Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Keyword" /></label>
        <CountrySelect value={cf.country} onChange={cf.setCountry} options={cf.options} locked={cf.locked} />
        <label>Sector<select value={segment} onChange={(e) => setSegment(e.target.value)}><option value="">All</option>{sectors.map((s) => <option key={s.slug} value={s.segment}>{s.label}</option>)}</select></label>
        <label>Topic<select value={topic} onChange={(e) => setTopic(e.target.value)}><option value="">All</option>{topics.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Type<select value={type} onChange={(e) => setType(e.target.value)}><option value="">All</option><option value="news">News</option><option value="feature">Feature</option><option value="intelligence">Market intelligence</option></select></label>
      </FilterBar>
      <div className="grid">
        <div className="c8" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {list.map((a) => <ArticleRow key={a.slug} a={a} />)}
          {!list.length && <div className="empty">No articles match these filters.</div>}
        </div>
        <aside className="c4" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <SideBox title="Browse by topic">
            <div className="chips">{topics.map((t) => <Link key={t} to={`/news/topic/${topicSlug(t)}`} className={`chip ${topic === t ? 'chip-on' : ''}`}>{t}</Link>)}</div>
          </SideBox>
          <SideBox title="Have news to share?">
            <p className="small muted">Send us news, a new project, a deal or a tender. Editors verify every submission before publishing.</p>
            <Link to="/enquire/submit-news" className="btn btn-ghost btn-sm">Submit news</Link>
          </SideBox>
        </aside>
      </div>
    </div></div>
  );
}

function ArticleRow({ a }: { a: Article }) {
  return (
    <article className="panel" style={{ padding: '14px 18px', display: 'grid', gap: 6 }}>
      <div className="meta"><span className="kicker">{TYPE_LABEL[a.type]}</span>{a.external && <Tag tone="plain">{a.external.label} · {a.external.publisher}</Tag>}<span>{a.topic}</span><span>{a.countries.map(countryShort).join(', ')}</span><span>{fmtDate(a.date)}</span></div>
      <h2 className="serif" style={{ fontSize: 20, fontWeight: 600 }}><Link to={articleHref(a.slug)}>{a.headline}</Link></h2>
      <p className="muted" style={{ margin: 0 }}>{a.standfirst}</p>
      <LinkedChips refs={a.mentions} limit={4} />
    </article>
  );
}

export function ArticleView({ slug }: { slug: string }) {
  const a = findArticle(slug);
  if (!a) return <NotFound what="article" />;
  if (a.external) return <ExternalArticleView a={a} />;
  const section = a.type === 'interview' ? { label: 'Interviews', to: '/interviews' } : a.type === 'intelligence' ? { label: 'Intelligence', to: '/intelligence' } : { label: 'News', to: '/news' };
  const refs = [...a.mentions, ...a.countries.map((c) => ({ kind: 'country' as const, id: c }))];
  const related = articles.filter((x) => x.slug !== a.slug && x.mentions.some((m) => a.mentions.some((n) => n.kind === m.kind && n.id === m.id))).slice(0, 5);
  const org = a.interviewee ? getOrg(a.interviewee.org) : undefined;
  return (
    <>
      <div className="detail-head"><div className="wrap">
        <Crumbs items={[{ label: 'Home', to: '/' }, section, { label: a.topic, to: a.type === 'interview' ? undefined : `/news/topic/${topicSlug(a.topic)}` }]} />
        <div className="meta" style={{ marginBottom: 8 }}><span className="kicker">{TYPE_LABEL[a.type]}</span>{a.countries.map((c) => <Link key={c} to={`/country/${c.toLowerCase()}`}><Tag tone="plain">{countryShort(c)}</Tag></Link>)}<Tag tone="plain">{a.segment}</Tag><DemoNote text="Demonstration article: fictional" /></div>
        <h1 style={{ maxWidth: 900 }}>{a.headline}</h1>
        <p className="lede">{a.standfirst}</p>
        <div className="meta" style={{ marginTop: 10 }}>By {a.author} · {fmtDate(a.date)} · {a.readMinutes} min read{a.aiAssisted && <Tag tone="info" title="Drafted with AI assistance from allowlisted sources and approved by an editor">AI-assisted, editor-approved</Tag>}</div>
      </div></div>
      <div className="page"><div className="wrap grid">
        <article className="c8">
          {a.type !== 'interview' && (
            <div className="panel lead-visual" style={{ minHeight: 260, marginBottom: 20, borderRadius: 6 }}>
              <SiteVisual seed={a.slug} />
              <span className="visual-sub">Illustration · demonstration content</span>
            </div>
          )}
          {a.interviewee && (
            <div className="panel panel-pad" style={{ marginBottom: 20, display: 'flex', gap: 14, alignItems: 'center' }}>
              <div className="avatar" style={{ width: 56, height: 56, fontSize: 18 }}>{a.interviewee.name.replace(/\(.*\)/, '').trim().split(' ').slice(-2).map((w) => w[0]).join('')}</div>
              <div><b>{a.interviewee.name}</b><div className="small muted">{a.interviewee.role}, {org ? <Link to={`/org/${org.slug}`}>{org.name}</Link> : a.interviewee.org}</div></div>
            </div>
          )}
          {a.interviewee && <blockquote className="serif" style={{ fontSize: 24, lineHeight: 1.3, color: 'var(--navy-900)', borderLeft: '3px solid var(--accent)', margin: '0 0 20px', padding: '4px 0 4px 18px' }}>“{a.interviewee.quote}”</blockquote>}
          <div className="article-body">{a.body.map((p, i) => <p key={i}>{p}</p>)}</div>
          <div className="notice small" style={{ maxWidth: 720 }}>
            This is demonstration content written for the prototype. Organisations, people and figures are fictional.
            {a.aiAssisted && ' In the live product, AI-assisted articles are drafted from allowlisted sources and published only after editor approval.'}
          </div>
          <h3 style={{ fontSize: 15, margin: '20px 0 6px' }}>In this story</h3>
          <LinkedChips refs={refs} />
          <CorrectionLink page={articleHref(a.slug)} />
        </article>
        <aside className="c4" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <LinkedRecords refs={refs} />
          <SideBox title="Sources"><SourceList ids={a.sourceIds} /></SideBox>
          <SideBox title="Related coverage"><ArticleList items={related} empty="No related coverage yet." /></SideBox>
          <AdvisoryPrompt context="this market" />
          <SideBox title="Get the EduBI Weekly"><p className="small muted">News, projects, deals and opportunities every Monday.</p><Link to="/newsletter" className="btn btn-navy btn-sm">Subscribe</Link></SideBox>
        </aside>
      </div></div>
    </>
  );
}

/** Stage 4: a curated external item. Linked and labelled, never reproduced (brief §6). */
function ExternalArticleView({ a }: { a: Article }) {
  const x = a.external!;
  const refs = [...a.mentions.filter((m) => m.kind !== 'country'), ...a.countries.map((c) => ({ kind: 'country' as const, id: c }))];
  const section = a.type === 'interview' ? { label: 'Interviews', to: '/interviews' } : a.type === 'intelligence' ? { label: 'Intelligence', to: '/intelligence' } : { label: 'News', to: '/news' };
  return (
    <>
      <div className="detail-head"><div className="wrap">
        <Crumbs items={[{ label: 'Home', to: '/' }, section, { label: 'Curated from the web' }]} />
        <div className="meta" style={{ marginBottom: 8 }}>
          <Tag tone="accent" title="Content label">{x.label}</Tag>
          {a.countries.map((c) => <Link key={c} to={`/country/${c.toLowerCase()}`}><Tag tone="plain">{countryShort(c)}</Tag></Link>)}<Tag tone="plain">{a.segment}</Tag>
          {a.layer === 'live_pilot' && <span className="live-note">Live pilot: discovered on the web, not yet verified by EduBI</span>}
        </div>
        <h1 style={{ maxWidth: 900 }}>{x.originalHeadline}</h1>
        <div className="meta" style={{ marginTop: 10 }}>Originally published by <b>&nbsp;{x.publisher}&nbsp;</b>{x.author ? ` · ${x.author}` : ''}{x.publishedAt ? ` · ${fmtDate(x.publishedAt)}` : ''} · found by EduBI {fmtDate(x.discoveredAt.slice(0, 10))}</div>
        <p style={{ marginTop: 14 }}><a className="btn btn-accent ext-read" href={x.url} target="_blank" rel="noopener noreferrer nofollow">Read the full story at {x.publisher} ↗</a>{x.paywalled && <span className="small muted" style={{ marginLeft: 10 }}>The publisher may require a subscription.</span>}</p>
      </div></div>
      <div className="page"><div className="wrap grid">
        <article className="c8">
          <div className="ext-box">
            <div className="small muted" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.04em' }}>EduBI brief</div>
            {a.standfirst ? <p style={{ fontSize: 17, margin: '6px 0 10px' }}>{a.standfirst}</p> : <p className="muted" style={{ margin: '6px 0 10px' }}>This publisher allows links only, so we do not summarise the article. Read it at the source.</p>}
            <div><b>Why it matters:</b> {x.whyItMatters}</div>
          </div>
          <div className="notice small" style={{ maxWidth: 720 }}>
            EduBI curates and links to reporting by other publishers. We write our own short summary and never reproduce the article, its images or quotes.
            The summary was drafted with AI from the headline and search snippet and approved by an editor. Records linked below were created or updated from this item after editorial approval{a.layer === 'live_pilot' ? ', and stay marked as unverified until EduBI research confirms them' : ''}.
          </div>
          <h3 style={{ fontSize: 15, margin: '20px 0 6px' }}>Linked intelligence records</h3>
          <LinkedChips refs={refs} />
          <CorrectionLink page={articleHref(a.slug)} />
        </article>
        <aside className="c4" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <LinkedRecords refs={refs} />
          <SideBox title="Source and attribution">
            <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
              <li>Publisher: <a href={x.url} target="_blank" rel="noopener noreferrer nofollow">{x.publisher}</a> ({x.publisherDomain})</li>
              <li>Label: {x.label}</li>
              <li>Verification: {x.verification}</li>
              <li>Images: {x.imageRights === 'none' ? 'not reused (no rights)' : x.imageRights}</li>
              {x.score !== undefined && <li>Editorial score: {x.score}</li>}
              <li>Reference: {x.candidateId}</li>
            </ul>
          </SideBox>
        </aside>
      </div></div>
    </>
  );
}

export function InterviewsIndex() {
  const { region } = useStore();
  const list = articles.filter((a) => a.type === 'interview' && inRegion(a.countries, region));
  return (
    <div className="page"><div className="wrap">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Interviews' }]} />
      <div className="page-head"><div><h1>Executive interviews</h1><p>Operators, investors, developers and university leaders on strategy, expansion and deals.</p></div><DemoNote text="Fictional interviewees" /></div>
      <RegionNote />
      <div className="grid">
        <div className="c8">
          {list.length ? <div className="cards">{list.map((a) => <InterviewCard key={a.slug} a={a} />)}</div> : <div className="empty">No interviews for this market yet.</div>}
        </div>
        <aside className="c4 panel panel-pad">
          <EnquiryForm type="Interview request" compact title="Propose an interview" intro="Senior executives can propose an interview. Our editors decide independently, and interviewees approve their quotes." submitLabel="Send request" />
        </aside>
      </div>
    </div></div>
  );
}

export function NotFound({ what }: { what?: string }) {
  return (
    <div className="page"><div className="wrap">
      <div className="empty">
        <h1 className="serif" style={{ fontSize: 24, color: 'var(--ink)', marginBottom: 8 }}>We couldn&apos;t find that {what ?? 'page'}</h1>
        <p>It may have been renamed. Try the search box at the top.</p>
        <Link to="/" className="btn btn-navy">Go to the homepage</Link>
      </div>
    </div></div>
  );
}
