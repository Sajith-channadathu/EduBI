'use client';
// Stage 4: the 15 admin sections of the autonomous editorial and market intelligence engine
// (brief §9). Data comes from the latest research cycle; settings and overrides re-rank live
// and are audited in the desk store (lib/engineDesk.ts).
import { Fragment, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Link } from '@/lib/router';
import { fmtDate } from '@/lib/format';
import { ACTOR, allCandidates, allPublishers, computed, cycle, desk } from '@/lib/engineDesk';
import { parseManual } from '@/lib/engine/manual';
import { isDecided, valueOf, type EngineBundle, type EngineItem, type ItemDecision } from '@/lib/engine/apply';
import { BAND_LABEL } from '@/lib/engine/score';
import { COMPONENT_LABELS, SCHEDULE, type Thresholds, type Weights } from '@/lib/engine/config';
import { SLOT_LABEL, SLOTS } from '@/lib/engine/editor';
import type { Band, Candidate, EditorialScore, Permission, Publisher, SlotName } from '@/lib/engine/types';
import { DataTable, Kpi, Tag } from '@/components/ui';

export const ENGINE_SECTIONS: { id: string; label: string; adm: string }[] = [
  { id: 'eng-activity', label: 'Discovery activity', adm: 'Brief §9, §10' },
  { id: 'eng-inbox', label: 'Candidate content inbox', adm: 'Brief §9, §12' },
  { id: 'eng-import', label: 'Manual research import', adm: 'Deployment brief §1' },
  { id: 'eng-featured', label: 'Featured recommendations', adm: 'Brief §5' },
  { id: 'eng-schedule', label: 'Homepage editorial schedule', adm: 'Brief §5, §10' },
  { id: 'eng-scoring', label: 'Editorial scoring', adm: 'Brief §4' },
  { id: 'eng-clusters', label: 'Duplicate event clusters', adm: 'Brief §5' },
  { id: 'eng-entities', label: 'Entity and relationship suggestions', adm: 'Brief §7' },
  { id: 'eng-watchlists', label: 'Intelligence watchlists', adm: 'Brief §8' },
  { id: 'eng-trends', label: 'Emerging trends', adm: 'Brief §9' },
  { id: 'eng-queries', label: 'Search query manager', adm: 'Brief §2' },
  { id: 'eng-providers', label: 'Search provider configuration', adm: 'Brief §1' },
  { id: 'eng-new-sources', label: 'Newly discovered sources', adm: 'Brief §1, §6' },
  { id: 'eng-permissions', label: 'Source permissions and attribution', adm: 'Brief §6' },
  { id: 'eng-history', label: 'Publishing history', adm: 'Brief §9' },
  { id: 'eng-logs', label: 'Agent execution logs', adm: 'Brief §9, §10' },
];

const useDesk = () => { useSyncExternalStore(desk.subscribe, desk.version, desk.version); return { s: desk.get(), c: computed() }; };
const cand = (id: string) => allCandidates().find((c) => c.id === id);
const BAND_TONE: Record<Band, 'good' | 'accent' | 'info' | 'plain' | 'bad'> = { lead: 'good', featured: 'accent', regular: 'info', database: 'plain', reject: 'bad' };
const BandTag = ({ b }: { b?: Band }) => (b ? <Tag tone={BAND_TONE[b]} title={BAND_LABEL[b]}>{b}</Tag> : null);
const CLASS = (k: string) => k.replace(/_/g, ' ');

function Panel({ title, action, children, note }: { title: string; action?: ReactNode; children: ReactNode; note?: string }) {
  return (
    <section className="panel panel-pad">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}><h2 style={{ fontSize: 15 }}>{title}</h2>{action}</div>
      {note && <p className="small muted" style={{ margin: '0 0 10px' }}>{note}</p>}
      {children}
    </section>
  );
}

function CycleBanner() {
  const { s } = useDesk();
  return (
    <div className={`notice small ${s.paused ? 'warn' : ''}`}>
      <b>{cycle.id}</b> · {cycle.slot} cycle on {fmtDate(cycle.asOf)} · provider: {cycle.provider} · summaries: {cycle.classifier === 'claude' ? 'Claude' : 'rules engine (paid APIs disabled until approved)'} · status: {cycle.status.replace('_', ' ')}
      {cycle.note && <> · {cycle.note}</>}
      {s.paused && <> · <b>Automation paused</b>: scheduled cycles skip until resumed.</>}
    </div>
  );
}

export function EngineSection({ id }: { id: string }) {
  return (
    <div className="admin-stack">
      <CycleBanner />
      {id === 'eng-activity' && <Activity />}
      {id === 'eng-inbox' && <Inbox />}
      {id === 'eng-import' && <ManualImport />}
      {id === 'eng-featured' && <Featured />}
      {id === 'eng-schedule' && <Schedule />}
      {id === 'eng-scoring' && <Scoring />}
      {id === 'eng-clusters' && <Clusters />}
      {id === 'eng-entities' && <Entities />}
      {id === 'eng-watchlists' && <Watchlists />}
      {id === 'eng-trends' && <Trends />}
      {id === 'eng-queries' && <Queries />}
      {id === 'eng-providers' && <Providers />}
      {id === 'eng-new-sources' && <Publishers onlyNew />}
      {id === 'eng-permissions' && <Publishers />}
      {id === 'eng-history' && <History />}
      {id === 'eng-logs' && <Logs />}
    </div>
  );
}

