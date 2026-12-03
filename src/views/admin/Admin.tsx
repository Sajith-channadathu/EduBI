'use client';
// Prototype administration dashboard (PRD section 14). Everything happens in memory in this
// browser tab: no login, no database, nothing is published anywhere.
import { createContext, Fragment, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Link, useRoute } from '@/lib/router';
import { useStore } from '@/lib/store';
import { articleHref, countryShort, getOrg, orgName } from '@/lib/graph';
import { daysSince, daysUntil, fmtDate, fmtNum, fmtUsd, TODAY } from '@/lib/format';
import { nextIssue } from '@/lib/newsletter';
import { agentLog, agents, reviewTasks, type EnquiryStatus, type ReviewTask } from '@/data/admin';
import { articles, changeEvents, commit, fieldHistory, sourceName, tenders } from '@/lib/repo';
import { workflow } from '@/lib/workflow';
import { WorkflowAdmin } from './Workflow';
import { ENGINE_SECTIONS, EngineSection } from './Engine';
import { FeatureStatus } from './FeatureStatus';
import { LocalAppAdmin } from './LocalApp';
import { MODE } from '@/lib/mode';
import { FieldHistoryTable } from '@/components/history';
import { keyFactsWithProvenance } from '@/lib/repo';
import { countries, sources } from '@/lib/repo';
import { categoryLabels, listings, originInfo, requirements } from '@/lib/repo';
import { institutions, organisations } from '@/lib/repo';
import { deals, projects } from '@/lib/repo';
import type { ProjectStatus } from '@/data/types';
import { Conf, DataTable, Kpi, OriginBadge, ProjectStatusTag, StatusTag, Tag } from '@/components/ui';

// ---------- Admin state ----------
type Decision = 'Approved' | 'Rejected' | 'Edited and approved';
type Workflow = 'Draft' | 'In review' | 'Approved' | 'Published' | 'Under offer' | 'Closed' | 'Expired';
interface AdminState {
  decisions: Record<string, Decision>;
  decide: (id: string, d: Decision) => void;
  agentStatus: Record<string, 'Running' | 'Paused' | 'Error'>;
  setAgent: (id: string, s: 'Running' | 'Paused') => void;
  sourcePerm: Record<string, string>;
  setSource: (id: string, p: string) => void;
  articleStatus: Record<string, string>;
  setArticle: (slug: string, s: string) => void;
  listingFlow: Record<string, Workflow>;
  setListing: (ref: string, w: Workflow) => void;
  verified: Record<string, string>;
  verify: (slug: string) => void;
  projStatus: Record<string, ProjectStatus>;
  setProj: (slug: string, s: ProjectStatus, source: string) => void;
  settings: Record<string, boolean>;
  toggle: (k: string) => void;
  audit: { time: string; who: string; action: string }[];
  log: (action: string) => void;
}
const Ctx = createContext<AdminState | null>(null);
export const useAdmin = () => useContext(Ctx)!;
export const ADMIN_ME = 'S. Admin (demo)';
const ME = 'S. Admin (demo)';

