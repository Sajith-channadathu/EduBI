'use client';
// Deployment brief §5: clearly distinguish demonstration functionality from fully operational functionality.
import { MODE, MODE_LABEL, PAID_APIS_ENABLED } from '@/lib/mode';
import { Tag } from '@/components/ui';

type S = 'working' | 'browser' | 'demo' | 'disabled' | 'local_only';
const LABEL: Record<S, [string, 'good' | 'info' | 'warn' | 'plain' | 'bad']> = {
  working: ['Fully working', 'good'],
  browser: ['Working, not saved (browser only)', 'info'],
  demo: ['Demonstration', 'warn'],
  disabled: ['Disabled until approved (paid API)', 'bad'],
  local_only: ['Local app only', 'plain'],
};

const ROWS: [string, S, S, string][] = [
  ['Portal pages, navigation, search, filters and linked records', 'working', 'working', 'Runs fully in the browser on both.'],
  ['Organisation, project, deal, listing and tender data', 'demo', 'demo', 'Fictional demonstration records, except items marked “Live pilot”, which come from real published sources and are unverified.'],
  ['Curated external articles (live pilot)', 'working', 'working', 'Real articles, linked and labelled, never reproduced. On the static site they are what was exported from the local app.'],
  ['Enquiry, newsletter and correction forms', 'browser', 'working', 'On the static site nothing is sent or stored on the server. In the local app submissions are saved to the database.'],
  ['Admin: approvals, edits, overrides, audit trail', 'browser', 'working', 'Static site: resets on reload. Local app: saved.'],
  ['Editorial scoring, ranking and featured recommendations', 'browser', 'working', 'Same engine code on both; weights and overrides are saved only in the local app.'],
  ['Manual research import', 'browser', 'working', 'Paste or upload CSV or JSON. Classified, matched and scored without any paid API.'],
  ['Approval that updates several related records', 'browser', 'working', 'One approved article creates or updates the article, organisations, project or deal, relationship and timeline.'],
  ['Research cycle in simulation mode (recorded real search results)', 'local_only', 'working', 'Replays real search results through all 14 steps; no API call, no cost.'],
  ['Live web search (Claude web search, Brave, Tavily)', 'disabled', PAID_APIS_ENABLED ? 'working' : 'disabled', 'Built and tested, switched off until the owner approves activation. Never available on the static site.'],
  ['Claude summaries and classification', 'disabled', PAID_APIS_ENABLED ? 'working' : 'disabled', 'Rules engine is used instead until approval.'],
  ['Scheduled cycles (07:00, 12:30, 18:30 UAE)', 'local_only', 'working', 'Windows Task Scheduler on the laptop. Bluehost cron is not used for the engine.'],
  ['Database backup, restore and Bluehost export', 'local_only', 'working', 'One-click scripts in the local app.'],
  ['Login and user accounts', 'demo', 'demo', 'Not built yet: the static site should be password-protected with cPanel Directory Privacy.'],
];

export function FeatureStatus() {
  return (
    <div className="admin-stack">
      <div className={`notice small ${MODE === 'static' ? 'warn' : ''}`}><b>This copy:</b> {MODE_LABEL[MODE]}</div>
      <section className="panel panel-pad">
        <div className="table-wrap"><table className="data wide-table">
          <thead><tr><th>Feature</th><th>Static test site (Bluehost)</th><th>Local application (Windows)</th><th>Notes</th></tr></thead>
          <tbody>{ROWS.map(([f, a, b, n]) => (
            <tr key={f}><td className="small"><b>{f}</b></td><td><Tag tone={LABEL[a][1]}>{LABEL[a][0]}</Tag></td><td><Tag tone={LABEL[b][1]}>{LABEL[b][0]}</Tag></td><td className="small muted">{n}</td></tr>
          ))}</tbody>
        </table></div>
      </section>
    </div>
  );
}