// ---------- 1. Discovery activity ----------
function Activity() {
  const { s } = useDesk();
  const u = cycle.usage;
  const newPubs = cycle.publishers.filter((p) => p.status === 'new').length;
  return (
    <>
      <div className="kpis">
        <Kpi label="Queries run" value={String(cycle.queries.length)} note={`${cycle.queries.filter((q) => q.origin === 'follow_up').length} follow-ups, depth ≤ ${cycle.limits.maxDepth}`} />
        <Kpi label="Results discovered" value={String(cycle.executions.reduce((a, e) => a + e.resultCount, 0))} note={`${cycle.candidates.length} candidates after validation`} />
        <Kpi label="Newly discovered publishers" value={String(newPubs)} note="Not on any predefined list" />
        <Kpi label="Featured recommendations" value={String(cycle.placements.filter((p) => p.slot !== 'regular').length)} note="Awaiting editor approval" />
        <Kpi label="Requests used" value={`${u.requests} / ${cycle.limits.maxRequests}`} note={`USD ${(u.estUsd ?? 0).toFixed(2)} of ${cycle.limits.maxUsd} cap · ${u.seconds}s`} />
      </div>
      <div className="grid">
        <div className="c8">
          <Panel title="The 14 steps of this cycle" note="Each scheduled cycle runs the same steps. Nothing is published until an editor approves it.">
            <table className="data"><thead><tr><th>Step</th><th className="num">Count</th><th>Notes</th></tr></thead>
              <tbody>{cycle.steps.map((x) => <tr key={x.step}><td><b>{x.step}.</b> {x.name}</td><td className="num">{x.count}</td><td className="small muted">{x.note}</td></tr>)}</tbody></table>
          </Panel>
        </div>
        <div className="c4">
          <Panel title="Schedule (UAE time)">
            <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{SCHEDULE.map((x) => <li key={x.slot}><b>{x.time}</b> {x.slot} cycle{x.slot === cycle.slot ? ' (latest)' : ''}</li>)}</ul>
            <p className="small muted">Publishing: human approval required. Controlled automation can be enabled per content type later.</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className={`btn btn-sm ${s.paused ? 'btn-accent' : 'btn-ghost'}`} onClick={() => desk.setPaused(!s.paused)}>{s.paused ? 'Resume automation' : 'Pause automation'}</button>
            </div>
          </Panel>
          <Panel title="Limits per cycle">
            <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
              <li>Follow-up depth: {cycle.limits.maxDepth}</li><li>Requests: {cycle.limits.maxRequests}</li><li>Time: {cycle.limits.maxSeconds / 60} minutes</li><li>Spend: USD {cycle.limits.maxUsd}</li><li>Results per query: {cycle.limits.perQueryResults}</li>
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}

// ---------- 2. Candidate inbox and review ----------
function Inbox() {
  const { s, c } = useDesk();
  const [open, setOpen] = useState<string | undefined>();
  const [band, setBand] = useState('');
  const [q, setQ] = useState('');
  const decisionFor = (id: string) => c.rec.decisions.filter((d) => d.candidateId === id && d.slot !== 'newsletter');
  const placed = (id: string) => c.rec.placements.find((p) => p.candidateId === id && p.slot !== 'regular')?.slot;
  const rows = allCandidates().filter((x) => (!band || c.scores.get(x.id)?.band === band) && (!q || `${x.originalHeadline} ${x.id}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (c.scores.get(b.id)?.total ?? 0) - (c.scores.get(a.id)?.total ?? 0));
  const bundle = open ? s.bundles.find((b) => b.candidateId === open) : undefined;
  return (
    <>
      <div className="notice small">Every item found in the cycle, ranked by the current scoring model. Retrieved text is untrusted data: it is cleaned, length-capped and checked for embedded instructions before anything uses it. Open an item to see its scores, then prepare its review bundle to approve it for publication.</div>
      <div className="filters">
        <label>Band<select value={band} onChange={(e) => setBand(e.target.value)}><option value="">All</option>{(['lead', 'featured', 'regular', 'database', 'reject'] as Band[]).map((b) => <option key={b} value={b}>{b}</option>)}</select></label>
        <label className="grow">Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Headline or ID" /></label>
        <span className="small muted" style={{ alignSelf: 'flex-end', paddingBottom: 6 }}>{rows.length} candidates</span>
      </div>
      <div className="table-wrap panel">
        <table className="data wide-table">
          <thead><tr><th>Candidate</th><th>Publisher</th><th>Published / discovered</th><th>Class</th><th className="num">Score</th><th>Recommendation</th></tr></thead>
          <tbody>{rows.map((x) => {
            const sc = c.scores.get(x.id);
            const pub = c.publishers.get(x.publisherId);
            const d = decisionFor(x.id)[0];
            return (
              <Fragment key={x.id}>
                <tr className={open === x.id ? 'row-open' : ''}>
                  <td><button className="linklike" onClick={() => setOpen(open === x.id ? undefined : x.id)} aria-expanded={open === x.id}><b>{x.originalHeadline}</b></button><div className="small muted"><span className="ref">{x.id}</span> · {x.lang.toUpperCase()}{x.clusterId ? ` · cluster ${x.clusterId}${x.representative ? ' (best report)' : ''}` : ''}{x.injectionFlags.length ? ' · ⚠ embedded instructions' : ''}</div></td>
                  <td className="small">{pub?.name}{pub?.status === 'new' && <> <Tag tone="warn">new</Tag></>}</td>
                  <td className="small">{x.publishedAt ? fmtDate(x.publishedAt) : <span className="muted">unknown</span>}{x.dateConfidence === 'inferred' && ' (inferred)'}<div className="muted">found {fmtDate(x.discoveredAt.slice(0, 10))}</div></td>
                  <td className="small">{CLASS(x.primaryClass)}</td>
                  <td className="num"><b>{sc?.total}</b> <BandTag b={sc?.band} /></td>
                  <td className="small">{placed(x.id) ? <Tag tone="accent">{SLOT_LABEL[placed(x.id)!]}</Tag> : d ? <span className="muted">{d.decision === 'rejected' ? 'Rejected' : d.slot === 'regular' ? 'Regular section' : /date unknown/.test(d.reason) ? 'Database only: date unknown' : d.decision === 'demoted' ? 'Not featurable' : 'Database only'}</span> : null}</td>
                </tr>
                {open === x.id && <tr><td colSpan={6}><CandidateDetail x={x} score={sc!} /></td></tr>}
              </Fragment>
            );
          })}</tbody>
        </table>
      </div>
      {bundle && <BundleReview b={bundle} />}
    </>
  );
}

function CandidateDetail({ x, score }: { x: Candidate; score: EditorialScore }) {
  const { s, c } = useDesk();
  const pub = c.publishers.get(x.publisherId);
  const reasons = c.rec.decisions.filter((d) => d.candidateId === x.id);
  const bundle = s.bundles.find((b) => b.candidateId === x.id);
  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="c7">
        <div className="small"><b>Our summary</b> ({x.summaryMethod === 'claude' ? 'Claude' : 'rules engine'}; original words, from the headline and snippet only)</div>
        <p style={{ margin: '4px 0 8px' }}>{x.summary || <i className="muted">Link only: this publisher’s permission does not allow a summary.</i>}</p>
        <div className="small"><b>Why it matters:</b> {x.whyItMatters}</div>
        <div className="small" style={{ marginTop: 6 }}><b>Source:</b> <a href={x.url} target="_blank" rel="noopener noreferrer nofollow">Read at {pub?.name} ↗</a> · label <Tag tone="plain">{x.label}</Tag> · permission {pub?.permission.replace(/_/g, ' ')}{pub?.paywalled ? ' · paywalled (link only, not bypassed)' : ''} · {x.verification}</div>
        <div className="small" style={{ marginTop: 6 }}><b>Classes:</b> {x.classes.map(CLASS).join(', ')} · <b>Countries:</b> {x.countries.join(', ') || '—'} · <b>Sectors:</b> {x.sectors.join(', ')}</div>
        <div className="small"><b>Entities:</b> {x.entities.map((e) => `${e.mention.name}${e.matchedId ? ` → ${e.matchedLabel}` : ' (new)'}`).join('; ') || '—'}</div>
        {x.injectionFlags.length > 0 && <div className="notice warn small" style={{ marginTop: 6 }}>Embedded instructions detected and ignored: {x.injectionFlags.join('; ')}. Held for review.</div>}
        <div className="small" style={{ marginTop: 8 }}><b>Editor-in-chief reasons</b></div>
        <ul className="small" style={{ margin: '2px 0 0', paddingLeft: 18 }}>{reasons.map((r, i) => <li key={i}>{r.decision}{r.slot ? ` (${SLOT_LABEL[r.slot]})` : ''}: {r.reason}</li>)}</ul>
      </div>
      <div className="c5">
        <ScoreBreakdown score={score} />
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
          <button className="btn btn-accent btn-sm" onClick={() => desk.propose(x.id)} disabled={!!bundle}>{bundle ? 'Bundle prepared below' : 'Prepare review bundle'}</button>
          <button className="btn btn-ghost btn-sm" onClick={() => desk.boost(x.id, 5)}>Rank +5</button>
          <button className="btn btn-ghost btn-sm" onClick={() => desk.boost(x.id, -5)}>Rank −5</button>
          <select className="btn btn-ghost btn-sm" aria-label="Pin to slot" value="" onChange={(e) => e.target.value && desk.pin(e.target.value as SlotName, x.id)}>
            <option value="">Pin to…</option>{SLOTS.map((sl) => <option key={sl.slot} value={sl.slot}>{sl.label}</option>)}
          </select>
          <button className="btn btn-ghost btn-sm" onClick={() => desk.demote(x.id)}>Demote</button>
          <button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} onClick={() => desk.reject(x.id)}>Reject</button>
          {(s.overrides.boosted[x.id] || s.overrides.rejected.includes(x.id) || s.overrides.demoted.includes(x.id) || Object.values(s.overrides.pinned).includes(x.id)) && <button className="btn btn-ghost btn-sm" onClick={() => desk.clearOverrides(x.id)}>Clear overrides</button>}
        </div>
      </div>
    </div>
  );
}

function ScoreBreakdown({ score }: { score: EditorialScore }) {
  return (
    <table className="data">
      <thead><tr><th>Component</th><th className="num">Score</th><th className="num">Weight</th></tr></thead>
      <tbody>
        {score.components.map((k) => (
          <tr key={k.component}><td className="small"><b>{COMPONENT_LABELS[k.component]}</b><div className="muted">{k.explanation}</div></td><td className="num">{k.score}</td><td className="num">{k.weight}</td></tr>
        ))}
        <tr><td><b>Total</b></td><td className="num"><b>{score.total}</b></td><td><BandTag b={score.band} /></td></tr>
      </tbody>
    </table>
  );
}

const KIND_LABEL: Record<EngineItem['kind'], string> = {
  article: 'Curated article', entityMatch: 'Entity match', newEntity: 'New organisation', project: 'New project', deal: 'New transaction',
  relationship: 'Relationship', orgField: 'Profile update', changeEvent: 'Timeline event', watchlist: 'Watchlist event', hypothesis: 'Hypothesis (unconfirmed)',
};

function BundleReview({ b }: { b: EngineBundle }) {
  const applied = b.status === 'Applied';
  const pending = b.items.filter((i) => !b.decisions[i.id] || b.decisions[i.id] === 'pending');
  return (
    <section className="panel panel-pad" id="bundle" style={{ borderColor: 'var(--accent)' }}>
      <div className="meta"><span className="ref">{b.id}</span><Tag tone="plain">AI editor-in-chief</Tag><span>Score {b.score} ({b.band})</span>{applied ? <Tag tone="good">Applied</Tag> : <Tag tone="warn">Awaiting review</Tag>}</div>
      <h2 style={{ fontSize: 17, margin: '6px 0 2px' }}>Review: one discovered article, {b.items.length} proposed changes</h2>
      <div className="small muted" style={{ marginBottom: 8 }}>Source: <a href={b.source.url} target="_blank" rel="noopener noreferrer nofollow">{b.source.publisher} ↗</a>{b.source.isNewPublisher ? ' (newly discovered publisher)' : ''} · “{b.source.headline}”{b.source.publishedAt ? ` · ${fmtDate(b.source.publishedAt)}` : ''}</div>
      {!applied && (
        <div className="wf-bar" style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', margin: '8px 0' }}>
          <span className="small"><b>{pending.length ? `${pending.length} change(s) still need a decision.` : 'Every change has a decision.'}</b> New records go into the live pilot layer, marked unverified.</span>
          <span style={{ display: 'flex', gap: 8 }}>
            {pending.length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => desk.approveAll(b.id)}>Approve all remaining</button>}
            <button className="btn btn-accent btn-sm" disabled={!isDecided(b)} onClick={() => desk.apply(b.id)}>Publish approved changes</button>
          </span>
        </div>
      )}
      {applied && b.result && (
        <div className="notice small" style={{ margin: '8px 0' }}>
          <b>Published by {ACTOR}.</b> {b.result.applied.length} change(s) applied, {b.result.skipped.length} skipped.
          <div className="wf-links" style={{ marginTop: 6 }}>{b.result.created.map((x) => <Link key={x.id} to={x.href} className="btn btn-ghost btn-sm">{x.kind}: {x.label.slice(0, 48)} →</Link>)}</div>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{b.result.audit.map((a) => <li key={a}>{a}</li>)}</ul>
        </div>
      )}
      {b.items.map((it) => <BundleItem key={it.id} b={b} it={it} locked={applied} />)}
    </section>
  );
}

function BundleItem({ b, it, locked }: { b: EngineBundle; it: EngineItem; locked: boolean }) {
  const [editing, setEditing] = useState(false);
  const d = b.decisions[it.id];
  const skipped = b.result?.skipped.find((x) => x.id === it.id);
  const set = (x: ItemDecision) => desk.decide(b.id, it.id, x);
  return (
    <div className={`wf-item ${d ?? 'pending'}`} style={{ padding: '10px 12px', margin: '8px 0', background: '#fff', border: '1px solid var(--line)', borderRadius: 6 }}>
      <div className="meta" style={{ justifyContent: 'space-between' }}>
        <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><Tag tone={it.kind === 'hypothesis' ? 'warn' : 'info'}>{KIND_LABEL[it.kind]}</Tag><span className="ref">{it.id}</span><span>Confidence {Math.round(it.confidence * 100)}%</span></span>
        {d && d !== 'pending' && <Tag tone={d === 'rejected' ? 'bad' : 'good'}>{d === 'edited' ? 'Edited and approved' : d === 'approved' ? 'Approved' : 'Rejected'}</Tag>}
      </div>
      <div style={{ fontWeight: 600, margin: '4px 0 2px' }}>{it.title}</div>
      <p className="small muted" style={{ margin: '0 0 6px' }}>{it.why}</p>
      <table className="data"><tbody>{it.fields.map((f) => (
        <tr key={f.key}><td className="small" style={{ width: '28%' }}>{f.label}{f.current && <div className="muted">now: {f.current}</div>}</td>
          <td className="small">{editing && f.editable ? <input className="mini-input" aria-label={`Edit ${f.label}`} value={valueOf(b, it.id, f.key)} onChange={(e) => desk.edit(b.id, it.id, f.key, e.target.value)} /> : valueOf(b, it.id, f.key) || <span className="muted">— (to check at the source)</span>}</td></tr>
      ))}</tbody></table>
      {skipped && <p className="small" style={{ color: 'var(--bad)', margin: '6px 0 0' }}>Not applied: {skipped.reason}.</p>}
      {!locked && (
        <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          {editing ? <button className="btn btn-accent btn-sm" onClick={() => { setEditing(false); set('edited'); }}>Save and approve</button> : (
            <>
              <button className="btn btn-accent btn-sm" disabled={d === 'approved'} onClick={() => set('approved')}>Approve</button>
              {it.fields.some((f) => f.editable) && <button className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>Edit</button>}
              <button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} disabled={d === 'rejected'} onClick={() => set('rejected')}>Reject</button>
              {d && d !== 'pending' && <button className="btn btn-ghost btn-sm" onClick={() => set('pending')}>Undo</button>}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- Manual research import ----------
const SAMPLE = `url,title,snippet,publishedAt,publisher
https://example.org/news/acme-schools-riyadh,"Acme Schools plans 1,500-seat campus in Riyadh","Acme Schools plans to open a 1,500-seat British-curriculum school in Riyadh in 2028.",2026-12-02,Example News`;

function ManualImport() {
  const { s, c } = useDesk();
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<string | undefined>();
  const run = (t: string) => {
    const { rows, errors } = parseManual(t);
    if (errors.length) { setMsg(errors.join('; ')); return; }
    const r = desk.importRows(rows);
    setMsg(`${r.candidates.length} item(s) added to the candidate inbox${r.skipped.length ? `; skipped ${r.skipped.map((x) => `row ${x.row} (${x.reason})`).join(', ')}` : ''}.`);
    if (r.candidates.length) setText('');
  };
  const onFile = async (f?: File) => { if (f) run(await f.text()); };
  return (
    <>
      <div className="notice small"><b>Fully working, also on the static test site.</b> Add items you found yourself: news, interviews, reports or announcements. Each one goes through the same validation, classification, entity matching, scoring and editor-in-chief rules as discovered items, then the same review and approval. No paid API is called. On the static site, imports stay in this browser tab; in the local app they are saved to the database.</div>
      <Panel title="Paste or upload" note="Accepted formats: CSV with a header row (url, title, snippet, publishedAt, publisher), a JSON array of the same fields, or one item per line as URL | headline | date | notes. Write notes in your own words: they are used for the summary and are never published as a quotation.">
        <textarea className="mini-input" style={{ width: '100%', minHeight: 160, fontFamily: 'var(--mono, monospace)' }} aria-label="Research items to import" value={text} onChange={(e) => setText(e.target.value)} placeholder={SAMPLE} />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8, alignItems: 'center' }}>
          <button className="btn btn-accent btn-sm" disabled={!text.trim()} onClick={() => run(text)}>Import</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setText(SAMPLE)}>Insert an example</button>
          <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}>Upload a CSV or JSON file<input type="file" accept=".csv,.json,.txt" style={{ display: 'none' }} onChange={(e) => onFile(e.target.files?.[0])} /></label>
          {msg && <span className="small" role="status">{msg}</span>}
        </div>
      </Panel>
      <Panel title={`Imported in this session (${s.imported.candidates.length})`}>
        {s.imported.candidates.length === 0 ? <p className="small muted" style={{ margin: 0 }}>Nothing imported yet.</p> : (
          <table className="data"><thead><tr><th>Item</th><th>Class</th><th className="num">Score</th><th /></tr></thead>
            <tbody>{s.imported.candidates.map((x) => <tr key={x.id}><td className="small"><b>{x.originalHeadline}</b><div className="muted">{x.id} · {c.publishers.get(x.publisherId)?.name}</div></td><td className="small">{CLASS(x.primaryClass)}</td><td className="num">{c.scores.get(x.id)?.total} <BandTag b={c.scores.get(x.id)?.band} /></td><td><Link to="/admin/eng-inbox" className="btn btn-ghost btn-sm">Review in inbox →</Link></td></tr>)}</tbody></table>
        )}
      </Panel>
    </>
  );
}

