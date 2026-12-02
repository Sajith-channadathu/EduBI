'use client';
// Agent discovery workflow (Stage 3, D). Shared state lives in lib/workflow so it survives
// navigation between the admin and the public portal during a demonstration.
import { useState, useSyncExternalStore } from 'react';
import { Link } from '@/lib/router';
import { articleHref } from '@/lib/graph';
import { fmtDate } from '@/lib/format';
import { isDecided, valueOf, workflow, type Bundle, type Decision, type ProposedItem } from '@/lib/workflow';
import { Tag } from '@/components/ui';
import { ADMIN_ME, useAdmin } from './Admin';

const KIND_LABEL: Record<ProposedItem['kind'], string> = {
  article: 'News draft', project: 'New project', operatorMatch: 'Entity match', orgField: 'Profile update', changeEvent: 'Timeline event', relationship: 'Relationship',
};

export function WorkflowAdmin() {
  useSyncExternalStore(workflow.subscribe, workflow.version, workflow.version);
  const { log } = useAdmin();
  const b = workflow.list()[0];
  if (!b) {
    return (
      <div className="admin-stack">
        <div className="panel panel-pad">
          <h2 style={{ fontSize: 17 }}>Demonstrate the full workflow</h2>
          <p className="small muted">The news agent runs against the source registry. In this prototype it is simulated: no external site is contacted. One announcement is “discovered”, and everything after that uses the shared prototype data.</p>
          <Steps b={undefined} />
          <button className="btn btn-accent" onClick={() => { const nb = workflow.run(); log(`Ran news agent (simulation): bundle ${nb.id} with ${nb.items.length} proposed changes from “${nb.source.name}”`); }}>Run news agent (simulation)</button>
        </div>
      </div>
    );
  }
  return <BundleView b={b} />;
}

function Steps({ b }: { b?: Bundle }) {
  const decided = b ? b.items.filter((i) => b.decisions[i.id] && b.decisions[i.id] !== 'pending').length : 0;
  const applied = b?.status === 'Applied';
  const steps: [string, boolean][] = [
    ['1. Agent discovers an expansion announcement', !!b],
    ['2. Drafts a news article', !!b],
    ['3. Proposes a new project record', !!b],
    ['4. Matches the existing operator', !!b],
    ['5. Proposes profile updates', !!b],
    [`6. Admin reviews the source and extracted fields${b && !applied ? ` (${decided} of ${b.items.length} decided)` : ''}`, !!b && isDecided(b)],
    ['7. Admin approves, edits or rejects each change', !!b && isDecided(b)],
    ['8. Approved changes update news, projects, the profile and the country page', applied],
    ['9. The story is queued for the newsletter', applied && !!b?.result?.articleSlug],
  ];
  return <ol className="wf-steps">{steps.map(([t, done]) => <li key={t} className={done ? 'done' : ''}>{done ? '✓ ' : ''}{t}</li>)}</ol>;
}

function BundleView({ b }: { b: Bundle }) {
  const { log } = useAdmin();
  const applied = b.status === 'Applied';
  const pending = b.items.filter((i) => !b.decisions[i.id] || b.decisions[i.id] === 'pending');
  const decide = (it: ProposedItem, d: Decision) => { workflow.decide(b.id, it.id, d); log(`${d === 'edited' ? 'Edited and approved' : d === 'approved' ? 'Approved' : d === 'rejected' ? 'Rejected' : 'Reset'} ${KIND_LABEL[it.kind].toLowerCase()} ${it.id}`); };
  const apply = () => {
    const r = workflow.apply(b.id, ADMIN_ME);
    log(`Applied bundle ${b.id}: ${r.applied.length} changes applied, ${r.skipped.length} skipped`);
    r.audit.forEach((a) => log(a));
  };
  return (
    <div className="admin-stack">
      <div className="grid">
        <div className="c8 panel panel-pad">
          <div className="meta"><span className="ref">{b.id}</span><Tag tone="plain">{b.agent}</Tag><span>Prompt {b.promptVersion}</span><span>Discovered {b.discoveredAt}</span>{applied ? <Tag tone="good">Applied</Tag> : <Tag tone="warn">Awaiting review</Tag>}</div>
          <h2 style={{ fontSize: 17, margin: '6px 0' }}>Source: {b.source.name}</h2>
          <div className="small muted" style={{ marginBottom: 6 }}>{fmtDate(b.source.date)} · <span className="ref">{b.source.url}</span> (placeholder) · permission: Allowed</div>
          <div className="source-box">{b.source.excerpt}</div>
        </div>
        <div className="c4 panel panel-pad"><h2 style={{ fontSize: 15, marginBottom: 8 }}>Progress</h2><Steps b={b} /></div>
      </div>

      {!applied && (
        <div className="wf-bar panel panel-pad">
          <span className="small"><b>{pending.length ? `${pending.length} change${pending.length === 1 ? '' : 's'} still need a decision.` : 'Every change has a decision.'}</b> Rejecting the operator match also blocks the changes that depend on it.</span>
          <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {pending.length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => pending.forEach((i) => decide(i, 'approved'))}>Approve all remaining</button>}
            <button className="btn btn-accent btn-sm" disabled={!isDecided(b)} onClick={apply}>Apply approved changes</button>
          </span>
        </div>
      )}

      {applied && b.result && <Result b={b} />}

      {b.items.map((it) => <ItemCard key={it.id} b={b} it={it} onDecide={(d) => decide(it, d)} locked={applied} />)}
    </div>
  );
}

