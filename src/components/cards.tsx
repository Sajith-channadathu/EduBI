'use client';
import { Link } from '@/lib/router';
import { articleHref, countryShort, getOrg } from '@/lib/graph';
import { fmtDate, fmtShortDate } from '@/lib/format';
import { categoryLabels } from '@/data/marketplace';
import type { Article, Listing, Organisation, Requirement } from '@/data/types';
import { Mono, OriginBadge, StatusTag, Tag } from './ui';

export function ListingCard({ l }: { l: Listing }) {
  return (
    <article className="card">
      <div className="row">
        <Tag tone="plain">{categoryLabels[l.category]}</Tag>
        <OriginBadge o={l.origin} />
        {l.status !== 'Live' && <StatusTag s={l.status} />}
      </div>
      <h3><Link to={`/opportunities/${l.ref}`}>{l.title}</Link></h3>
      <dl>
        <dt>Location</dt><dd>{countryShort(l.country)}</dd>
        {l.fields.slice(0, 2).map((f) => (
          <span key={f.label} style={{ display: 'contents' }}><dt>{f.label}</dt><dd>{f.value}</dd></span>
        ))}
      </dl>
      <div className="foot"><span className="ref">{l.ref}</span><span>Posted {fmtShortDate(l.posted)}</span></div>
    </article>
  );
}

export function RequirementCard({ r }: { r: Requirement }) {
  return (
    <article className="card">
      <div className="row"><Tag tone="info">{r.requirementType} requirement</Tag><OriginBadge o={r.origin} /></div>
      <h3><Link to={`/opportunities/requirements/${r.ref}`}>{r.title}</Link></h3>
      <dl>
        <dt>Markets</dt><dd>{r.countries.map(countryShort).join(', ')}</dd>
        <dt>Ticket size</dt><dd>{r.ticketBand}</dd>
        <dt>Deal types</dt><dd>{r.dealTypes.join(', ')}</dd>
      </dl>
      <div className="foot"><span className="ref">{r.ref}</span><span>Posted {fmtShortDate(r.posted)}</span></div>
    </article>
  );
}

export function OrgCard({ o }: { o: Organisation }) {
  return (
    <article className="card org-card">
      <Mono name={o.name} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h3><Link to={`/org/${o.slug}`}>{o.name}</Link></h3>
        <div className="meta">{o.types.join(', ')} · {o.city}, {countryShort(o.country)}</div>
        <p className="small muted" style={{ margin: 0 }}>{o.description}</p>
        <div className="row" style={{ marginTop: 4 }}>
          {o.keyFacts.slice(0, 2).map((f) => <Tag key={f.label} tone="plain">{f.label}: {f.value}</Tag>)}
        </div>
      </div>
    </article>
  );
}

export function InterviewCard({ a }: { a: Article }) {
  const org = a.interviewee ? getOrg(a.interviewee.org) : undefined;
  const initials = a.interviewee?.name.replace(/\(.*\)/, '').split(' ').filter(Boolean).slice(-2).map((w) => w[0]).join('');
  return (
    <article className="card quote-card">
      <span className="kicker">Executive interview</span>
      <blockquote>“{a.interviewee?.quote}”</blockquote>
      <div className="person" style={{ marginTop: 'auto' }}>
        <div className="avatar" aria-hidden>{initials}</div>
        <div className="small">
          <b>{a.interviewee?.name}</b><br />
          <span className="muted">{a.interviewee?.role}, {org ? <Link to={`/org/${org.slug}`}>{org.name}</Link> : a.interviewee?.org}</span>
        </div>
      </div>
      <Link to={articleHref(a.slug)} className="small" ><b style={{ color: 'var(--accent-ink)' }}>Read the interview →</b></Link>
    </article>
  );
}

export function StoryCard({ a }: { a: Article }) {
  return (
    <article className="panel story-card">
      <div className="meta"><span className="kicker">{a.topic}</span><span>{a.countries.map(countryShort).join(', ')}</span></div>
      <h3><Link to={articleHref(a.slug)}>{a.headline}</Link></h3>
      <p>{a.standfirst}</p>
      <div className="meta" style={{ marginTop: 'auto' }}>{fmtDate(a.date)}</div>
    </article>
  );
}