// ---------- 3. Featured recommendations ----------
function Featured() {
  const { s, c } = useDesk();
  const bySlot = (slot: SlotName) => c.rec.placements.filter((p) => p.slot === slot);
  return (
    <>
      <div className="notice small">The AI editor-in-chief fills each slot from eligible candidates and records why. Scores rank; they do not authorise: blocked or unreviewed publishers, unknown dates, embedded instructions and duplicate reports are filtered out before ranking. Change weights, thresholds, publisher reviews or overrides and this page re-ranks immediately.</div>
      {SLOTS.map((sl) => {
        const ps = bySlot(sl.slot);
        const notes = c.rec.decisions.filter((d) => d.slot === sl.slot);
        return (
          <Panel key={sl.slot} title={sl.label} action={s.overrides.pinned[sl.slot] ? <button className="btn btn-ghost btn-sm" onClick={() => desk.unpin(sl.slot)}>Remove pin</button> : undefined}>
            {ps.length === 0 && <p className="small muted" style={{ margin: 0 }}>{notes[0]?.reason ?? 'No eligible candidate.'}</p>}
            {ps.map((p) => {
              const x = cand(p.candidateId)!;
              const d = notes.find((n) => n.candidateId === p.candidateId);
              return (
                <div key={p.candidateId} style={{ padding: '6px 0', borderTop: '1px solid var(--line)' }}>
                  <div><b>{x.originalHeadline}</b> {p.pinned && <Tag tone="navy">pinned</Tag>} <BandTag b={c.scores.get(x.id)?.band} /> <span className="small muted">{c.scores.get(x.id)?.total} · {c.publishers.get(x.publisherId)?.name}</span></div>
                  <div className="small muted">{d?.decision}: {d?.reason}</div>
                </div>
              );
            })}
          </Panel>
        );
      })}
      <Panel title="Newsletter recommendations" note="Lead, secondary and featured items from this cycle, one per event.">
        <ol className="small" style={{ margin: 0, paddingLeft: 18 }}>{c.rec.newsletter.map((id) => <li key={id}>{cand(id)?.originalHeadline}</li>)}</ol>
      </Panel>
    </>
  );
}

