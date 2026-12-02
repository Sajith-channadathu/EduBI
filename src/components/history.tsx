'use client';
import { useState } from 'react';
import { Link } from '@/lib/router';
import { articleHref, entityLabel, orgGraph } from '@/lib/graph';
import { fmtDate } from '@/lib/format';
import { fieldVersions, sameEntity, sourceName, valueOn } from '@/lib/repo';
import type { KeyFact } from '@/data/types';
import { Conf, Tag } from './ui';

type Kind = 'Business event' | 'Transaction' | 'Project' | 'Relationship' | 'Coverage';
interface Item { date: string; kind: Kind; text: string; href?: string; source?: string }

/** Organisation business activity timeline: every dated event across the linked records. */
export function ActivityTimeline({ orgSlug }: { orgSlug: string }) {
  const g = orgGraph(orgSlug);
  const me = { kind: 'org' as const, id: orgSlug };
  const items: Item[] = [
    ...g.changes.map((c) => ({ date: c.date, kind: 'Business event' as const, text: `${c.type}: ${c.text}`, source: sourceName(c.sourceId) })),
    ...g.deals.map((d) => ({ date: d.date, kind: 'Transaction' as const, text: d.title, href: `/deals/${d.slug}` })),
    ...g.projects.flatMap((p) => p.history.map((h) => ({ date: h.date, kind: 'Project' as const, text: `${p.name}: ${h.status}`, href: `/projects/${p.slug}`, source: sourceName(h.sourceId) }))),
    ...g.relationships.flatMap((r) => {
      const other = sameEntity(r.from, me) ? r.to : r.from;
      const label = `${r.type} ${entityLabel(other)}`;
      return [
        { date: r.start, kind: 'Relationship' as const, text: `Started: ${label}`, source: sourceName(r.sourceId) },
        ...(r.end ? [{ date: r.end, kind: 'Relationship' as const, text: `Ended: ${label}`, source: sourceName(r.sourceId) }] : []),
      ];
    }),
    ...g.articles.map((a) => ({ date: a.date, kind: 'Coverage' as const, text: a.headline, href: articleHref(a.slug) })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const kinds: Kind[] = ['Business event', 'Transaction', 'Project', 'Relationship', 'Coverage'];
  const [on, setOn] = useState<Kind[]>(kinds);
  const shown = items.filter((i) => on.includes(i.kind));
  return (
    <section className="panel panel-pad">
      <div className="chips" style={{ marginBottom: 14 }}>
        {kinds.map((k) => (
          <button key={k} className="chip" aria-pressed={on.includes(k)} onClick={() => setOn((x) => (x.includes(k) ? x.filter((y) => y !== k) : [...x, k]))}>
            {k} ({items.filter((i) => i.kind === k).length})
          </button>
        ))}
      </div>
      <ol className="timeline">
        {shown.map((i, n) => (
          <li key={n} className={n === 0 ? 'current' : ''}>
            <div><Tag tone={i.kind === 'Transaction' ? 'info' : i.kind === 'Project' ? 'accent' : 'plain'}>{i.kind}</Tag> {i.href ? <Link to={i.href}>{i.text}</Link> : i.text}</div>
            <div className="when">{fmtDate(i.date)}{i.source ? ` · Source: ${i.source}` : ''}</div>
          </li>
        ))}
      </ol>
      {!shown.length && <p className="muted small">Nothing to show.</p>}
      <p className="small muted" style={{ margin: 0 }}>Built from business events, transactions, project status changes, relationships and news coverage (FR-DATA-06).</p>
    </section>
  );
}

/** Field-level provenance and versioned history (FR-DATA-01 to 04, AC-DATA-01.1). */
export function FieldHistoryTable({ entityId, facts }: { entityId: string; facts: Required<KeyFact>[] }) {
  const versions = fieldVersions(entityId);
  const fields = [...new Set([...facts.map((f) => f.field), ...versions.map((v) => v.field)])];
  const [date, setDate] = useState('2025-12-31');
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="panel panel-pad">
        <h3 style={{ fontSize: 15, marginBottom: 8 }}>Current values and provenance</h3>
        <div className="table-wrap">
          <table className="data stack">
            <thead><tr><th>Field</th><th>Value</th><th>Source</th><th>Effective</th><th>Verified</th><th>Verified by</th><th>Conf.</th></tr></thead>
            <tbody>
              {facts.map((f) => (
                <tr key={f.field}>
                  <td data-l="Field">{f.label}</td><td data-l="Value"><b>{f.value}</b></td><td data-l="Source" className="small">{sourceName(f.sourceId)}</td>
                  <td data-l="Effective" className="nowrap small">{fmtDate(f.effectiveDate)}</td><td data-l="Verified" className="nowrap small">{fmtDate(f.verifiedAt)}</td>
                  <td data-l="Verified by" className="small">{f.verifiedBy}</td><td data-l="Conf."><Conf c={f.confidence} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel panel-pad">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 8 }}>
          <h3 style={{ fontSize: 15 }}>Value on a past date</h3>
          <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>Date <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ height: 36 }} /></label>
        </div>
        <ul className="rel-list">
          {fields.filter((f) => versions.some((v) => v.field === f)).map((f) => (
            <li key={f}><span>{facts.find((x) => x.field === f)?.label ?? f}</span><b>{valueOn(entityId, f, date) ?? 'Not recorded'}</b></li>
          ))}
          {!versions.length && <li className="muted small">No versioned fields recorded for this record yet.</li>}
        </ul>
      </section>
      {versions.length > 0 && (
        <section className="panel panel-pad">
          <h3 style={{ fontSize: 15, marginBottom: 8 }}>All versions (never overwritten)</h3>
          <div className="table-wrap">
            <table className="data stack">
              <thead><tr><th>Field</th><th>Value</th><th>Valid from</th><th>Valid to</th><th>Source</th><th>Accepted by</th><th>Conf.</th></tr></thead>
              <tbody>
                {versions.sort((a, b) => a.field.localeCompare(b.field) || b.validFrom.localeCompare(a.validFrom)).map((v, i) => (
                  <tr key={i} style={v.validTo ? { color: 'var(--muted)' } : undefined}>
                    <td data-l="Field">{v.field.replace(/_/g, ' ')}</td><td data-l="Value"><b>{v.value}</b></td>
                    <td data-l="Valid from" className="nowrap small">{fmtDate(v.validFrom)}</td><td data-l="Valid to" className="nowrap small">{v.validTo ? fmtDate(v.validTo) : <Tag tone="good">Current</Tag>}</td>
                    <td data-l="Source" className="small">{sourceName(v.sourceId)}</td><td data-l="Accepted by" className="small">{v.acceptedBy}</td><td data-l="Conf."><Conf c={v.confidence} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
