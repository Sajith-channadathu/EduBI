'use client';
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from '@/lib/router';
import { entityHref, entityLabel, kindLabels } from '@/lib/graph';
import { originInfo } from '@/lib/repo';
import type { Confidence, EntityRef, ListingOrigin, ProjectStatus } from '@/data/types';

export function Tag({ children, tone, title }: { children: ReactNode; tone?: 'accent' | 'good' | 'warn' | 'bad' | 'info' | 'plain' | 'navy'; title?: string }) {
  return <span className={`tag ${tone ?? ''}`} title={title}>{children}</span>;
}

const confText: Record<Confidence, string> = {
  A: 'Confidence A: confirmed by the organisation or an official register',
  B: 'Confidence B: reported by a reliable source',
  C: 'Confidence C: single secondary source or estimate',
};
export function Conf({ c }: { c: Confidence }) {
  return <span className={`conf conf-${c}`} title={confText[c]} aria-label={confText[c]}>{c}</span>;
}

export function ProjectStatusTag({ s }: { s: ProjectStatus }) {
  const tone = s === 'Opened' ? 'good' : s === 'Under construction' || s === 'Opening announced' ? 'accent' : s === 'Delayed' || s === 'Cancelled' ? 'bad' : s === 'Planning approved' ? 'info' : 'plain';
  return <Tag tone={tone}>{s}</Tag>;
}

export function StatusTag({ s }: { s: string }) {
  const map: Record<string, 'good' | 'warn' | 'bad' | 'info' | 'accent' | 'plain'> = {
    Completed: 'good', Announced: 'info', 'Pending approval': 'warn', Open: 'good', 'Closing soon': 'warn', Closed: 'plain', Awarded: 'info',
    Live: 'good', 'Under offer': 'warn', New: 'info', Qualified: 'accent', Forwarded: 'good', 'In discussion': 'warn', Spam: 'bad',
  };
  return <Tag tone={map[s] ?? 'plain'}>{s}</Tag>;
}

export function OriginBadge({ o, withText }: { o: ListingOrigin; withText?: boolean }) {
  const info = originInfo[o];
  const tone = o === 'olmec_mandate' ? 'navy' : o === 'publicly_reported' ? 'info' : 'accent';
  if (!withText) return <Tag tone={tone} title={info.explain}>{info.badge}</Tag>;
  return (
    <div className="notice" style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
      <Tag tone={tone}>{info.badge}</Tag>
      <span>{info.explain}</span>
    </div>
  );
}

const MONO_COLOURS = ['#1c3c66', '#0f8b7d', '#3a5a8c', '#24506e', '#4a3f75', '#2f6b5a', '#5b4a2e', '#6b2f3a'];
export function Mono({ name, size }: { name: string; size?: 'lg' }) {
  const initials = name.split(/\s+/).filter((w) => /^[A-Z]/.test(w)).slice(0, 2).map((w) => w[0]).join('');
  const h = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  return <div className={`mono ${size ?? ''}`} style={{ background: MONO_COLOURS[h % MONO_COLOURS.length] }} aria-hidden>{initials}</div>;
}

export function SecHead({ title, more, to, children, id }: { title: string; more?: string; to?: string; children?: ReactNode; id?: string }) {
  return (
    <div className="sec-head">
      <h2 id={id}>{title}</h2>
      {children}
      {more && to && <Link to={to} className="more">{more} →</Link>}
    </div>
  );
}

export function DemoNote({ text }: { text?: string }) {
  return <span className="demo-note">● {text ?? 'Demonstration data: fictional organisations and figures'}</span>;
}

export function Crumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      {items.map((c, i) => (
        <span key={i}>
          {c.to ? <Link to={c.to}>{c.label}</Link> : <span>{c.label}</span>}
          {i < items.length - 1 && <span aria-hidden> / </span>}
        </span>
      ))}
    </nav>
  );
}

export function LinkedChips({ refs, limit }: { refs: EntityRef[]; limit?: number }) {
  const list = limit ? refs.slice(0, limit) : refs;
  return (
    <div className="linked">
      {list.map((r) => (
        <Link key={r.kind + r.id} to={entityHref(r)}>
          <i>{kindLabels[r.kind]}</i> {entityLabel(r)}
        </Link>
      ))}
    </div>
  );
}

export interface Column<T> {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
  sort?: (row: T) => string | number;
  num?: boolean;
  width?: string;
}

/** Compact sortable data table. Stacks into labelled rows on phones. */
export function DataTable<T>({ rows, columns, initialSort, empty, rowKey }: {
  rows: T[]; columns: Column<T>[]; initialSort?: { key: string; dir: 1 | -1 }; empty?: string; rowKey: (r: T) => string;
}) {
  const [sort, setSort] = useState(initialSort);
  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sort) return rows;
    const f = col.sort;
    return [...rows].sort((a, b) => {
      const x = f(a), y = f(b);
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
    });
  }, [rows, columns, sort]);
  if (!rows.length) return <div className="empty">{empty ?? 'No records match these filters.'}</div>;
  return (
    <div className="table-wrap panel">
      <table className="data stack">
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                className={`${c.num ? 'num' : ''} ${c.sort ? 'sortable' : ''}`}
                style={c.width ? { width: c.width } : undefined}
                onClick={c.sort ? () => setSort((s) => ({ key: c.key, dir: s?.key === c.key ? (s.dir === 1 ? -1 : 1) : -1 })) : undefined}
                aria-sort={sort?.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}
              >
                {c.label}{sort?.key === c.key ? (sort.dir === 1 ? ' ↑' : ' ↓') : ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={rowKey(r)}>
              {columns.map((c) => (
                <td key={c.key} className={c.num ? 'num' : ''} data-l={c.label}>{c.render(r)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Bars({ rows, unit, max }: { rows: { label: string; value: number; tone?: 'accent' | 'light'; to?: string }[]; unit?: string; max?: number }) {
  const m = max ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="bars">
      {rows.map((r) => (
        <div className="bar-row" key={r.label}>
          <span>{r.to ? <Link to={r.to}>{r.label}</Link> : r.label}</span>
          <div className="bar-track" role="img" aria-label={`${r.label}: ${r.value.toLocaleString('en-GB')}${unit ?? ''}`}>
            <div className={`bar-fill ${r.tone ?? ''}`} style={{ width: `${(r.value / m) * 100}%` }} />
          </div>
          <span className="num">{r.value.toLocaleString('en-GB')}{unit ?? ''}</span>
        </div>
      ))}
    </div>
  );
}

export function Kpi({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="kpi">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {note && <div className="note">{note}</div>}
    </div>
  );
}