// ---------- 4. Homepage editorial schedule ----------
function Schedule() {
  const { c } = useDesk();
  return (
    <>
      <Panel title="Homepage plan after this cycle" note="Each cycle compares new candidates with what is already featured. An older interview or research piece stays featured while it still outranks new items, because those classes age slowly.">
        <table className="data"><thead><tr><th>Slot</th><th>Recommended item</th><th>Since</th><th>Status</th></tr></thead>
          <tbody>{SLOTS.flatMap((sl) => {
            const ps = c.rec.placements.filter((p) => p.slot === sl.slot);
            return ps.length ? ps.map((p, i) => <tr key={sl.slot + i}><td className="small">{sl.label}</td><td className="small">{cand(p.candidateId)?.originalHeadline}</td><td className="small">{fmtDate(p.since)}</td><td className="small">{p.pinned ? 'Pinned' : 'Awaiting approval'}</td></tr>)
              : [<tr key={sl.slot}><td className="small">{sl.label}</td><td className="small muted" colSpan={3}>Unchanged (no eligible candidate)</td></tr>];
          })}</tbody></table>
      </Panel>
      <Panel title="Cycle schedule (Asia/Dubai)">
        <table className="data"><thead><tr><th>Cycle</th><th>Time</th><th>Focus</th></tr></thead>
          <tbody>
            <tr><td>Morning</td><td>07:00</td><td className="small">Overnight news, official announcements, Arabic sources; sets the day’s lead.</td></tr>
            <tr><td>Midday</td><td>12:30</td><td className="small">Follow-ups queued in the morning, transactions and tenders; can promote a stronger item.</td></tr>
            <tr><td>Evening</td><td>18:30</td><td className="small">Interviews, research and analysis; newsletter candidates for the next issue.</td></tr>
          </tbody></table>
      </Panel>
    </>
  );
}

