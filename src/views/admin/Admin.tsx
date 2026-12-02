'use client';
// Prototype administration dashboard (PRD section 14). Everything happens in memory in this
// browser tab: no login, no database, nothing is published anywhere.
import { createContext, Fragment, useContext, useMemo, useState, type ReactNode } from 'react';
import { Link, useRoute } from '@/lib/router';
import { useStore } from '@/lib/store';
import { articleHref, countryShort, getOrg, orgName } from '@/lib/graph';
import { daysSince, fmtDate, fmtNum, fmtUsd } from '@/lib/format';
import { agentLog, agents, reviewTasks, type EnquiryStatus, type ReviewTask } from '@/data/admin';
import { articles } from '@/data/articles';
import { countries, sources } from '@/data/countries';
import { categoryLabels, listings, originInfo, requirements } from '@/data/marketplace';
import { institutions, organisations } from '@/data/organisations';
import { deals, projects } from '@/data/projects-deals';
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
const useAdmin = () => useContext(Ctx)!;
const ME = 'S. Admin (demo)';

function AdminProvider({ children }: { children: ReactNode }) {
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [agentStatus, setAgentStatus] = useState<Record<string, 'Running' | 'Paused' | 'Error'>>(Object.fromEntries(agents.map((a) => [a.id, a.status])));
  const [sourcePerm, setSourcePerm] = useState<Record<string, string>>(Object.fromEntries(sources.map((s) => [s.id, s.permission])));
  const [articleStatus, setArticleStatus] = useState<Record<string, string>>({});
  const [listingFlow, setListingFlow] = useState<Record<string, Workflow>>({ 'EBI-OPP-1016': 'In review' });
  const [verified, setVerified] = useState<Record<string, string>>({});
  const [projStatus, setProjStatus] = useState<Record<string, ProjectStatus>>({});
  const [settings, setSettings] = useState<Record<string, boolean>>({ twoPerson: true, autoNews: false, autoDirectory: false, agentsEnabled: true, weeklyDigest: true, budgetAlert: true });
  const [audit, setAudit] = useState<{ time: string; who: string; action: string }[]>([
    { time: '2 Dec, 07:20', who: 'R. Editor (demo)', action: 'Approved news draft RT-4013 and published it' },
    { time: '1 Dec, 18:05', who: ME, action: 'Forwarded enquiry EBI-ENQ-25860 to lister of EBI-OPP-1004' },
    { time: '1 Dec, 16:41', who: 'R. Editor (demo)', action: 'Qualified advisory request EBI-ENQ-25866; consent recorded' },
  ]);
  const log = (action: string) => setAudit((a) => [{ time: 'Just now', who: ME, action }, ...a]);
  const value: AdminState = {
    decisions, decide: (id, d) => { setDecisions((x) => ({ ...x, [id]: d })); log(`${d} review task ${id}`); },
    agentStatus, setAgent: (id, s) => { setAgentStatus((x) => ({ ...x, [id]: s })); log(`${s === 'Paused' ? 'Paused' : 'Resumed'} agent "${agents.find((a) => a.id === id)?.name}"`); },
    sourcePerm, setSource: (id, p) => { setSourcePerm((x) => ({ ...x, [id]: p })); log(`Set permission of source "${sources.find((s) => s.id === id)?.name}" to ${p}`); },
    articleStatus, setArticle: (slug, s) => { setArticleStatus((x) => ({ ...x, [slug]: s })); log(`Set article "${slug}" to ${s}`); },
    listingFlow, setListing: (ref, w) => { setListingFlow((x) => ({ ...x, [ref]: w })); log(`Moved listing ${ref} to ${w}`); },
    verified, verify: (slug) => { setVerified((x) => ({ ...x, [slug]: '2026-12-02' })); log(`Marked ${orgName(slug)} as verified`); },
    projStatus, setProj: (slug, s, src) => { setProjStatus((x) => ({ ...x, [slug]: s })); log(`Changed project "${slug}" status to ${s} (source: ${src})`); },
    settings, toggle: (k) => { setSettings((x) => ({ ...x, [k]: !x[k] })); log(`Toggled setting "${k}"`); },
    audit, log,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// ---------- Layout ----------
const SECTIONS: { id: string; label: string; group: string; adm: string }[] = [
  { id: '', label: 'Overview', group: 'Home', adm: 'ADM-01' },
  { id: 'review', label: 'AI content awaiting approval', group: 'Home', adm: 'ADM-05' },
  { id: 'enquiries', label: 'Enquiry inbox', group: 'Home', adm: 'ADM-18' },
  { id: 'content', label: 'News and content', group: 'Content', adm: 'ADM-03' },
  { id: 'publishing', label: 'Publishing controls', group: 'Content', adm: 'ADM-17' },
  { id: 'directory', label: 'Companies and institutions', group: 'Data', adm: 'ADM-04' },
  { id: 'projects', label: 'Projects and transactions', group: 'Data', adm: 'ADM-04' },
  { id: 'verification', label: 'Data verification', group: 'Data', adm: 'ADM-19' },
  { id: 'listings', label: 'Investment listings', group: 'Marketplace', adm: 'ADM-12' },
  { id: 'requirements', label: 'Investor requirements', group: 'Marketplace', adm: 'ADM-12' },
  { id: 'sources', label: 'Source management', group: 'AI and sources', adm: 'ADM-07' },
  { id: 'agents', label: 'AI agent activity', group: 'AI and sources', adm: 'ADM-06' },
];

export function AdminApp() {
  return <AdminProvider><AdminLayout /></AdminProvider>;
}

function AdminLayout() {
  const { parts } = useRoute();
  const sec = parts[1] ?? '';
  const { enquiries } = useStore();
  const { decisions } = useAdmin();
  const openTasks = reviewTasks.filter((t) => !decisions[t.id]).length;
  const newEnq = enquiries.filter((e) => e.status === 'New').length;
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
            <span className="demo-note">● Prototype: no login, changes stay in this browser tab</span>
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
          {current.id === 'projects' && <ProjectsAdmin />}
          {current.id === 'verification' && <Verification />}
          {current.id === 'listings' && <ListingsAdmin />}
          {current.id === 'requirements' && <RequirementsAdmin />}
          {current.id === 'sources' && <SourcesAdmin />}
          {current.id === 'agents' && <AgentsAdmin />}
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
                      <div className="c7"><div className="small muted">Message</div><p style={{ whiteSpace: 'pre-line' }}>{e.message}</p><div className="small muted">{e.role} · {e.email}</div></div>
                      <div className="c5" style={{ display: 'grid', gap: 8, alignContent: 'start' }}>
                        <div className="small muted">Route to {e.routedTo && <>· currently <b>{e.routedTo}</b></>}</div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {['Lister', 'Olmec deal team', 'Editorial', 'Olmec advisory (with consent)'].map((r) => (
                            <button key={r} className="btn btn-ghost btn-sm" onClick={() => upd(e.ref, { routedTo: r, status: 'Forwarded' }, `Forwarded to ${r}`)}>{r}</button>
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
  return (
    <div className="admin-stack">
      <div className="tabs"><button aria-selected={tab === 'org'} onClick={() => setTab('org')}>Organisations ({organisations.length})</button><button aria-selected={tab === 'inst'} onClick={() => setTab('inst')}>Institutions ({institutions.length})</button></div>
      <div className="filters"><label className="grow">Search<input value={q} onChange={(e) => setQ(e.target.value)} /></label><DemoButton label="Add record" /><DemoButton label="Merge duplicates" ghost /></div>
      {tab === 'org' ? (
        <DataTable rows={organisations.filter((o) => o.name.toLowerCase().includes(q.toLowerCase()))} rowKey={(o) => o.slug} initialSort={{ key: 'ver', dir: 1 }} columns={[
          { key: 'n', label: 'Organisation', sort: (o) => o.name, render: (o) => <><Link to={`/org/${o.slug}`} className="title">{o.name}</Link><div className="sub">{o.types.join(', ')} · {countryShort(o.country)}</div></> },
          { key: 'c', label: 'Completeness', num: true, sort: (o) => o.completeness, render: (o) => `${o.completeness}%` },
          { key: 'cl', label: 'Claimed', render: (o) => (o.claimed ? <Tag tone="good">Claimed</Tag> : <Tag tone="plain">No</Tag>) },
          { key: 'ver', label: 'Last verified', sort: (o) => verified[o.slug] ?? o.lastVerified, render: (o) => <VerifiedCell date={verified[o.slug] ?? o.lastVerified} /> },
          { key: 'a', label: '', render: (o) => <button className="btn btn-ghost btn-sm" disabled={!!verified[o.slug]} onClick={() => verify(o.slug)}>{verified[o.slug] ? 'Verified ✓' : 'Mark verified'}</button> },
        ]} />
      ) : (
        <DataTable rows={institutions.filter((o) => o.name.toLowerCase().includes(q.toLowerCase()))} rowKey={(i) => i.slug} columns={[
          { key: 'n', label: 'Institution', render: (i) => <><Link to={`/institution/${i.slug}`} className="title">{i.name}</Link><div className="sub">{getOrg(i.operator)?.name}</div></> },
          { key: 'cap', label: 'Capacity', num: true, render: (i) => fmtNum(i.capacity) },
          { key: 'e', label: 'Enrolment', num: true, render: (i) => <>{fmtNum(i.enrolment)} <Conf c={i.confidence} /></> },
          { key: 'v', label: 'Last verified', render: (i) => <VerifiedCell date={i.lastVerified} /> },
          { key: 'p', label: 'From project', render: (i) => (i.projectSlug ? <Link to={`/projects/${i.projectSlug}`}>Yes</Link> : '—') },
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
function ProjectsAdmin() {
  const { projStatus, setProj } = useAdmin();
  const [edit, setEdit] = useState<string | null>(null);
  const [next, setNext] = useState<ProjectStatus>('Under construction');
  const [src, setSrc] = useState('');
  const [tab, setTab] = useState<'p' | 'd'>('p');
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
    { ref: 'EBI-OPP-1016', title: 'Nursery group for sale, Abu Dhabi', category: 'SALE' as const, origin: 'authorised_third_party' as const, country: 'AE' as const, expires: '—', base: 'Draft' as Workflow },
    ...listings.map((l) => ({ ref: l.ref, title: l.title, category: l.category, origin: l.origin, country: l.country, expires: fmtDate(l.expires), base: (l.status === 'Live' ? 'Published' : l.status) as Workflow })),
  ];
  const next: Record<Workflow, Workflow[]> = {
    Draft: ['In review'], 'In review': ['Approved', 'Draft'], Approved: ['Published'], Published: ['Under offer', 'Closed', 'Expired'], 'Under offer': ['Published', 'Closed'], Closed: [], Expired: ['Published'],
  };
  return (
    <div className="admin-stack">
      <div className="notice small">Workflow: draft → review → approve (second person{settings.twoPerson ? ', required' : ''}) → publish, with a 6-month expiry. A listing cannot publish without an origin; authorised listings need an authority record and publicly reported ones need a source URL (AC-MKT-16.1).</div>
      <DataTable rows={rows} rowKey={(r) => r.ref} columns={[
        { key: 'r', label: 'Listing', render: (r) => <><span className="ref">{r.ref}</span><div>{r.ref === 'EBI-OPP-1016' ? <b>{r.title}</b> : <Link to={`/opportunities/${r.ref}`} className="title">{r.title}</Link>}</div><div className="sub">{categoryLabels[r.category]} · {countryShort(r.country)}</div></> },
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