export function AdminProvider({ children }: { children: ReactNode }) {
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [agentStatus, setAgentStatus] = useState<Record<string, 'Running' | 'Paused' | 'Error'>>(Object.fromEntries(agents.map((a) => [a.id, a.status])));
  const [sourcePerm, setSourcePerm] = useState<Record<string, string>>(Object.fromEntries(sources.map((s) => [s.id, s.permission])));
  const [articleStatus, setArticleStatus] = useState<Record<string, string>>({});
  const [listingFlow, setListingFlow] = useState<Record<string, Workflow>>({ 'EBI-OPP-1017': 'In review' });
  const [verified, setVerified] = useState<Record<string, string>>({});
  const [projStatus, setProjStatus] = useState<Record<string, ProjectStatus>>({});
  const [settings, setSettings] = useState<Record<string, boolean>>({ twoPerson: true, autoNews: false, autoDirectory: false, agentsEnabled: true, weeklyDigest: true, budgetAlert: true });
  const [audit, setAudit] = useState<{ time: string; who: string; action: string }[]>([
    { time: '2 Dec, 07:20', who: 'R. Editor (demo)', action: 'Approved news draft RT-4013 and published it' },
    { time: '1 Dec, 18:05', who: ME, action: 'Forwarded enquiry EBI-ENQ-25860 to lister of EBI-OPP-1004' },
    { time: '1 Dec, 16:41', who: 'R. Editor (demo)', action: 'Qualified advisory request EBI-ENQ-25866; consent recorded' },
  ]);
  const log = (action: string) => setAudit((a) => [{ time: new Date().toTimeString().slice(0, 5) + ' today', who: ME, action }, ...a]);
  const value: AdminState = {
    decisions, decide: (id, d) => { setDecisions((x) => ({ ...x, [id]: d })); log(`${d} review task ${id}`); },
    agentStatus, setAgent: (id, s) => { setAgentStatus((x) => ({ ...x, [id]: s })); log(`${s === 'Paused' ? 'Paused' : 'Resumed'} agent "${agents.find((a) => a.id === id)?.name}"`); },
    sourcePerm, setSource: (id, p) => { setSourcePerm((x) => ({ ...x, [id]: p })); log(`Set permission of source "${sources.find((s) => s.id === id)?.name}" to ${p}`); },
    articleStatus, setArticle: (slug, s) => { setArticleStatus((x) => ({ ...x, [slug]: s })); log(`Set article "${slug}" to ${s}`); },
    listingFlow, setListing: (ref, w) => { setListingFlow((x) => ({ ...x, [ref]: w })); log(`Moved listing ${ref} to ${w}`); },
    verified, verify: (slug) => { setVerified((x) => ({ ...x, [slug]: '2026-12-02' })); log(`Marked ${orgName(slug)} as verified`); },
    projStatus, setProj: (slug, s, src) => {
      // Written to the shared repository so the public tracker, project page and monitor update.
      const sourceId = sources.find((x) => x.name === src)?.id ?? src;
      commit((d) => { const p = d.projects.find((x) => x.slug === slug); if (p) { p.status = s; p.history.push({ status: s, date: TODAY, sourceId }); } });
      setProjStatus((x) => ({ ...x, [slug]: s }));
      log(`Changed project "${slug}" status to ${s} (source: ${src})`);
    },
    settings, toggle: (k) => { setSettings((x) => ({ ...x, [k]: !x[k] })); log(`Toggled setting "${k}"`); },
    audit, log,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// ---------- Layout ----------
const SECTIONS: { id: string; label: string; group: string; adm: string }[] = [
  { id: '', label: 'Overview', group: 'Home', adm: 'ADM-01' },
  { id: 'status', label: 'Feature status', group: 'Home', adm: 'Deployment brief §5' },
  { id: 'local', label: 'Local app and export', group: 'Home', adm: 'Deployment brief §2' },
  { id: 'workflow', label: 'Agent discovery workflow', group: 'Home', adm: 'ADM-05, FR-SRC-11' },
  { id: 'review', label: 'AI content approval queue', group: 'Home', adm: 'ADM-05' },
  { id: 'enquiries', label: 'Enquiry inbox', group: 'Home', adm: 'ADM-18' },
  { id: 'content', label: 'News management', group: 'Content', adm: 'ADM-03' },
  { id: 'newsletter', label: 'Newsletter management', group: 'Content', adm: 'ADM-09' },
  { id: 'publishing', label: 'Publishing controls', group: 'Content', adm: 'ADM-17' },
  { id: 'directory', label: 'Organisations and institutions', group: 'Data', adm: 'ADM-04' },
  { id: 'projects', label: 'Project tracker', group: 'Data', adm: 'ADM-04' },
  { id: 'transactions', label: 'Transaction management', group: 'Data', adm: 'ADM-04' },
  { id: 'verification', label: 'Data verification', group: 'Data', adm: 'ADM-19' },
  { id: 'corrections', label: 'Corrections queue', group: 'Data', adm: 'ADM-16, FR-ENQ-09' },
  { id: 'listings', label: 'Opportunity management', group: 'Marketplace', adm: 'ADM-12' },
  { id: 'requirements', label: 'Requirements', group: 'Marketplace', adm: 'ADM-12' },
  { id: 'tenders', label: 'Tender management', group: 'Marketplace', adm: 'ADM-04, FR-TND-01' },
  ...ENGINE_SECTIONS.map((e) => ({ ...e, group: 'Intelligence engine' })),
  { id: 'sources', label: 'Source registry', group: 'AI and sources', adm: 'ADM-07' },
  { id: 'agents', label: 'AI agent monitoring', group: 'AI and sources', adm: 'ADM-06' },
  { id: 'audit', label: 'Audit and change history', group: 'Governance', adm: 'ADM-14, FR-DATA-01' },
];

/** AdminProvider sits above the router (see App.tsx) so admin state survives a visit to the portal. */
export function AdminApp() {
  return <AdminLayout />;
}

function AdminLayout() {
  const { parts } = useRoute();
  const sec = parts[1] ?? '';
  const { enquiries } = useStore();
  const { decisions } = useAdmin();
  const openTasks = reviewTasks.filter((t) => !decisions[t.id]).length;
  const newEnq = enquiries.filter((e) => e.status === 'New').length;
  useSyncExternalStore(workflow.subscribe, workflow.version, workflow.version);
  const pendingWf = workflow.list().filter((b) => b.status === 'Awaiting review').length;
  const current = SECTIONS.find((s) => s.id === sec) ?? SECTIONS[0];
  const groups = [...new Set(SECTIONS.map((s) => s.group))];
  return (
    <div className="admin">
      <aside className="admin-side">
        <Link to="/admin" className="logo" title="Admin home"><span className="logo-mark" style={{ fontSize: 22 }}>Edu<span>BI</span></span><span className="admin-badge">Admin</span></Link>
        <nav aria-label="Admin">
          {groups.map((g) => (
            <div key={g} className="admin-group">
              <div className="admin-group-label">{g}</div>
              {SECTIONS.filter((s) => s.group === g).map((s) => (
                <Link key={s.id} to={`/admin${s.id ? '/' + s.id : ''}`} className={`admin-link ${s.id === current.id ? 'on' : ''}`}>
                  <span>{s.label}</span>
                  {s.id === 'review' && openTasks > 0 && <b className="count">{openTasks}</b>}
                  {s.id === 'enquiries' && newEnq > 0 && <b className="count">{newEnq}</b>}
                  {s.id === 'workflow' && pendingWf > 0 && <b className="count">{pendingWf}</b>}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div style={{ marginTop: 'auto' }}><Link to="/" className="admin-link">← Back to the portal</Link></div>
      </aside>
      <div className="admin-main">
        <div className="admin-top">
          <div>
            <div className="small muted">{current.group} · {current.adm}</div>
            <h1 style={{ fontSize: 22 }}>{current.label}</h1>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <Link to="/admin/status" className="demo-note">{MODE === 'local' ? '● Local app: changes saved to the database' : '● Static test site: demonstration, changes stay in this browser tab'}</Link>
            <span className="avatar" title={ME} style={{ width: 34, height: 34, fontSize: 12 }}>SA</span>
          </div>
        </div>
        <div className="admin-body">
          {current.id === '' && <Overview />}
          {current.id === 'review' && <ReviewQueue />}
          {current.id === 'enquiries' && <Enquiries />}
          {current.id === 'content' && <Content />}
          {current.id === 'publishing' && <Publishing />}
          {current.id === 'directory' && <DirectoryAdmin />}
          {current.id === 'projects' && <ProjectsAdmin key="p" initial="p" />}
          {current.id === 'transactions' && <ProjectsAdmin key="d" initial="d" />}
          {current.id === 'workflow' && <WorkflowAdmin />}
          {current.id === 'newsletter' && <NewsletterAdmin />}
          {current.id === 'corrections' && <CorrectionsAdmin />}
          {current.id === 'tenders' && <TendersAdmin />}
          {current.id === 'audit' && <AuditAdmin />}
          {current.id === 'verification' && <Verification />}
          {current.id === 'listings' && <ListingsAdmin />}
          {current.id === 'requirements' && <RequirementsAdmin />}
          {current.id === 'sources' && <SourcesAdmin />}
          {current.id === 'agents' && <AgentsAdmin />}
          {current.id === 'status' && <FeatureStatus />}
          {current.id === 'local' && <LocalAppAdmin />}
          {current.id.startsWith('eng-') && <EngineSection id={current.id} />}
        </div>
      </div>
    </div>
  );
}

function DemoButton({ label, ghost }: { label: string; ghost?: boolean }) {
  const [hit, setHit] = useState(false);
  return (
    <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', alignSelf: 'flex-end' }}>
      <button className={`btn btn-sm ${ghost ? 'btn-ghost' : 'btn-accent'}`} onClick={() => setHit(true)}>{label}</button>
      {hit && <span className="small muted">Editing forms open here in the full build.</span>}
    </span>
  );
}

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel panel-pad">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
        <h2 style={{ fontSize: 15 }}>{title}</h2>{action}
      </div>
      {children}
    </section>
  );
}

// ---------- Overview (ADM-01) ----------
function Overview() {
  const { enquiries } = useStore();
  const { decisions, agentStatus, audit } = useAdmin();
  const open = reviewTasks.filter((t) => !decisions[t.id]);
  const openEnq = enquiries.filter((e) => !['Closed', 'Spam'].includes(e.status));
  const overdue = openEnq.filter((e) => e.owner === 'Unassigned' && e.received !== 'Just now');
  const published = articles.filter((a) => a.date >= '2026-11-01').length;
  return (
    <div className="admin-stack">
      <div className="kpis">
        <Kpi label="Open review tasks" value={String(open.length)} note={`${open.filter((t) => t.priority === 'High').length} high priority`} />
        <Kpi label="Open enquiries" value={String(openEnq.length)} note={`${overdue.length} without an owner`} />
        <Kpi label="Published in November" value={String(published)} note="Articles and analysis" />
        <Kpi label="Agents running" value={`${Object.values(agentStatus).filter((s) => s === 'Running').length} of ${agents.length}`} />
        <Kpi label="Newsletter sign-ups (7 days)" value="126" note="Demo figure" />
      </div>
      <div className="panel panel-pad wf-cta">
        <div>
          <div className="kicker">End-to-end demonstration</div>
          <h2 style={{ fontSize: 17, margin: '2px 0 4px' }}>From an announcement to the portal and the newsletter</h2>
          <p className="small muted" style={{ margin: 0 }}>Run the news agent (simulation). It discovers an expansion announcement, drafts an article, proposes a project, matches the operator and proposes profile updates. You approve, edit or reject each change, then apply it.</p>
        </div>
        <Link to="/admin/workflow" className="btn btn-accent">{workflow.list().length ? 'Open the workflow' : 'Run news agent (simulation)'}</Link>
      </div>
      {overdue.length > 0 && (
        <div className="notice" style={{ background: 'var(--bad-soft)', borderColor: '#f3b8b2', color: 'var(--bad)' }}>
          <b>{overdue.length} enquir{overdue.length === 1 ? 'y has' : 'ies have'} no owner.</b> Every enquiry needs a status and an owner within 1 working day (AC-ADM-18.1). <Link to="/admin/enquiries"><b>Open the inbox</b></Link>
        </div>
      )}
      <div className="grid">
        <div className="c7">
          <Panel title="Review queue" action={<Link to="/admin/review" className="small"><b>Open queue →</b></Link>}>
            <ul className="rel-list">
              {open.slice(0, 5).map((t) => (
                <li key={t.id}><span><Tag tone={t.priority === 'High' ? 'warn' : 'plain'}>{t.kind}</Tag> {t.title}</span><span className="small muted nowrap">{t.created}</span></li>
              ))}
              {!open.length && <li className="muted small">Queue is empty. Nice work.</li>}
            </ul>
          </Panel>
        </div>
        <div className="c5">
          <Panel title="Enquiries by age" action={<Link to="/admin/enquiries" className="small"><b>Inbox →</b></Link>}>
            <ul className="rel-list">
              {openEnq.slice(0, 6).map((e) => (
                <li key={e.ref}><span><span className="ref">{e.ref}</span> {e.type}</span><span className="small nowrap" style={{ color: e.owner === 'Unassigned' && e.received !== 'Just now' ? 'var(--bad)' : 'var(--muted)' }}>{e.received}</span></li>
              ))}
            </ul>
          </Panel>
        </div>
        <div className="c7">
          <Panel title="Agent status" action={<Link to="/admin/agents" className="small"><b>Monitor →</b></Link>}>
            <ul className="rel-list">
              {agents.map((a) => <li key={a.id}><span>{a.name}</span><AgentStatusTag s={agentStatus[a.id]} /></li>)}
            </ul>
            <div className="small muted" style={{ marginTop: 10 }}>AI usage this month: 38% of the monthly cap (demo). Alert at 80%.</div>
            <div className="progress" style={{ marginTop: 4 }}><span style={{ width: '38%' }} /></div>
          </Panel>
        </div>
        <div className="c5">
          <Panel title="Audit log (ADM-14)">
            <ul className="rel-list">
              {audit.slice(0, 6).map((a, i) => <li key={i} style={{ display: 'block' }}><div className="small">{a.action}</div><div className="meta">{a.time} · {a.who}</div></li>)}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}

// ---------- Review queue (ADM-05) ----------
function ReviewQueue() {
  const { decisions, decide } = useAdmin();
  const [kind, setKind] = useState('');
  const [showDone, setShowDone] = useState(false);
  const list = reviewTasks.filter((t) => (!kind || t.kind === kind) && (showDone || !decisions[t.id]));
  const [sel, setSel] = useState<string>(reviewTasks[0].id);
  const task = reviewTasks.find((t) => t.id === sel) ?? list[0];
  return (
    <div className="admin-stack">
      <div className="filters">
        <label>Type<select value={kind} onChange={(e) => setKind(e.target.value)}><option value="">All</option>{[...new Set(reviewTasks.map((t) => t.kind))].map((k) => <option key={k}>{k}</option>)}</select></label>
        <button className="chip" style={{ alignSelf: 'flex-end' }} aria-pressed={showDone} onClick={() => setShowDone((v) => !v)}>Show decided items</button>
        <span className="small muted" style={{ alignSelf: 'flex-end', paddingBottom: 6 }}>Agents write only to this queue. Nothing publishes without a person (FR-SRC-07).</span>
      </div>
      <div className="grid">
        <div className="c5">
          <div className="panel" style={{ overflow: 'hidden' }}>
            {list.map((t) => (
              <button key={t.id} className={`queue-item ${task?.id === t.id ? 'on' : ''}`} onClick={() => setSel(t.id)}>
                <div className="meta" style={{ marginBottom: 3 }}><Tag tone={t.priority === 'High' ? 'warn' : 'plain'}>{t.kind}</Tag><span>{t.country}</span>{decisions[t.id] && <Tag tone={decisions[t.id] === 'Rejected' ? 'bad' : 'good'}>{decisions[t.id]}</Tag>}</div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{t.title}</div>
                <div className="meta">{t.agent} · {t.created} · confidence {Math.round(t.confidence * 100)}%</div>
              </button>
            ))}
            {!list.length && <div className="empty" style={{ border: 0 }}>No tasks waiting.</div>}
          </div>
        </div>
        <div className="c7">{task && <ReviewDetail t={task} decision={decisions[task.id]} onDecide={(d) => decide(task.id, d)} />}</div>
      </div>
    </div>
  );
}

function ReviewDetail({ t, decision, onDecide }: { t: ReviewTask; decision?: Decision; onDecide: (d: Decision) => void }) {
  const [draft, setDraft] = useState(t.draft);
  const [editing, setEditing] = useState(false);
  return (
    <div className="panel panel-pad" key={t.id} style={{ display: 'grid', gap: 14 }}>
      <div className="meta"><span className="ref">{t.id}</span><Tag tone="plain">{t.kind}</Tag><span>Prompt {t.promptVersion}</span><span>Model confidence {Math.round(t.confidence * 100)}%</span></div>
      <h2 style={{ fontSize: 18 }}>{t.title}</h2>
      {t.flags && <div className="notice warn small">{t.flags.map((f) => <div key={f}>⚑ {f}</div>)}</div>}
      <div className="side-by-side">
        <div>
          <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Source: {t.sourceName}</div>
          <div className="source-box">{t.sourceExcerpt}</div>
        </div>
        <div>
          <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>AI draft</div>
          {editing ? <textarea className="source-box" style={{ width: '100%', minHeight: 120, font: 'inherit' }} value={draft} onChange={(e) => setDraft(e.target.value)} /> : <div className="source-box draft">{draft}</div>}
        </div>
      </div>
      <div>
        <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Extracted fields</div>
        <table className="data"><thead><tr><th>Field</th><th>Current</th><th>Proposed</th><th>Source span</th></tr></thead>
          <tbody>{t.fields.map((f) => <tr key={f.field}><td>{f.field}</td><td className="muted">{f.current ?? '—'}</td><td><b>{f.value}</b></td><td className="small muted">{f.span ? `“${f.span}”` : '—'}</td></tr>)}</tbody>
        </table>
      </div>
      {decision ? (
        <div className="confirm small"><b>{decision}.</b> Logged in the audit trail. {decision !== 'Rejected' && 'In the live product this would now publish or update the record.'}</div>
      ) : (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-accent btn-sm" onClick={() => onDecide(editing ? 'Edited and approved' : 'Approved')}>{editing ? 'Save and approve' : 'Approve'}</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setEditing((e) => !e)}>{editing ? 'Cancel edit' : 'Edit draft'}</button>
          <button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} onClick={() => onDecide('Rejected')}>Reject</button>
        </div>
      )}
    </div>
  );
}

// ---------- Enquiries (ADM-18) ----------
const ENQ_STATUSES: EnquiryStatus[] = ['New', 'Qualified', 'Forwarded', 'In discussion', 'Closed', 'Spam'];
function Enquiries() {
  const { enquiries, updateEnquiry } = useStore();
  const { log } = useAdmin();
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const list = enquiries.filter((e) => (!type || e.type === type) && (!status || e.status === status));
  const upd = (ref: string, patch: Parameters<typeof updateEnquiry>[1], what: string) => { updateEnquiry(ref, patch); log(`${what} on ${ref}`); };
  return (
    <div className="admin-stack">
      <div className="notice small">Every public form lands here. Try it: submit any form on the portal (for example on an opportunity page), then come back. Your submission appears at the top with a new reference.</div>
      <div className="filters">
        <label>Type<select value={type} onChange={(e) => setType(e.target.value)}><option value="">All</option>{[...new Set(enquiries.map((e) => e.type))].map((t) => <option key={t}>{t}</option>)}</select></label>
        <label>Status<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option>{ENQ_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
      </div>
      <div className="table-wrap panel">
        <table className="data stack">
          <thead><tr><th>Ref</th><th>Type</th><th>From</th><th>Related</th><th>Received</th><th>Owner</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {list.map((e) => (
              <Fragment key={e.ref}>
                <tr>
                  <td data-l="Ref"><span className="ref">{e.ref}</span></td>
                  <td data-l="Type">{e.type}</td>
                  <td data-l="From"><b>{e.name}</b><div className="sub">{e.organisation} · {e.country}</div></td>
                  <td data-l="Related" className="small">{e.related ? (e.related.startsWith('EBI-OPP') ? <Link to={`/opportunities/${e.related}`}>{e.related}</Link> : e.related.startsWith('EBI-REQ') ? <Link to={`/opportunities/requirements/${e.related}`}>{e.related}</Link> : e.related) : '—'}</td>
                  <td data-l="Received" className="nowrap" style={{ color: e.owner === 'Unassigned' && e.received !== 'Just now' && !['Closed', 'Spam'].includes(e.status) ? 'var(--bad)' : undefined }}>{e.received}</td>
                  <td data-l="Owner">
                    <select className="mini" value={e.owner} onChange={(x) => upd(e.ref, { owner: x.target.value }, `Assigned ${x.target.value}`)}>
                      {['Unassigned', 'S. Admin (demo)', 'R. Editor (demo)', 'Olmec deal team (demo)', 'Auto (honeypot)'].map((o) => <option key={o}>{o}</option>)}
                    </select>
                  </td>
                  <td data-l="Status">
                    <select className="mini" value={e.status} onChange={(x) => upd(e.ref, { status: x.target.value as EnquiryStatus }, `Status ${x.target.value}`)}>
                      {ENQ_STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                  <td><button className="btn btn-ghost btn-sm" onClick={() => setOpen(open === e.ref ? null : e.ref)}>{open === e.ref ? 'Close' : 'Open'}</button></td>
                </tr>
                {open === e.ref && (
                  <tr><td colSpan={8} style={{ background: '#f8f9fb' }}>
                    <div className="grid" style={{ gap: 14 }}>
                      <div className="c7">
                        <div className="small muted">Message</div><p style={{ whiteSpace: 'pre-line' }}>{e.message}</p><div className="small muted">{e.role} · {e.email}</div>
                        {Object.keys(e.fields).length > 0 && (<>
                          <div className="small muted" style={{ marginTop: 10 }}>Structured fields</div>
                          <table className="data metrics"><tbody>{Object.entries(e.fields).map(([k, v]) => <tr key={k}><th scope="row" className="ref">{k}</th><td>{v}</td></tr>)}</tbody></table>
                        </>)}
                        <div className="small muted" style={{ marginTop: 10 }}>Consent record ({e.consents.wordingVersion}, recorded {e.consents.recordedAt.replace('T', ' ')})</div>
                        <div className="chips" style={{ marginTop: 4 }}>
                          <Tag tone={e.consents.dataProcessing ? 'good' : 'bad'}>{e.consents.dataProcessing ? '✓' : '✕'} Data processing</Tag>
                          <Tag tone={e.consents.thirdPartyReferral ? 'good' : 'plain'}>{e.consents.thirdPartyReferral ? '✓' : '✕'} Third-party referral</Tag>
                          <Tag tone={e.consents.newsletter ? 'good' : 'plain'}>{e.consents.newsletter ? '✓' : '✕'} Newsletter</Tag>
                        </div>
                      </div>
                      <div className="c5" style={{ display: 'grid', gap: 8, alignContent: 'start' }}>
                        <div className="small muted">Route to {e.routedTo && <>· currently <b>{e.routedTo}</b></>}</div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {['Lister', 'Olmec deal team', 'Editorial', 'Olmec advisory (with consent)'].map((r) => (
                            <button key={r} className="btn btn-ghost btn-sm" disabled={(r === 'Olmec advisory (with consent)' || r === 'Lister') && !e.consents.thirdPartyReferral} title={!e.consents.thirdPartyReferral ? 'No third-party referral consent recorded' : undefined} onClick={() => upd(e.ref, { routedTo: r, status: 'Forwarded' }, `Forwarded to ${r}`)}>{r}</button>
                          ))}
                        </div>
                        <div className="small muted">Reply templates: acknowledgement, request more information, introduction, decline.</div>
                      </div>
                    </div>
                  </td></tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------- Content (ADM-03) ----------
const DRAFTS = [
  { slug: 'draft-ksa-pipeline-q4', headline: 'Saudi school pipeline passes 10,000 seats (draft)', type: 'intelligence', date: '2026-12-04', author: 'EduBI research desk', status: 'Scheduled' },
  { slug: 'draft-sandline-interview', headline: 'Interview: Sandline Schools on entering early years (draft)', type: 'interview', date: '2026-12-08', author: 'EduBI interviews desk', status: 'Awaiting quote approval' },
];
function Content() {
  const { articleStatus, setArticle } = useAdmin();
  const [type, setType] = useState('');
  const rows = [
    ...DRAFTS.map((d) => ({ ...d, live: false })),
    ...articles.map((a) => ({ slug: a.slug, headline: a.headline, type: a.type, date: a.date, author: a.author, status: 'Published', live: true, ai: a.aiAssisted })),
  ].filter((r) => !type || r.type === type);
  return (
    <div className="admin-stack">
      <div className="filters">
        <label>Type<select value={type} onChange={(e) => setType(e.target.value)}><option value="">All</option><option value="news">News</option><option value="feature">Feature</option><option value="intelligence">Market intelligence</option><option value="interview">Interview</option></select></label>
        <DemoButton label="New article" />
      </div>
      <DataTable rows={rows} rowKey={(r) => r.slug} initialSort={{ key: 'date', dir: -1 }} columns={[
        { key: 'h', label: 'Headline', sort: (r) => r.headline, render: (r) => <>{r.live ? <Link to={articleHref(r.slug)} className="title">{r.headline}</Link> : <b>{r.headline}</b>}<div className="sub">{r.author}{'ai' in r && r.ai ? ' · AI-assisted' : ''}</div></> },
        { key: 't', label: 'Type', sort: (r) => r.type, render: (r) => <Tag tone="plain">{r.type}</Tag> },
        { key: 'date', label: 'Date', sort: (r) => r.date, render: (r) => <span className="nowrap">{fmtDate(r.date)}</span> },
        { key: 's', label: 'Status', render: (r) => { const s = articleStatus[r.slug] ?? r.status; return <Tag tone={s === 'Published' ? 'good' : s === 'Unpublished' ? 'bad' : 'warn'}>{s}</Tag>; } },
        { key: 'a', label: 'Actions', render: (r) => { const s = articleStatus[r.slug] ?? r.status; return s === 'Published' ? <button className="btn btn-ghost btn-sm" onClick={() => setArticle(r.slug, 'Unpublished')}>Unpublish</button> : <button className="btn btn-ghost btn-sm" onClick={() => setArticle(r.slug, 'Published')}>Publish now</button>; } },
      ]} />
    </div>
  );
}

// ---------- Publishing controls (ADM-17) ----------
function Toggle({ k, label, note, locked }: { k: string; label: string; note: string; locked?: boolean }) {
  const { settings, toggle } = useAdmin();
  const on = locked ? false : settings[k];
  return (
    <div className="toggle-row">
      <div><b>{label}</b><div className="small muted">{note}</div></div>
      <button role="switch" aria-checked={on} disabled={locked} className={`switch ${on ? 'on' : ''}`} onClick={() => toggle(k)} title={locked ? 'Locked by policy' : undefined}><span /></button>
    </div>
  );
}
function Publishing() {
  return (
    <div className="grid">
      <div className="c7 admin-stack">
        <Panel title="Approval rules">
          <Toggle k="twoPerson" label="Two-person approval for listings and requirements" note="A second person approves before anything goes live (FR-MKT-05)." />
          <Toggle k="autoNews" label="Auto-publish high-confidence news briefs" note="Off by default. Planned for R3 with thresholds (FR-SRC-07)." />
          <Toggle k="autoDirectory" label="Auto-accept directory updates confirmed by the organisation" note="Off by default; confidence A only." />
          <Toggle k="never" label="Auto-publish listings, people, project status or transaction values" note="Never allowed. Locked by policy." locked />
        </Panel>
        <Panel title="Schedules">
          <Toggle k="agentsEnabled" label="Agent schedules enabled" note="News every 30 minutes, tenders every 2 hours, enrichment nightly." />
          <Toggle k="weeklyDigest" label="Weekly newsletter (Monday 07:00 GST)" note="Agent assembles; editor writes the intro and approves." />
        </Panel>
      </div>
      <div className="c5 admin-stack">
        <Panel title="AI budget cap">
          <div className="small muted">Usage this month (demo)</div>
          <div className="progress" style={{ margin: '6px 0' }}><span style={{ width: '38%' }} /></div>
          <div className="small">38% of the monthly cap used. Agents pause automatically at 100%.</div>
          <div style={{ marginTop: 10 }}><Toggle k="budgetAlert" label="Alert at 80%" note="Email to admins." /></div>
        </Panel>
        <Panel title="Scheduled items">
          <ul className="rel-list">{DRAFTS.map((d) => <li key={d.slug}><span>{d.headline}</span><span className="small muted nowrap">{fmtDate(d.date)}</span></li>)}</ul>
        </Panel>
      </div>
    </div>
  );
}

// ---------- Directory (ADM-04) ----------
function DirectoryAdmin() {
  const { verified, verify } = useAdmin();
  const [tab, setTab] = useState<'org' | 'inst'>('org');
  const [q, setQ] = useState('');
  const [hist, setHist] = useState<string | null>(null);
  const histOrg = organisations.find((o) => o.id === hist);
  return (
    <div className="admin-stack">
      <div className="tabs"><button aria-selected={tab === 'org'} onClick={() => setTab('org')}>Organisations ({organisations.length})</button><button aria-selected={tab === 'inst'} onClick={() => setTab('inst')}>Institutions ({institutions.length})</button></div>
      <div className="filters"><label className="grow">Search<input value={q} onChange={(e) => setQ(e.target.value)} /></label><DemoButton label="Add record" /><DemoButton label="Merge duplicates" ghost /></div>
      {tab === 'org' && histOrg && (
        <Panel title={`Field history and sources: ${histOrg.name} (${histOrg.id})`} action={<Link to={`/org/${histOrg.slug}?tab=fields`} className="small"><b>Open public profile →</b></Link>}>
          <FieldHistoryTable entityId={histOrg.id} facts={keyFactsWithProvenance(histOrg)} />
        </Panel>
      )}
      {tab === 'org' ? (
        <DataTable rows={organisations.filter((o) => o.name.toLowerCase().includes(q.toLowerCase()))} rowKey={(o) => o.slug} initialSort={{ key: 'ver', dir: 1 }} columns={[
          { key: 'n', label: 'Organisation', sort: (o) => o.name, render: (o) => <><Link to={`/org/${o.slug}`} className="title">{o.name}</Link><div className="sub">{o.types.join(', ')} · {countryShort(o.country)}</div></> },
          { key: 'c', label: 'Completeness', num: true, sort: (o) => o.completeness, render: (o) => `${o.completeness}%` },
          { key: 'cl', label: 'Claimed', render: (o) => (o.claimed ? <Tag tone="good">Claimed</Tag> : <Tag tone="plain">No</Tag>) },
          { key: 'ver', label: 'Last verified', sort: (o) => verified[o.slug] ?? o.lastVerified, render: (o) => <VerifiedCell date={verified[o.slug] ?? o.lastVerified} /> },
          { key: 'id', label: 'ID', render: (o) => <span className="ref">{o.id}</span> },
          { key: 'a', label: '', render: (o) => <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button className="btn btn-ghost btn-sm" onClick={() => setHist(hist === o.id ? null : o.id)}>{hist === o.id ? 'Hide history' : `History (${fieldHistory.filter((v) => v.entityId === o.id).length})`}</button><button className="btn btn-ghost btn-sm" disabled={!!verified[o.slug]} onClick={() => verify(o.slug)}>{verified[o.slug] ? 'Verified ✓' : 'Mark verified'}</button></div> },
        ]} />
      ) : (
        <DataTable rows={institutions.filter((o) => o.name.toLowerCase().includes(q.toLowerCase()))} rowKey={(i) => i.slug} columns={[
          { key: 'n', label: 'Institution', render: (i) => <><Link to={`/institution/${i.slug}`} className="title">{i.name}</Link><div className="sub">{getOrg(i.operator)?.name}</div></> },
          { key: 'cap', label: 'Capacity', num: true, render: (i) => fmtNum(i.capacity) },
          { key: 'e', label: 'Enrolment', num: true, render: (i) => <>{fmtNum(i.enrolment)} <Conf c={i.confidence} /></> },
          { key: 'v', label: 'Last verified', render: (i) => <VerifiedCell date={i.lastVerified} /> },
          { key: 'p', label: 'From project', render: (i) => (i.projectSlug ? <Link to={`/projects/${i.projectSlug}`}>Yes</Link> : '—') },
          { key: 'h', label: 'Field versions', num: true, render: (i) => fieldHistory.filter((v) => v.entityId === i.id).length },
        ]} />
      )}
    </div>
  );
}
function VerifiedCell({ date }: { date: string }) {
  const d = daysSince(date);
  return <span className="nowrap">{fmtDate(date)} <Tag tone={d <= 90 ? 'good' : d <= 180 ? 'warn' : 'bad'}>{d <= 0 ? 'today' : `${d}d`}</Tag></span>;
}

// ---------- Projects and transactions (ADM-04) ----------
const ALL_STATUSES: ProjectStatus[] = ['Announced', 'Planning approved', 'Under construction', 'Opening announced', 'Opened', 'Delayed', 'Cancelled'];
function ProjectsAdmin({ initial }: { initial: 'p' | 'd' }) {
  const { projStatus, setProj } = useAdmin();
  useSyncExternalStore(workflow.subscribe, workflow.version, workflow.version);
  const [edit, setEdit] = useState<string | null>(null);
  const [next, setNext] = useState<ProjectStatus>('Under construction');
  const [src, setSrc] = useState('');
  const [tab, setTab] = useState<'p' | 'd'>(initial);
  return (
    <div className="admin-stack">
      <div className="tabs"><button aria-selected={tab === 'p'} onClick={() => setTab('p')}>Projects ({projects.length})</button><button aria-selected={tab === 'd'} onClick={() => setTab('d')}>Transactions ({deals.length})</button></div>
      {tab === 'p' ? (
        <>
          {edit && (
            <div className="panel panel-pad" style={{ borderColor: 'var(--accent)' }}>
              <h3 style={{ fontSize: 15, marginBottom: 10 }}>Change status: {projects.find((p) => p.slug === edit)?.name}</h3>
              <div className="filters" style={{ margin: 0, border: 0, padding: 0 }}>
                <label>New status<select value={next} onChange={(e) => setNext(e.target.value as ProjectStatus)}>{ALL_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
                <label className="grow">Source (required)<select value={src} onChange={(e) => setSrc(e.target.value)}><option value="">Select a source</option>{sources.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}</select></label>
                <button className="btn btn-accent btn-sm" style={{ alignSelf: 'flex-end' }} disabled={!src} onClick={() => { setProj(edit, next, src); setEdit(null); setSrc(''); }}>Save change</button>
                <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-end' }} onClick={() => setEdit(null)}>Cancel</button>
              </div>
              {!src && <p className="small" style={{ color: 'var(--bad)', margin: '8px 0 0' }}>A status change without a source is blocked (AC-PRJ-02.1).</p>}
            </div>
          )}
          <DataTable rows={projects} rowKey={(p) => p.slug} columns={[
            { key: 'n', label: 'Project', render: (p) => <><Link to={`/projects/${p.slug}`} className="title">{p.name}</Link><div className="sub">{p.city}, {countryShort(p.country)} · {p.history.length} sourced status changes</div></> },
            { key: 's', label: 'Status', render: (p) => <ProjectStatusTag s={projStatus[p.slug] ?? p.status} /> },
            { key: 'c', label: 'Conf.', render: (p) => <Conf c={p.confidence} /> },
            { key: 'o', label: 'Opens', num: true, render: (p) => p.openingYear },
            { key: 'a', label: '', render: (p) => <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button className="btn btn-ghost btn-sm" onClick={() => { setEdit(p.slug); setNext(projStatus[p.slug] ?? p.status); }}>Change status</button>{(projStatus[p.slug] ?? p.status) === 'Opened' && !p.institution && <DemoButton label="Convert to institution" ghost />}</div> },
          ]} />
        </>
      ) : (
        <DataTable rows={deals} rowKey={(d) => d.slug} initialSort={{ key: 'd', dir: -1 }} columns={[
          { key: 'd', label: 'Date', sort: (d) => d.date, render: (d) => <span className="nowrap">{fmtDate(d.date)}</span> },
          { key: 't', label: 'Transaction', render: (d) => <><Link to={`/deals/${d.slug}`} className="title">{d.title}</Link><div className="sub">{d.sourceIds.length} source(s)</div></> },
          { key: 'v', label: 'USD', num: true, render: (d) => fmtUsd(d.value) },
          { key: 'c', label: 'Conf.', render: (d) => <Conf c={d.confidence} /> },
          { key: 's', label: 'Status', render: (d) => <StatusTag s={d.status} /> },
          { key: 'e', label: 'Editor', render: () => <Tag tone="good">Approved</Tag> },
        ]} />
      )}
    </div>
  );
}

// ---------- Data verification (FR-DATA-03/04, ADM-19) ----------
function Verification() {
  const { verified } = useAdmin();
  const rows = organisations.map((o) => ({ o, d: daysSince(verified[o.slug] ?? o.lastVerified) }));
  const fresh = rows.filter((r) => r.d <= 90).length, aging = rows.filter((r) => r.d > 90 && r.d <= 180).length, stale = rows.filter((r) => r.d > 180).length;
  const facts = organisations.flatMap((o) => o.keyFacts);
  const mix = (['A', 'B', 'C'] as const).map((c) => ({ c, n: facts.filter((f) => f.confidence === c).length }));
  const byCountry = countries.map((c) => {
    const os = organisations.filter((o) => o.country === c.iso);
    return { c, n: os.length, avg: os.length ? Math.round(os.reduce((s, o) => s + o.completeness, 0) / os.length) : 0, srcs: sources.filter((s) => s.country === c.iso).length };
  }).filter((x) => x.n);
  return (
    <div className="admin-stack">
      <div className="kpis">
        <Kpi label="Verified in last 90 days" value={String(fresh)} note="organisations" />
        <Kpi label="Verified 90–180 days ago" value={String(aging)} />
        <Kpi label="Older than 180 days" value={String(stale)} note="Re-verification due" />
        <Kpi label="Average completeness" value={`${Math.round(organisations.reduce((s, o) => s + o.completeness, 0) / organisations.length)}%`} />
      </div>
      <div className="grid">
        <div className="c5">
          <Panel title="Confidence mix of key figures">
            {mix.map((m) => (
              <div key={m.c} className="bar-row" style={{ marginBottom: 8 }}><span><Conf c={m.c} /> {m.c === 'A' ? 'Confirmed' : m.c === 'B' ? 'Reliable source' : 'Estimate'}</span><div className="bar-track"><div className="bar-fill accent" style={{ width: `${(m.n / facts.length) * 100}%` }} /></div><span className="num">{m.n}</span></div>
            ))}
          </Panel>
        </div>
        <div className="c7">
          <Panel title="Coverage by country">
            <table className="data"><thead><tr><th>Country</th><th>Coverage</th><th className="num">Organisations</th><th className="num">Avg. completeness</th><th className="num">Sources</th></tr></thead>
              <tbody>{byCountry.map((x) => <tr key={x.c.iso}><td>{x.c.name}</td><td><Tag tone={x.c.coverage === 'primary' ? 'accent' : 'plain'}>{x.c.coverage}</Tag></td><td className="num">{x.n}</td><td className="num">{x.avg}%</td><td className="num">{x.srcs}</td></tr>)}</tbody>
            </table>
          </Panel>
        </div>
      </div>
      <Panel title="Re-verification queue (oldest first)">
        <ul className="rel-list">
          {[...rows].sort((a, b) => b.d - a.d).slice(0, 8).map(({ o, d }) => <li key={o.slug}><Link to={`/org/${o.slug}`}>{o.name}</Link><span className="small nowrap"><VerifiedCell date={verified[o.slug] ?? o.lastVerified} /> <span className="muted">({d} days)</span></span></li>)}
        </ul>
      </Panel>
    </div>
  );
}

// ---------- Listings (ADM-12) ----------
function ListingsAdmin() {
  const { listingFlow, setListing, settings } = useAdmin();
  const rows = [
    { ref: 'EBI-OPP-1017', title: 'Nursery group for sale, Abu Dhabi', category: 'SALE' as const, origin: 'authorised_third_party' as const, country: 'AE' as const, expires: '—', base: 'Draft' as Workflow },
    ...listings.map((l) => ({ ref: l.ref, title: l.title, category: l.category, origin: l.origin, country: l.country, expires: fmtDate(l.expires), base: (l.status === 'Live' ? 'Published' : l.status) as Workflow })),
  ];
  const next: Record<Workflow, Workflow[]> = {
    Draft: ['In review'], 'In review': ['Approved', 'Draft'], Approved: ['Published'], Published: ['Under offer', 'Closed', 'Expired'], 'Under offer': ['Published', 'Closed'], Closed: [], Expired: ['Published'],
  };
  return (
    <div className="admin-stack">
      <div className="notice small">Workflow: draft → review → approve (second person{settings.twoPerson ? ', required' : ''}) → publish, with a 6-month expiry. A listing cannot publish without an origin; authorised listings need an authority record and publicly reported ones need a source URL (AC-MKT-16.1).</div>
      <DataTable rows={rows} rowKey={(r) => r.ref} columns={[
        { key: 'r', label: 'Listing', render: (r) => <><span className="ref">{r.ref}</span><div>{r.ref === 'EBI-OPP-1017' ? <b>{r.title}</b> : <Link to={`/opportunities/${r.ref}`} className="title">{r.title}</Link>}</div><div className="sub">{categoryLabels[r.category]} · {countryShort(r.country)}</div></> },
        { key: 'o', label: 'Origin', render: (r) => <OriginBadge o={r.origin} /> },
        { key: 'au', label: 'Authority / source', render: (r) => <span className="small">{r.origin === 'publicly_reported' ? 'Source URL recorded' : r.origin === 'olmec_mandate' ? 'Olmec mandate letter' : 'Call or document recorded'} ✓</span> },
        { key: 'e', label: 'Expires', render: (r) => <span className="nowrap small">{r.expires}</span> },
        { key: 's', label: 'Stage', render: (r) => { const s = listingFlow[r.ref] ?? r.base; return <Tag tone={s === 'Published' ? 'good' : s === 'In review' || s === 'Approved' ? 'warn' : s === 'Closed' || s === 'Expired' ? 'plain' : 'info'}>{s}</Tag>; } },
        { key: 'a', label: 'Actions', render: (r) => { const s = listingFlow[r.ref] ?? r.base; return <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{next[s].map((n) => <button key={n} className="btn btn-ghost btn-sm" onClick={() => setListing(r.ref, n)}>{n === 'Approved' ? 'Approve (2nd person)' : n === 'In review' ? 'Send to review' : n === 'Draft' ? 'Return to draft' : n === 'Published' && s === 'Expired' ? 'Renew 6 months' : n}</button>)}</div>; } },
      ]} />
    </div>
  );
}

function RequirementsAdmin() {
  return (
    <div className="admin-stack">
      <div className="notice small">Requirements are published anonymised. Matching to listings is manual in this release; alerts come in R2.</div>
      <DataTable rows={requirements} rowKey={(r) => r.ref} columns={[
        { key: 'r', label: 'Requirement', render: (r) => <><span className="ref">{r.ref}</span><div><Link to={`/opportunities/requirements/${r.ref}`} className="title">{r.title}</Link></div></> },
        { key: 't', label: 'Type', render: (r) => <Tag tone="info">{r.requirementType}</Tag> },
        { key: 'm', label: 'Markets', render: (r) => r.countries.map(countryShort).join(', ') },
        { key: 'tk', label: 'Ticket', render: (r) => <span className="nowrap">{r.ticketBand}</span> },
        { key: 'o', label: 'Origin', render: (r) => <OriginBadge o={r.origin} /> },
        { key: 'n', label: 'Name shown', render: () => <Tag tone="plain">No (anonymised)</Tag> },
        { key: 'mt', label: 'Possible matches', num: true, render: (r) => listings.filter((l) => r.countries.includes(l.country) && r.segments.includes(l.segment)).length },
      ]} />
      <p className="small muted">Origin labels: {Object.values(originInfo).map((o) => o.badge).join(', ')}.</p>
    </div>
  );
}

// ---------- Sources (ADM-07) ----------
function SourcesAdmin() {
  const { sourcePerm, setSource } = useAdmin();
  return (
    <div className="admin-stack">
      <div className="notice small">Agents fetch only sources marked Allowed, respect robots.txt and rate limits, and never copy full text (FR-SRC-01 to 05).</div>
      <DataTable rows={sources} rowKey={(s) => s.id} columns={[
        { key: 'n', label: 'Source', render: (s) => <><b>{s.name}</b><div className="sub">{s.type}</div></> },
        { key: 'c', label: 'Country', render: (s) => (s.country === 'Multi' ? 'Multiple' : countryShort(s.country)) },
        { key: 'r', label: 'Reliability', render: (s) => <Tag tone={s.reliability === 'High' ? 'good' : s.reliability === 'Medium' ? 'info' : 'warn'}>{s.reliability}</Tag> },
        { key: 'f', label: 'Last fetched', render: (s) => <span className="small nowrap">{s.lastFetched}</span> },
        { key: 'i', label: 'Items this month', num: true, render: (s) => s.itemsThisMonth },
        { key: 'p', label: 'Permission', render: (s) => (
          <select className="mini" value={sourcePerm[s.id]} onChange={(e) => setSource(s.id, e.target.value)}>
            {['Allowed', 'Allowed (headlines only)', 'Pending', 'Blocked'].map((p) => <option key={p}>{p}</option>)}
          </select>
        ) },
      ]} />
      <div><DemoButton label="Add source" /></div>
    </div>
  );
}

// ---------- Agents (ADM-06) ----------
function AgentStatusTag({ s }: { s: string }) {
  return <Tag tone={s === 'Running' ? 'good' : s === 'Paused' ? 'warn' : 'bad'}>{s === 'Running' ? '● ' : ''}{s}</Tag>;
}
function AgentsAdmin() {
  const { agentStatus, setAgent } = useAdmin();
  const [filter, setFilter] = useState('');
  const logRows = useMemo(() => agentLog.filter((l) => !filter || l.level === filter), [filter]);
  return (
    <div className="admin-stack">
      <div className="cards">
        {agents.map((a) => (
          <article key={a.id} className="card">
            <div className="row" style={{ justifyContent: 'space-between' }}><h3>{a.name}</h3><AgentStatusTag s={agentStatus[a.id]} /></div>
            <p className="small muted" style={{ margin: 0 }}>{a.purpose}</p>
            <dl>
              <dt>Runs today</dt><dd>{a.runsToday}</dd>
              <dt>Items proposed (7 days)</dt><dd>{a.itemsProposed}</dd>
              <dt>Approval rate</dt><dd>{Math.round(a.approvalRate * 100)}%</dd>
              <dt>Errors today</dt><dd style={{ color: a.errors ? 'var(--bad)' : undefined }}>{a.errors}</dd>
              <dt>Prompt version</dt><dd className="ref">{a.promptVersion}</dd>
              <dt>Last run</dt><dd>{a.lastRun}</dd>
            </dl>
            <div className="foot">
              <span>Writes to review queue only</span>
              {agentStatus[a.id] === 'Running'
                ? <button className="btn btn-ghost btn-sm" onClick={() => setAgent(a.id, 'Paused')}>Pause</button>
                : <button className="btn btn-accent btn-sm" onClick={() => setAgent(a.id, 'Running')}>Resume</button>}
            </div>
          </article>
        ))}
      </div>
      <Panel title="Activity log (today)" action={
        <div className="chips">{[['', 'All'], ['info', 'Info'], ['warn', 'Warnings'], ['error', 'Errors']].map(([k, l]) => <button key={k} className="chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>)}</div>
      }>
        <table className="data">
          <thead><tr><th>Time</th><th>Agent</th><th>Event</th></tr></thead>
          <tbody>{logRows.map((l, i) => <tr key={i}><td className="nowrap">{l.time}</td><td className="nowrap">{l.agent}</td><td><Tag tone={l.level === 'error' ? 'bad' : l.level === 'warn' ? 'warn' : 'plain'}>{l.level}</Tag> {l.event}</td></tr>)}</tbody>
        </table>
      </Panel>
    </div>
  );
}

// ---------- Newsletter management (ADM-09, FR-NL-01–04) ----------
function NewsletterAdmin() {
  const { subscribers } = useStore();
  const { log } = useAdmin();
  useSyncExternalStore(workflow.subscribe, workflow.version, workflow.version);
  const issue = nextIssue();
  const [excluded, setExcluded] = useState<string[]>([]);
  const [state, setState] = useState<'Draft' | 'Approved' | 'Scheduled'>('Draft');
  const stories = issue.stories.filter((a) => !excluded.includes(a.slug));
  return (
    <div className="admin-stack">
      <div className="kpis">
        <Kpi label="Subscribers (this session)" value={String(subscribers.length)} note={`${subscribers.filter((s) => s.status === 'Pending confirmation').length} pending double opt-in`} />
        <Kpi label="Stories queued" value={String(stories.length)} note="Approved news from the last 7 days" />
        <Kpi label="New or updated projects" value={String(issue.newProjects.length)} note="Last 14 days" />
        <Kpi label="Issue status" value={state} note={`Monday ${fmtDate(issue.date)}, 07:00 GST`} />
      </div>
      <div className="grid">
        <div className="c12">
          <Panel title={`Next issue: ${fmtDate(issue.date)}`} action={
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-ghost btn-sm" disabled={state !== 'Draft'} onClick={() => { setState('Approved'); log(`Approved newsletter issue of ${issue.date} (${stories.length} stories)`); }}>Approve content</button>
              <button className="btn btn-accent btn-sm" disabled={state !== 'Approved'} onClick={() => { setState('Scheduled'); log(`Scheduled newsletter issue of ${issue.date} for 07:00 GST (simulation: nothing is sent)`); }}>Schedule send</button>
            </div>
          }>
            <div className="nl-preview">
              <div className="nl-mast">The EduBI Weekly · {fmtDate(issue.date)} <span className="small">Preview · demonstration</span></div>
              <h3>Top stories</h3>
              <ul className="rel-list">
                {issue.stories.map((a) => (
                  <li key={a.slug} style={{ opacity: excluded.includes(a.slug) ? 0.45 : 1 }}>
                    <span><Link to={articleHref(a.slug)}><b>{a.headline}</b></Link>{a.newsletterReady && <> <Tag tone="accent">From agent workflow</Tag></>}<div className="meta">{fmtDate(a.date)} · {a.topic}</div></span>
                    {state === 'Draft' && <button className="btn btn-ghost btn-sm" onClick={() => setExcluded((x) => (x.includes(a.slug) ? x.filter((y) => y !== a.slug) : [...x, a.slug]))}>{excluded.includes(a.slug) ? 'Include' : 'Exclude'}</button>}
                  </li>
                ))}
              </ul>
              <h3>New and updated projects</h3>
              <ul className="rel-list">{issue.newProjects.slice(0, 5).map((p) => <li key={p.id}><Link to={`/projects/${p.slug}`}>{p.name}</Link><ProjectStatusTag s={p.status} /></li>)}</ul>
              <h3>New opportunities</h3>
              <ul className="rel-list">{issue.newOpps.slice(0, 4).map((l) => <li key={l.ref}><Link to={`/opportunities/${l.ref}`}>{l.title}</Link><span className="ref">{l.ref}</span></li>)}{!issue.newOpps.length && <li className="muted small">None in the last 14 days.</li>}</ul>
              <h3>Tenders closing soon</h3>
              <ul className="rel-list">{issue.openTenders.map((t) => <li key={t.id}><Link to={`/opportunities/tenders/${t.slug}`}>{t.title}</Link><span className="small nowrap">{fmtDate(t.deadline)}</span></li>)}</ul>
            </div>
          </Panel>
        </div>
        <div className="c12">
          <Panel title="Subscribers and consent records">
            <div className="table-wrap"><table className="data stack">
              <thead><tr><th>Email</th><th>Markets</th><th>Source</th><th>Consent</th><th>Status</th></tr></thead>
              <tbody>{subscribers.map((s) => (
                <tr key={s.email}>
                  <td data-l="Email" className="small">{s.email}{s.orgType && <div className="sub">{s.orgType}</div>}</td>
                  <td data-l="Markets" className="small">{s.markets.join(', ') || 'All'}</td>
                  <td data-l="Source" className="small">{s.source}</td>
                  <td data-l="Consent" className="small nowrap">{s.consentAt.replace('T', ' ')}</td>
                  <td data-l="Status"><Tag tone={s.status === 'Confirmed' ? 'good' : 'warn'}>{s.status}</Tag></td>
                </tr>
              ))}</tbody>
            </table></div>
            <p className="small muted" style={{ marginBottom: 0 }}>Sign-ups from the homepage, the newsletter page and enquiry forms (when the newsletter box is ticked) appear here. Sending is simulated.</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}

// ---------- Corrections queue (ADM-16, FR-ENQ-09) ----------
function CorrectionsAdmin() {
  const { enquiries, updateEnquiry } = useStore();
  const { log, verified } = useAdmin();
  const [done, setDone] = useState<Record<string, string>>({});
  const corrections = enquiries.filter((e) => e.type === 'Correction or takedown');
  const stale = organisations.filter((o) => daysSince(verified[o.slug] ?? o.lastVerified) > 180);
  const decide = (ref: string, d: string) => { setDone((x) => ({ ...x, [ref]: d })); updateEnquiry(ref, { status: 'Closed', owner: ME }); log(`${d} correction ${ref}`); };
  return (
    <div className="admin-stack">
      <div className="notice small">Corrections from readers and organisations, and records whose verification is overdue. Accepting a correction creates a new field version with the reader’s evidence as the source; the old value stays in the history.</div>
      <Panel title={`Reader and organisation corrections (${corrections.length})`}>
        <table className="data stack">
          <thead><tr><th>Ref</th><th>From</th><th>Page</th><th>Requested change</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {corrections.map((e) => (
              <tr key={e.ref}>
                <td data-l="Ref"><span className="ref">{e.ref}</span></td>
                <td data-l="From"><b>{e.name}</b><div className="sub">{e.organisation}</div></td>
                <td data-l="Page" className="small">{e.related?.startsWith('/') ? <Link to={e.related}>{e.related}</Link> : e.related ?? '—'}</td>
                <td data-l="Requested change" className="small">{e.message}</td>
                <td data-l="Status">{done[e.ref] ? <Tag tone={done[e.ref] === 'Accepted' ? 'good' : 'plain'}>{done[e.ref]}</Tag> : <StatusTag s={e.status} />}</td>
                <td>{!done[e.ref] && e.status !== 'Closed' ? <div style={{ display: 'flex', gap: 6 }}><button className="btn btn-accent btn-sm" onClick={() => decide(e.ref, 'Accepted')}>Accept</button><button className="btn btn-ghost btn-sm" onClick={() => decide(e.ref, 'Declined')}>Decline</button></div> : <span className="small muted">Resolved</span>}</td>
              </tr>
            ))}
            {!corrections.length && <tr><td colSpan={6} className="muted">No corrections. Submit one from any page with “Report a correction”.</td></tr>}
          </tbody>
        </table>
      </Panel>
      <Panel title={`Verification overdue (${stale.length})`} action={<Link to="/admin/verification" className="small"><b>Verification dashboard →</b></Link>}>
        <ul className="rel-list">{stale.map((o) => <li key={o.id}><Link to={`/org/${o.slug}`}>{o.name}</Link><VerifiedCell date={verified[o.slug] ?? o.lastVerified} /></li>)}{!stale.length && <li className="muted small">Nothing overdue.</li>}</ul>
      </Panel>
    </div>
  );
}

// ---------- Tender management (ADM-04, FR-TND) ----------
function TendersAdmin() {
  const { log } = useAdmin();
  const [status, setStatus] = useState<Record<string, string>>({});
  const [featured, setFeatured] = useState<Record<string, boolean>>({});
  return (
    <div className="admin-stack">
      <div className="notice small">Tenders are curated: the tender agent proposes candidates (see the approval queue); editors publish selected ones and keep deadlines current. Tenders past their deadline close automatically.</div>
      <DataTable rows={tenders} rowKey={(t) => t.id} initialSort={{ key: 'dl', dir: 1 }} columns={[
        { key: 't', label: 'Tender', sort: (t) => t.title, render: (t) => <><span className="ref">{t.id}</span><div><Link to={`/opportunities/tenders/${t.slug}`} className="title">{t.title}</Link></div><div className="sub">{t.issuer} · {countryShort(t.country)} · {t.category}</div></> },
        { key: 'p', label: 'Published', sort: (t) => t.published, render: (t) => <span className="nowrap small">{fmtDate(t.published)}</span> },
        { key: 'dl', label: 'Deadline', sort: (t) => t.deadline, render: (t) => { const d = daysUntil(t.deadline); return <span className="nowrap small">{fmtDate(t.deadline)} <b style={{ color: d <= 14 && d >= 0 ? 'var(--bad)' : undefined }}>({d}d)</b></span>; } },
        { key: 'v', label: 'Est. value', render: (t) => <span className="small">{t.estValue ?? '—'}</span> },
        { key: 's', label: 'Status', render: (t) => (
          <select className="mini" value={status[t.id] ?? t.status} onChange={(e) => { const v = e.target.value as typeof t.status; commit((d) => { const x = d.tenders.find((y) => y.id === t.id); if (x) x.status = v; }); setStatus((x) => ({ ...x, [t.id]: v })); log(`Set tender ${t.id} status to ${v}`); }}>
            {['Open', 'Closing soon', 'Closed', 'Awarded'].map((s) => <option key={s}>{s}</option>)}
          </select>
        ) },
        { key: 'f', label: 'Newsletter', render: (t) => <button className="chip" aria-pressed={!!featured[t.id]} onClick={() => { setFeatured((x) => ({ ...x, [t.id]: !x[t.id] })); log(`${featured[t.id] ? 'Removed' : 'Featured'} tender ${t.id} ${featured[t.id] ? 'from' : 'in'} the newsletter`); }}>{featured[t.id] ? 'Featured ✓' : 'Feature'}</button> },
      ]} />
    </div>
  );
}

// ---------- Audit and change history (ADM-14, FR-DATA-01) ----------
function AuditAdmin() {
  const { audit } = useAdmin();
  useSyncExternalStore(workflow.subscribe, workflow.version, workflow.version);
  const [kind, setKind] = useState('');
  const [q, setQ] = useState('');
  const entName = (id: string) => organisations.find((o) => o.id === id || o.slug === id)?.name ?? institutions.find((i) => i.id === id || i.slug === id)?.name ?? id;
  const rows = [
    ...audit.map((a, i) => ({ key: `a${i}`, when: a.time, sortKey: `9999-${String(10000 - i).padStart(5, '0')}`, type: 'Admin action', who: a.who, what: a.action, source: '—' })),
    ...fieldHistory.map((v, i) => ({ key: `f${i}`, when: fmtDate(v.validFrom), sortKey: v.validFrom, type: 'Field version', who: v.acceptedBy, what: `${entName(v.entityId)} (${v.entityId}): ${v.field} = “${v.value}”${v.validTo ? ` (superseded ${fmtDate(v.validTo)})` : ' (current)'}`, source: sourceName(v.sourceId) })),
    ...changeEvents.map((c) => ({ key: c.id, when: fmtDate(c.date), sortKey: c.date, type: 'Business event', who: 'Editorial (demo)', what: `${c.id} · ${entName(c.entity.id)}: ${c.type}. ${c.text}`, source: sourceName(c.sourceId) })),
    ...projects.flatMap((p) => p.history.map((h, i) => ({ key: `${p.id}-${i}`, when: fmtDate(h.date), sortKey: h.date, type: 'Project status', who: 'Editorial (demo)', what: `${p.id} ${p.name}: ${h.status}`, source: sourceName(h.sourceId) }))),
  ].filter((r) => (!kind || r.type === kind) && (!q || r.what.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => b.sortKey.localeCompare(a.sortKey));
  return (
    <div className="admin-stack">
      <div className="notice small">One chronological record of what changed, who accepted it and on what source. Values are versioned, never overwritten, so any record can be shown as it was on a past date.</div>
      <div className="filters">
        <label>Type<select value={kind} onChange={(e) => setKind(e.target.value)}><option value="">All</option>{['Admin action', 'Field version', 'Business event', 'Project status'].map((k) => <option key={k}>{k}</option>)}</select></label>
        <label className="grow">Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Record name, ID or field" /></label>
        <span className="small muted" style={{ alignSelf: 'flex-end', paddingBottom: 6 }}>{rows.length} entries</span>
      </div>
      <div className="table-wrap panel">
        <table className="data stack">
          <thead><tr><th>When</th><th>Type</th><th>Change</th><th>Accepted by</th><th>Source</th></tr></thead>
          <tbody>{rows.slice(0, 150).map((r) => (
            <tr key={r.key}>
              <td data-l="When" className="nowrap small">{r.when}</td>
              <td data-l="Type"><Tag tone={r.type === 'Admin action' ? 'accent' : r.type === 'Field version' ? 'info' : 'plain'}>{r.type}</Tag></td>
              <td data-l="Change" className="small">{r.what}</td>
              <td data-l="Accepted by" className="small nowrap">{r.who}</td>
              <td data-l="Source" className="small">{r.source}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}