// ---------- 5. Editorial scoring ----------
function Scoring() {
  const { s, c } = useDesk();
  const total = Object.values(s.weights).reduce((a, b) => a + b, 0);
  const counts = (b: Band) => [...c.scores.values()].filter((x) => x.band === b).length;
  return (
    <>
      <div className="grid">
        <div className="c6">
          <Panel title="Weights" action={<button className="btn btn-ghost btn-sm" onClick={() => desk.resetScoring()}>Reset to brief defaults</button>} note={`Total ${total}. The score is the weighted average, so weights need not add to 100. Changes are audited and re-rank everything at once.`}>
            <table className="data"><tbody>{(Object.keys(s.weights) as (keyof Weights)[]).map((k) => (
              <tr key={k}><td className="small">{COMPONENT_LABELS[k]}</td><td><input type="range" min={0} max={40} value={s.weights[k]} aria-label={`${COMPONENT_LABELS[k]} weight`} onChange={(e) => desk.setWeight(k, Number(e.target.value))} /></td><td className="num"><b>{s.weights[k]}</b></td></tr>
            ))}</tbody></table>
          </Panel>
        </div>
        <div className="c6">
          <Panel title="Band thresholds" note="Provisional thresholds from the brief. Bands decide eligibility; permission and verification checks still apply.">
            <table className="data"><tbody>{(Object.keys(s.thresholds) as (keyof Thresholds)[]).map((k) => (
              <tr key={k}><td className="small">{k === 'lead' ? 'Lead candidate from' : k === 'featured' ? 'Featured from' : k === 'regular' ? 'Regular section from' : 'Database only from (below: reject)'}</td>
                <td><input className="mini-input" style={{ width: 80, minWidth: 0 }} type="number" min={0} max={100} value={s.thresholds[k]} aria-label={`${k} threshold`} onChange={(e) => desk.setThreshold(k, Number(e.target.value))} /></td></tr>
            ))}</tbody></table>
            <div className="kpis" style={{ marginTop: 10 }}>{(['lead', 'featured', 'regular', 'database', 'reject'] as Band[]).map((b) => <Kpi key={b} label={b} value={String(counts(b))} />)}</div>
          </Panel>
        </div>
      </div>
      <Panel title="Component scores for every candidate">
        <div className="table-wrap">
          <DataTable rowKey={(r) => r.id} rows={allCandidates()} initialSort={{ key: 'total', dir: -1 }} columns={[
            { key: 'h', label: 'Candidate', render: (r) => <span className="small">{r.originalHeadline.slice(0, 70)}</span> },
            ...(Object.keys(COMPONENT_LABELS) as (keyof Weights)[]).map((k) => ({ key: k, label: COMPONENT_LABELS[k].split(' ')[0], num: true, sort: (r: Candidate) => c.scores.get(r.id)?.components.find((x) => x.component === k)?.score ?? 0, render: (r: Candidate) => { const x = c.scores.get(r.id)?.components.find((y) => y.component === k); return <span title={x?.explanation}>{x?.score}</span>; } })),
            { key: 'total', label: 'Total', num: true, sort: (r) => c.scores.get(r.id)?.total ?? 0, render: (r) => <><b>{c.scores.get(r.id)?.total}</b> <BandTag b={c.scores.get(r.id)?.band} /></> },
          ]} />
        </div>
      </Panel>
    </>
  );
}

