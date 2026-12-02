'use client';
import type { ReactNode } from 'react';
import { Link } from '@/lib/router';
import { articleHref, entityHref, entityLabel, kindLabels } from '@/lib/graph';
import { fmtDate } from '@/lib/format';
import { sources } from '@/data/countries';
import type { Article, EntityKind, EntityRef } from '@/data/types';

const ORDER: EntityKind[] = ['org', 'institution', 'project', 'deal', 'listing', 'requirement', 'tender', 'country', 'article'];
const PLURAL: Record<EntityKind, string> = {
  org: 'Organisations', institution: 'Institutions', project: 'Projects', deal: 'Transactions', listing: 'Opportunities',
  requirement: 'Requirements', tender: 'Tenders', country: 'Countries', article: 'Articles',
};

/** Groups linked records by type: the "linked intelligence" panel used on every detail page. */
export function LinkedRecords({ refs, title }: { refs: EntityRef[]; title?: string }) {
  const uniq = refs.filter((r, i) => refs.findIndex((x) => x.kind === r.kind && x.id === r.id) === i);
  if (!uniq.length) return null;
  return (
    <section className="panel panel-pad">
      <h3 style={{ fontSize: 15, marginBottom: 4 }}>{title ?? 'Linked records'}</h3>
      <p className="small muted" style={{ marginBottom: 6 }}>Every record below is a page of its own in the shared database.</p>
      {ORDER.filter((k) => uniq.some((r) => r.kind === k)).map((k) => (
        <div key={k} style={{ marginTop: 10 }}>
          <div className="small" style={{ fontWeight: 700, color: 'var(--muted)' }}>{PLURAL[k]}</div>
          <ul className="rel-list">
            {uniq.filter((r) => r.kind === k).map((r) => (
              <li key={r.id}><Link to={entityHref(r)}>{entityLabel(r)}</Link></li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

export function SideBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel panel-pad">
      <h3 style={{ fontSize: 15, marginBottom: 8 }}>{title}</h3>
      {children}
    </section>
  );
}

export function ArticleList({ items, empty }: { items: Article[]; empty?: string }) {
  if (!items.length) return <p className="small muted">{empty ?? 'No coverage yet.'}</p>;
  return (
    <ul className="rel-list">
      {items.map((a) => (
        <li key={a.slug} style={{ display: 'block' }}>
          <Link to={articleHref(a.slug)}><b>{a.headline}</b></Link>
          <div className="meta">{fmtDate(a.date)} · {a.type === 'intelligence' ? 'Analysis' : a.type === 'interview' ? 'Interview' : a.topic}</div>
        </li>
      ))}
    </ul>
  );
}

export function SourceList({ ids }: { ids: string[] }) {
  const list = sources.filter((s) => ids.includes(s.id));
  if (!list.length) return <p className="small muted">EduBI original reporting.</p>;
  return (
    <ul className="rel-list">
      {list.map((s) => (
        <li key={s.id}><span>{s.name}</span><span className="small muted nowrap">{s.type}</span></li>
      ))}
    </ul>
  );
}

export function AdvisoryPrompt({ context }: { context: string }) {
  return (
    <section className="panel panel-pad" style={{ background: 'var(--navy-900)', color: '#fff', borderColor: 'var(--navy-900)' }}>
      <h3 style={{ fontSize: 15, marginBottom: 6 }}>Need professional advice on {context}?</h3>
      <p className="small" style={{ color: '#b9c7da' }}>Feasibility, market entry, transaction and PPP advisory. Requests are referred to Olmec, EduBI&apos;s promoter, only with your consent.</p>
      <Link to="/enquire/advisory" className="btn btn-accent btn-sm">Request advisory assistance</Link>
    </section>
  );
}

export function CorrectionLink({ page }: { page: string }) {
  return (
    <p className="small muted" style={{ marginTop: 12 }}>
      Spotted an error? <Link to={`/enquire/correction?page=${encodeURIComponent(page)}`} className="small"><b style={{ color: 'var(--accent-ink)' }}>Suggest a correction</b></Link>
    </p>
  );
}

export { kindLabels };