function ItemCard({ b, it, onDecide, locked }: { b: Bundle; it: ProposedItem; onDecide: (d: Decision) => void; locked: boolean }) {
  const [editing, setEditing] = useState(false);
  const d = b.decisions[it.id];
  const skipped = b.result?.skipped.find((s) => s.id === it.id);
  const deps = (it.dependsOn ?? []).map((x) => b.items.find((i) => i.id === x)!);
  return (
    <section className={`panel panel-pad wf-item ${d ?? 'pending'}`}>
      <div className="meta" style={{ justifyContent: 'space-between' }}>
        <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><Tag tone="info">{KIND_LABEL[it.kind]}</Tag><span className="ref">{it.id}</span><span>Confidence {Math.round(it.confidence * 100)}%</span></span>
        {d && d !== 'pending' && <Tag tone={d === 'rejected' ? 'bad' : 'good'}>{d === 'edited' ? 'Edited and approved' : d === 'approved' ? 'Approved' : 'Rejected'}</Tag>}
      </div>
      <h3 style={{ fontSize: 15, margin: '6px 0 2px' }}>{it.title}</h3>
      <p className="small muted" style={{ margin: '0 0 8px' }}>{it.why}{deps.length > 0 && <> Depends on: {deps.map((x) => KIND_LABEL[x.kind].toLowerCase()).join(', ')}.</>}</p>
      <table className="data">
        <thead><tr><th>Field</th><th>Current</th><th>Proposed</th><th>Source span</th></tr></thead>
        <tbody>{it.fields.map((f) => (
          <tr key={f.key}>
            <td className="small">{f.label}</td>
            <td className="small muted">{f.current ?? '—'}</td>
            <td>{editing && f.editable
              ? <input className="mini-input" aria-label={`Edit ${f.label}`} value={valueOf(b, it.id, f.key)} onChange={(e) => workflow.edit(b.id, it.id, f.key, e.target.value)} />
              : <b>{valueOf(b, it.id, f.key)}</b>}{b.edits[it.id]?.[f.key] !== undefined && !editing && <> <Tag tone="warn">edited</Tag></>}</td>
            <td className="small muted">{f.span ? `“${f.span}”` : '—'}</td>
          </tr>
        ))}</tbody>
      </table>
      {skipped && <p className="small" style={{ color: 'var(--bad)', margin: '8px 0 0' }}>Not applied: {skipped.reason}.</p>}
      {!locked && (
        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          {editing ? (
            <>
              <button className="btn btn-accent btn-sm" onClick={() => { setEditing(false); onDecide('edited'); }}>Save and approve</button>
              <button className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>Done editing</button>
            </>
          ) : (
            <>
              <button className="btn btn-accent btn-sm" disabled={d === 'approved'} onClick={() => onDecide('approved')}>Approve</button>
              {it.fields.some((f) => f.editable) && <button className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>Edit</button>}
              <button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} disabled={d === 'rejected'} onClick={() => onDecide('rejected')}>Reject</button>
              {d && d !== 'pending' && <button className="btn btn-ghost btn-sm" onClick={() => onDecide('pending')}>Undo</button>}
            </>
          )}
        </div>
      )}
    </section>
  );
}

function Result({ b }: { b: Bundle }) {
  const r = b.result!;
  const links: [string, string, boolean][] = [
    ['News article', r.articleSlug ? articleHref(r.articleSlug) : '', !!r.articleSlug],
    ['Project record', r.projectSlug ? `/projects/${r.projectSlug}` : '', !!r.projectSlug],
    ['Project tracker (Saudi Arabia)', '/projects?country=SA', !!r.projectSlug],
    ['Operator profile: business activity', r.orgSlug ? `/org/${r.orgSlug}?tab=activity` : '', !!r.orgSlug],
    ['Operator profile: field history', r.orgSlug ? `/org/${r.orgSlug}?tab=fields` : '', !!r.orgSlug],
    ['Saudi Arabia country page', '/country/sa', true],
    ['Market Monitor (7 days)', '/intelligence/monitor?days=7', true],
    ['Newsletter: next issue', '/admin/newsletter', !!r.articleSlug],
    ['Public newsletter page', '/newsletter', !!r.articleSlug],
    ['Audit and change history', '/admin/audit', true],
  ];
  return (
    <section className="panel panel-pad" style={{ borderColor: 'var(--accent)' }}>
      <h2 style={{ fontSize: 16 }}>Applied. {r.applied.length} change{r.applied.length === 1 ? '' : 's'} written to the shared data{r.skipped.length ? `, ${r.skipped.length} skipped` : ''}.</h2>
      <p className="small muted">Open the public pages to see the result. Changes last until the page is reloaded.</p>
      <div className="wf-links">{links.filter((l) => l[2]).map(([label, to]) => <Link key={label} to={to} className="btn btn-ghost btn-sm">{label} →</Link>)}</div>
      <ul className="small" style={{ margin: '10px 0 0', paddingLeft: 18 }}>{r.audit.map((a) => <li key={a}>{a}</li>)}</ul>
    </section>
  );
}