// ---------- 6. Clusters ----------
function Clusters() {
  const { c } = useDesk();
  return (
    <Panel title={`${cycle.clusters.length} event clusters`} note="Reports of the same event are grouped. Only the best-scoring report can be featured; the others stay as corroboration, which also raises credibility.">
      {cycle.clusters.length === 0 && <p className="small muted">No duplicate events in this cycle.</p>}
      {cycle.clusters.map((cl) => (
        <div key={cl.id} style={{ padding: '8px 0', borderTop: '1px solid var(--line)' }}>
          <div className="small"><span className="ref">{cl.id}</span> · {cl.reason}</div>
          <ul className="small" style={{ margin: '4px 0 0', paddingLeft: 18 }}>{cl.candidateIds.map((id) => { const x = cand(id)!; return <li key={id}>{id === cl.representativeId ? <b>Best report: </b> : 'Also reported: '}{x.originalHeadline} <span className="muted">({c.publishers.get(x.publisherId)?.name}, {c.scores.get(id)?.total})</span></li>; })}</ul>
        </div>
      ))}
    </Panel>
  );
}

// ---------- 7. Entities, relationships and hypotheses ----------
function Entities() {
  const { s } = useDesk();
  const rows = allCandidates().flatMap((x) => x.entities.filter((e) => e.mention.kind !== 'person').map((e, i) => ({ key: `${x.id}-${i}`, x, e })));
  return (
    <>
      <Panel title="Entity matching suggestions" note="Names found in discovered items, matched to permanent IDs where possible. Nothing is linked until an editor approves the item’s bundle; unmatched names become proposed new records in the live pilot layer.">
        <div className="table-wrap"><table className="data"><thead><tr><th>Name in source</th><th>Kind</th><th>Match</th><th>Method</th><th>From</th></tr></thead>
          <tbody>{rows.map(({ key, x, e }) => <tr key={key}><td className="small"><b>{e.mention.name}</b></td><td className="small">{e.mention.kind}</td><td className="small">{e.matchedId ? `${e.matchedLabel} (${e.matchedId})` : <Tag tone="warn">propose new</Tag>}</td><td className="small">{e.method.replace('_', ' ')} {e.score ? `${Math.round(e.score * 100)}%` : ''}</td><td className="small muted">{x.originalHeadline.slice(0, 60)}</td></tr>)}</tbody></table></div>
      </Panel>
      <Panel title="Hypotheses (unconfirmed)" note="Inferences kept apart from verified relationships. Each lists its evidence. A hypothesis is never shown as a confirmed listing or opportunity.">
        {cycle.hypotheses.length === 0 && <p className="small muted">None this cycle.</p>}
        {cycle.hypotheses.map((h) => (
          <div key={h.id} style={{ padding: '8px 0', borderTop: '1px solid var(--line)' }}>
            <div><span className="ref">{h.id}</span> <Tag tone="warn">{h.status}</Tag> <b>{h.statement}</b> <span className="small muted">confidence {Math.round(h.confidence * 100)}%{s.hypotheses.some((x) => x.id === h.id) ? ' · stored after editor approval' : ''}</span></div>
            <ul className="small" style={{ margin: '4px 0 0', paddingLeft: 18 }}>{h.evidence.map((ev) => <li key={ev.url}>{ev.supports ? 'Supports' : 'Against'}: <a href={ev.url} target="_blank" rel="noopener noreferrer nofollow">{ev.note}</a></li>)}</ul>
          </div>
        ))}
      </Panel>
    </>
  );
}

// ---------- 8. Watchlists ----------
function Watchlists() {
  const { s } = useDesk();
  return (
    <>
      <Panel title="Watchlists" note="Every candidate is matched against active watchlists (English and Arabic keywords, and entity IDs). The engine suggests new lists when an organisation keeps appearing.">
        <table className="data"><thead><tr><th>Watchlist</th><th>Type</th><th>Origin</th><th className="num">Events</th><th>Status</th></tr></thead>
          <tbody>{s.watchlists.map((w) => (
            <tr key={w.id}><td className="small"><b>{w.name}</b><div className="muted">{w.keywords.join(', ')}</div></td><td className="small">{w.type.replace('_', ' ')}</td><td className="small">{w.origin === 'ai_suggested' ? <Tag tone="info">AI suggested</Tag> : 'Editor'}</td>
              <td className="num">{cycle.watchlistEvents.filter((e) => e.watchlistId === w.id).length}</td>
              <td>{w.status === 'active' ? <button className="btn btn-ghost btn-sm" onClick={() => desk.setWatchlist(w.id, 'paused')}>Active · pause</button> : <button className="btn btn-accent btn-sm" onClick={() => desk.setWatchlist(w.id, 'active')}>{w.status === 'suggested' ? 'Accept suggestion' : 'Resume'}</button>}</td></tr>
          ))}</tbody></table>
      </Panel>
      <Panel title="Watchlist events this cycle">
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{cycle.watchlistEvents.map((e, i) => <li key={i}><b>{s.watchlists.find((w) => w.id === e.watchlistId)?.name}</b>: {cand(e.candidateId)?.originalHeadline} <span className="muted">({e.summary})</span></li>)}</ul>
      </Panel>
      <Panel title="Follow-up research" note={`Questions raised by discoveries, turned into queries and run in the same cycle up to depth ${cycle.limits.maxDepth}. Anything over the limits is queued for the next cycle.`}>
        <table className="data"><thead><tr><th>Question</th><th>Query</th><th>Depth</th><th>Status</th><th className="num">Results</th></tr></thead>
          <tbody>{cycle.followUps.map((f) => <tr key={f.id}><td className="small">{f.question}</td><td className="small"><code>{f.queries[0].text}</code></td><td className="num">{f.depth}</td><td className="small">{f.status.replace('_', ' ')}{f.reason ? `: ${f.reason}` : ''}</td><td className="num">{cycle.executions.filter((e) => e.queryId === f.queries[0].id).reduce((a, e) => a + e.resultCount, 0)}</td></tr>)}</tbody></table>
      </Panel>
    </>
  );
}

