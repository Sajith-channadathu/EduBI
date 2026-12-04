'use client';
// Admin › Local app and export. In the local application: database status, a simulation research
// cycle, a database backup and the export to a Bluehost package. On the static site it explains
// that these run only on the laptop.
import { useEffect, useState } from 'react';
import { Tag } from '@/components/ui';
import { reloadCycle, useSaveStatus } from '@/lib/localSync';
import { IS_HOSTED, IS_LOCAL, PAID_APIS_ENABLED } from '@/lib/mode';

interface Health { database: string; pgvector: boolean; records: Record<string, number>; historyVersions: number; cycles: number; exports: { kind: string; records: number; zip_path: string; created_at: string }[]; paidApis: string; error?: string }
type Result = { ok: boolean; message?: string; log?: string; [k: string]: unknown };

export function LocalAppAdmin() {
  if (!IS_LOCAL) {
    return (
      <div className="admin-stack">
        <div className="notice small warn"><b>This is the static test site.</b> The database, research cycles, backups and exports run only in the local application on the Windows laptop. Nothing you change here is saved.</div>
        <section className="panel panel-pad small">
          <h3 style={{ marginTop: 0 }}>How content reaches this site</h3>
          <ol style={{ paddingLeft: 18 }}>
            <li>The editor runs research cycles or imports research in the local application, and approves what should be published.</li>
            <li>Admin › Local app and export › “Export Bluehost update package” creates <code>EduBI-Bluehost-Update.zip</code> with the approved content.</li>
            <li>The ZIP is uploaded and extracted in cPanel File Manager (see the deployment guide). Enquiries, subscribers, keys and credentials are never included.</li>
          </ol>
        </section>
      </div>
    );
  }
  return <LocalPanel />;
}

function LocalPanel() {
  const [h, setH] = useState<Health | null>(null);
  const [busy, setBusy] = useState('');
  const [out, setOut] = useState<{ title: string; r: Result } | null>(null);
  const save = useSaveStatus();
  const load = () => fetch('/api/health', { cache: 'no-store' }).then((r) => r.json()).then(setH).catch((e) => setH({ error: String(e) } as Health));
  useEffect(() => { load(); }, []);

  async function act(title: string, url: string, body?: unknown, after?: () => Promise<void>) {
    setBusy(title); setOut(null);
    try {
      const r = (await (await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) })).json()) as Result;
      setOut({ title, r });
      if (r.ok && after) await after();
    } catch (e) { setOut({ title, r: { ok: false, message: (e as Error).message } }); }
    setBusy(''); load();
  }

  const total = h?.records ? Object.values(h.records).reduce((a, b) => a + b, 0) : 0;
  return (
    <div className="admin-stack">
      <div className="notice small">{IS_HOSTED ? <><b>Hosted application.</b> Every change in the portal and the admin is saved to the PostgreSQL database on the server.</> : <><b>Local application.</b> Every change in the portal and the admin is saved to PostgreSQL on this computer.</>} Last save: {save.state === 'error' ? `failed (${save.error})` : save.lastSaved || 'no changes yet'}.</div>
      <section className="panel panel-pad">
        <h3 style={{ marginTop: 0 }}>Database</h3>
        {h?.error ? <p className="small">Not reachable: {h.error}</p> : !h ? <p className="small muted">Checking…</p> : (
          <div className="table-wrap"><table className="data">
            <tbody>
              <tr><td>Server</td><td className="small">{h.database}</td></tr>
              <tr><td>Portal records</td><td className="small">{total} ({Object.entries(h.records).map(([k, v]) => `${k} ${v}`).join(', ')})</td></tr>
              <tr><td>Earlier versions kept</td><td className="small">{h.historyVersions}</td></tr>
              <tr><td>Research cycles stored</td><td className="small">{h.cycles}</td></tr>
              <tr><td>pgvector</td><td className="small">{h.pgvector ? 'Installed' : 'Not installed (optional; trigram matching is used)'}</td></tr>
              <tr><td>Paid APIs</td><td>{h.paidApis === 'approved' ? <Tag tone="warn">Approved by owner</Tag> : <Tag tone="bad">Disabled until approved</Tag>}</td></tr>
            </tbody>
          </table></div>
        )}
      </section>
      <section className="panel panel-pad">
        <h3 style={{ marginTop: 0 }}>Actions</h3>
        <div className="row-gap" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => act('Research cycle (simulation)', '/api/engine/run', { provider: 'simulation' }, reloadCycle)}>Run research cycle (simulation, no cost)</button>
          {PAID_APIS_ENABLED && <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => act('Research cycle (live search)', '/api/engine/run', { provider: 'claude' }, reloadCycle)}>Run live research cycle (paid)</button>}
          <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => act('Backup', '/api/backup')}>Back up database now</button>
          <a className="btn btn-ghost btn-sm" href="/api/backup/download" download>Download backup (JSON)</a>
          <button className="btn btn-accent btn-sm" disabled={!!busy} onClick={() => act('Bluehost update package', '/api/export')}>Export Bluehost update package</button>
          <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => act('Bluehost full package', '/api/export', { full: true })}>Export full package (first upload)</button>
        </div>
        {busy && <p className="small muted">{busy}: working… (an export rebuilds the static site and takes a minute or two)</p>}
        {out && (
          <div className={`notice small ${out.r.ok ? '' : 'warn'}`} style={{ marginTop: 10 }}>
            <b>{out.title}: {out.r.ok ? 'done' : 'failed'}.</b>{' '}
            {out.r.ok && typeof out.r.zip === 'string' && <>Package: <code>{out.r.zip}</code> ({String(out.r.records)} records). Upload it as described in the deployment guide.</>}
            {out.r.ok && typeof out.r.id === 'string' && <>{out.r.id}: {String(out.r.candidates)} candidates, {String(out.r.featured)} featured recommendations. Review them under Intelligence engine.</>}
            {out.r.ok && Array.isArray(out.r.files) && <>Saved: {(out.r.files as string[]).map((f) => <code key={f} style={{ display: 'block' }}>{f}</code>)}</>}
            {out.r.ok && out.r.skipped === true && <>{out.r.message}</>}
            {!out.r.ok && <>{out.r.message}</>}
            {out.r.log && !out.r.ok && <pre className="small" style={{ whiteSpace: 'pre-wrap', maxHeight: 200, overflow: 'auto' }}>{String(out.r.log).slice(-2000)}</pre>}
          </div>
        )}
        <p className="small muted" style={{ marginBottom: 0 }}>{IS_HOSTED ? 'Restoring a backup replaces the data, so it is done from a computer with node scripts/local/restore.mjs (see the Railway and Docker guide).' : 'Restoring a backup replaces the data, so it is done from Windows with Restore-Database.bat while EduBI is closed.'} Exports contain only published records and the latest research cycle: never enquiries, subscribers, keys or credentials.</p>
      </section>
      {h?.exports?.length ? (
        <section className="panel panel-pad">
          <h3 style={{ marginTop: 0 }}>Recent exports</h3>
          <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{h.exports.map((e) => <li key={e.created_at}>{new Date(e.created_at).toLocaleString()}: {e.kind} package, {e.records} records</li>)}</ul>
        </section>
      ) : null}
    </div>
  );
}