// ---------- 9. Emerging trends ----------
function Trends() {
  const live = allCandidates().filter((x) => !x.excluded);
  const tally = (f: (x: Candidate) => string[]) => Object.entries(live.flatMap(f).reduce<Record<string, number>>((a, k) => ({ ...a, [k]: (a[k] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const ents = tally((x) => x.entities.filter((e) => e.mention.kind !== 'person').map((e) => e.matchedLabel ?? e.mention.name)).filter(([, n]) => n > 1);
  return (
    <>
      <div className="notice small">Signals across this cycle’s candidates. Trends are descriptive counts with links to the items behind them, not forecasts.</div>
      <div className="grid">
        <div className="c4"><Panel title="By content class"><ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{tally((x) => [x.primaryClass]).map(([k, n]) => <li key={k}>{CLASS(k)}: <b>{n}</b></li>)}</ul></Panel></div>
        <div className="c4"><Panel title="By country"><ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{tally((x) => x.countries).map(([k, n]) => <li key={k}>{k}: <b>{n}</b></li>)}</ul></Panel></div>
        <div className="c4"><Panel title="By sector"><ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{tally((x) => x.sectors).map(([k, n]) => <li key={k}>{k}: <b>{n}</b></li>)}</ul></Panel></div>
      </div>
      <Panel title="Organisations appearing more than once">
        {ents.length === 0 ? <p className="small muted">None.</p> : <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{ents.map(([k, n]) => <li key={k}><b>{k}</b>: {n} items</li>)}</ul>}
      </Panel>
      <Panel title="Themes from hypotheses">
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{cycle.hypotheses.map((h) => <li key={h.id}>{h.statement} ({h.evidence.length} source{h.evidence.length === 1 ? '' : 's'})</li>)}</ul>
      </Panel>
    </>
  );
}

// ---------- 10. Query manager ----------
function Queries() {
  const { s } = useDesk();
  const [text, setText] = useState('');
  const [lang, setLang] = useState<'en' | 'ar'>('en');
  const [country, setCountry] = useState('AE');
  const [windowDays, setWindow] = useState(7);
  const runs = (id: string) => cycle.executions.filter((e) => e.queryId === id);
  return (
    <>
      <Panel title="Add a query" note="Queries are grouped by country, sector, category and topic, in English and Arabic, each with its own date window. Changes apply from the next scheduled cycle.">
        <div className="filters" style={{ margin: 0 }}>
          <label className="grow">Query<input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Saudi nursery group acquisition" /></label>
          <label>Language<select value={lang} onChange={(e) => setLang(e.target.value as 'en' | 'ar')}><option value="en">English</option><option value="ar">Arabic</option></select></label>
          <label>Country<select value={country} onChange={(e) => setCountry(e.target.value)}>{['AE', 'SA', 'QA', 'KW', 'BH', 'OM', 'EG', 'NG', 'KE', 'ZA', ''].map((c) => <option key={c} value={c}>{c || 'Any'}</option>)}</select></label>
          <label>Window (days)<input type="number" value={windowDays} min={1} max={365} onChange={(e) => setWindow(Number(e.target.value))} /></label>
          <button className="btn btn-accent btn-sm" disabled={!text.trim()} onClick={() => { desk.addQuery({ text: text.trim(), lang, country: country || undefined, category: 'news', windowDays }); setText(''); }}>Add query</button>
        </div>
      </Panel>
      <div className="table-wrap panel">
        <table className="data wide-table"><thead><tr><th>ID</th><th>Query</th><th>Lang</th><th>Country</th><th>Category</th><th>Window</th><th className="num">Last cycle</th><th>Active</th></tr></thead>
          <tbody>{[...s.queries, ...cycle.queries.filter((q) => q.origin === 'follow_up')].map((q) => (
            <tr key={q.id}><td className="small ref">{q.id}</td><td className="small" dir={q.lang === 'ar' ? 'rtl' : undefined}>{q.text}{q.origin === 'follow_up' && <div className="muted" dir="ltr">follow-up, depth {q.depth}</div>}</td><td className="small">{q.lang}</td><td className="small">{q.country ?? 'Any'}</td><td className="small">{q.category.replace('_', ' ')}</td><td className="small">{q.windowDays} d</td>
              <td className="num small">{runs(q.id).length ? `${runs(q.id).reduce((a, e) => a + e.resultCount, 0)} results` : '—'}</td>
              <td>{q.origin === 'follow_up' ? <span className="small muted">auto</span> : <input type="checkbox" checked={q.active} aria-label={`Active: ${q.text}`} onChange={() => desk.toggleQuery(q.id)} />}</td></tr>
          ))}</tbody></table>
      </div>
    </>
  );
}

// ---------- 11. Providers ----------
function Providers() {
  const { s } = useDesk();
  return (
    <>
      <Panel title="Search providers" note="Every provider implements one interface, so they can be swapped or combined. The router tries enabled providers in priority order and falls back on errors or rate limits. Keys live in server environment variables and never reach the browser. All paid providers are switched off until the owner approves them; until then cycles run in simulation mode on recorded real results, plus manual research import.">
        <table className="data"><thead><tr><th>Priority</th><th>Provider</th><th>Status</th><th>Enabled</th><th /></tr></thead>
          <tbody>{[...s.providers].sort((a, b) => a.priority - b.priority).map((p) => (
            <tr key={p.code}><td className="num">{p.priority}</td><td className="small"><b>{p.label}</b><div className="muted">{p.note}</div></td><td className="small">{p.status}</td>
              <td><input type="checkbox" checked={p.enabled} aria-label={`Enable ${p.label}`} onChange={() => desk.toggleProvider(p.code)} /></td>
              <td><button className="btn btn-ghost btn-sm" aria-label={`Move ${p.label} up`} onClick={() => desk.movePriority(p.code, -1)}>↑</button> <button className="btn btn-ghost btn-sm" aria-label={`Move ${p.label} down`} onClick={() => desk.movePriority(p.code, 1)}>↓</button></td></tr>
          ))}</tbody></table>
      </Panel>
      <Panel title="Evaluation">
        <table className="data"><thead><tr><th /><th>Claude web search</th><th>Brave Search API</th><th>Tavily</th></tr></thead>
          <tbody>
            <tr><td className="small">Arabic queries</td><td className="small">Yes</td><td className="small">Yes (search_lang=ar)</td><td className="small">Yes, weaker ranking</td></tr>
            <tr><td className="small">Date filtering</td><td className="small">Via prompt; page age returned</td><td className="small">Freshness parameter</td><td className="small">News topic with days</td></tr>
            <tr><td className="small">Snippets</td><td className="small">Cited text from pages</td><td className="small">Description and extra snippets</td><td className="small">Extracted content</td></tr>
            <tr><td className="small">Best use</td><td className="small">Research questions, follow-ups, Arabic</td><td className="small">High-volume news discovery</td><td className="small">Deep extraction of allowed pages</td></tr>
            <tr><td className="small">Status</td><td className="small">Disabled until approved</td><td className="small">Disabled until approved</td><td className="small">Disabled until approved</td></tr>
          </tbody></table>
      </Panel>
    </>
  );
}

// ---------- 12 and 13. Publishers ----------
function Publishers({ onlyNew }: { onlyNew?: boolean }) {
  const { c } = useDesk();
  const pubs = [...c.publishers.values()].filter((p) => !onlyNew || allPublishers().find((x) => x.id === p.id)?.status === 'new');
  const items = (p: Publisher) => allCandidates().filter((x) => x.publisherId === p.id).length;
  return (
    <>
      <div className="notice small">{onlyNew
        ? 'Publishers found by search that are on no predefined list. They start with a provisional credibility for their type and cannot be featured until an editor reviews them (or another publisher corroborates the story).'
        : 'Attribution rules: external items are linked and labelled, never reproduced. Paywalls are never bypassed. Images are not reused without rights. Labels: External, EduBI original, Press release, AI insight.'}</div>
      <div className="table-wrap panel">
        <table className="data wide-table"><thead><tr><th>Publisher</th><th>Type</th><th className="num">Credibility</th><th>Permission</th><th>Paywall</th><th>Images</th><th className="num">Items</th><th>Review</th></tr></thead>
          <tbody>{pubs.map((p) => (
            <tr key={p.id}>
              <td className="small"><b>{p.name}</b><div className="muted">{p.domain} · first seen {fmtDate(p.firstSeen)}</div><div className="muted">{p.credibilityBasis}</div></td>
              <td className="small">{p.type.replace('_', ' ')}</td>
              <td className="num"><input className="mini-input" style={{ width: 64, minWidth: 0 }} type="number" min={0} max={100} value={p.credibility} aria-label={`Credibility of ${p.name}`} onChange={(e) => desk.reviewPublisher(p.id, { credibility: Number(e.target.value) })} /></td>
              <td><select className="mini-input" style={{ minWidth: 120 }} value={p.permission} aria-label={`Permission for ${p.name}`} onChange={(e) => desk.reviewPublisher(p.id, { permission: e.target.value as Permission })}>{(['blocked', 'link_only', 'link_and_summary', 'excerpt_allowed', 'full_text_licensed'] as Permission[]).map((x) => <option key={x} value={x}>{x.replace(/_/g, ' ')}</option>)}</select></td>
              <td className="small">{p.paywalled ? 'Yes: link only' : 'No'}</td>
              <td className="small">{p.imageRights === 'none' ? 'No rights' : p.imageRights}</td>
              <td className="num">{items(p)}</td>
              <td className="small">{p.status === 'new'
                ? <span style={{ display: 'flex', gap: 6 }}><button className="btn btn-accent btn-sm" onClick={() => desk.reviewPublisher(p.id, { status: 'reviewed' })}>Mark reviewed</button><button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} onClick={() => desk.reviewPublisher(p.id, { status: 'blocked', permission: 'blocked' })}>Block</button></span>
                : <Tag tone={p.status === 'blocked' ? 'bad' : 'good'}>{p.status}</Tag>}</td>
            </tr>
          ))}</tbody></table>
      </div>
    </>
  );
}

// ---------- 14. Publishing history ----------
function History() {
  const { s } = useDesk();
  return (
    <>
      <Panel title="Published from the engine" note="Each publication was approved by an editor. The article links to the original publisher and to every record it updated.">
        {s.publications.length === 0 ? <p className="small muted">Nothing published yet. Open the candidate inbox, prepare a bundle and approve it.</p> : (
          <table className="data"><thead><tr><th>When</th><th>Item</th><th>Source</th><th className="num">Records changed</th><th>By</th></tr></thead>
            <tbody>{s.publications.map((p) => <tr key={p.articleSlug}><td className="small">{p.at}</td><td className="small"><Link to={`/news/${p.articleSlug}`}>{p.headline}</Link></td><td className="small">{p.publisher}</td><td className="num">{p.records}</td><td className="small">{p.by}</td></tr>)}</tbody></table>
        )}
      </Panel>
      <Panel title="Review bundles">
        {s.bundles.length === 0 ? <p className="small muted">None prepared yet.</p> : (
          <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{s.bundles.map((b) => <li key={b.id}><span className="ref">{b.id}</span> {b.source.headline.slice(0, 80)} · {b.status}{b.result ? ` · ${b.result.applied.length} applied, ${b.result.skipped.length} skipped` : ''}</li>)}</ul>
        )}
      </Panel>
    </>
  );
}

// ---------- 15. Logs ----------
function Logs() {
  const { s } = useDesk();
  return (
    <>
      <Panel title="Editorial audit (overrides and approvals)" note="Every weight change, threshold change, pin, ranking adjustment, rejection, publisher review, pause and approval is recorded here.">
        <table className="data"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Detail</th></tr></thead>
          <tbody>{s.audit.map((a, i) => <tr key={i}><td className="small">{a.at}</td><td className="small">{a.who}</td><td className="small">{a.action}</td><td className="small muted">{a.detail}</td></tr>)}</tbody></table>
      </Panel>
      <Panel title="Cycle log">
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{cycle.log.map((l, i) => <li key={i}><span className="muted">{l.at.slice(11, 19)}</span> [{l.level}] {l.message}</li>)}</ul>
      </Panel>
      <Panel title="Search executions">
        <div className="table-wrap"><table className="data wide-table"><thead><tr><th>ID</th><th>Query</th><th>Provider</th><th>Status</th><th className="num">Results</th><th className="num">ms</th></tr></thead>
          <tbody>{cycle.executions.map((e) => <tr key={e.id}><td className="small ref">{e.id}</td><td className="small">{cycle.queries.find((q) => q.id === e.queryId)?.text ?? e.queryId}</td><td className="small">{e.provider}</td><td className="small">{e.status}{e.error ? `: ${e.error}` : ''}</td><td className="num">{e.resultCount}</td><td className="num">{e.durationMs}</td></tr>)}</tbody></table></div>
      </Panel>
    </>
  );
}
