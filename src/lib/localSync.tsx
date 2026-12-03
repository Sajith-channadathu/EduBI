'use client';
// Local application only: loads the portal, the editorial desk and the private inbox from the
// PostgreSQL database when the app opens, and saves every change back to it. In the static
// build (Bluehost, preview) this component does nothing and changes stay in the browser tab.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Enquiry } from '@/data/admin';
import type { CycleResult } from './engine/types';
import { desk, type DeskState } from './engineDesk';
import { IS_LOCAL } from './mode';
import { applySnapshot, commit, snapshotOf, subscribe as subscribeDb, type Snapshot } from './repo';
import { useStore, type Subscriber } from './store';
import { workflow, type Bundle } from './workflow';

type SaveState = 'idle' | 'saving' | 'saved' | 'error';
let saveState: SaveState = 'idle';
let saveError = '';
let lastSaved = '';
const saveListeners = new Set<() => void>();
const setSave = (s: SaveState, err = '') => { saveState = s; saveError = err; if (s === 'saved') lastSaved = new Date().toTimeString().slice(0, 8); saveListeners.forEach((l) => l()); };
export function useSaveStatus() {
  const s = useSyncExternalStore((l) => { saveListeners.add(l); return () => { saveListeners.delete(l); }; }, () => saveState, () => saveState);
  return { state: s, error: saveError, lastSaved };
}

let pending = 0;
async function put(url: string, body: unknown) {
  pending += 1; setSave('saving');
  try {
    const r = await fetch(url, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `HTTP ${r.status}`);
    pending -= 1; if (!pending) setSave('saved');
  } catch (e) { pending -= 1; setSave('error', (e as Error).message); }
}
function debounce(f: () => void, ms: number) { let t: ReturnType<typeof setTimeout> | undefined; return () => { if (t) clearTimeout(t); t = setTimeout(f, ms); }; }

interface Loaded { collections: Snapshot; appState: { desk?: Partial<DeskState>; workflow?: Bundle[] }; enquiries: Enquiry[] | null; subscribers: Subscriber[] | null; cycle: CycleResult | null; seeded: boolean; error?: string }

/** Reload everything from the database (used after a new research cycle). */
export async function reloadCycle() {
  const r = await fetch('/api/state'); const s = (await r.json()) as Loaded;
  if (s.cycle) desk.setCycle(s.cycle);
}

export function LocalSync({ children }: { children: ReactNode }) {
  if (!IS_LOCAL) return <>{children}</>;
  return <LocalSyncInner>{children}</LocalSyncInner>;
}

function LocalSyncInner({ children }: { children: ReactNode }) {
  const store = useStore();
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const hydrated = useRef(false);
  const storeRef = useRef(store); storeRef.current = store;

  useEffect(() => {
    let cancelled = false;
    const unsubs: (() => void)[] = [];
    (async () => {
      try {
        const r = await fetch('/api/state', { cache: 'no-store' });
        const s = (await r.json()) as Loaded;
        if (!r.ok || s.error) throw new Error(s.error ?? `HTTP ${r.status}`);
        if (cancelled) return;
        if (s.seeded) { applySnapshot(s.collections); commit(() => {}); }
        else await put('/api/records', { collections: snapshotOf(), by: 'first start (built-in portal data)' });
        if (s.enquiries) storeRef.current.hydratePrivate(s.enquiries, s.subscribers ?? []);
        else await put('/api/private', { enquiries: storeRef.current.enquiries, subscribers: storeRef.current.subscribers });
        if (s.appState.desk) desk.load(s.appState.desk);
        if (s.cycle) desk.setCycle(s.cycle, false);
        if (s.appState.workflow) workflow.load(s.appState.workflow);
        hydrated.current = true;
        unsubs.push(subscribeDb(debounce(() => put('/api/records', { collections: snapshotOf(), by: 'S. Admin (local)' }), 400)));
        unsubs.push(desk.subscribe(debounce(() => put('/api/app-state', { key: 'desk', value: desk.serialize() }), 400)));
        unsubs.push(workflow.subscribe(debounce(() => put('/api/app-state', { key: 'workflow', value: workflow.list() }), 400)));
        setPhase('ready');
      } catch (e) {
        if (!cancelled) { setError((e as Error).message); setPhase('error'); }
      }
    })();
    return () => { cancelled = true; unsubs.forEach((u) => u()); };
  }, [attempt]);

  // Private inbox: saved whenever it changes (never exported to the website).
  const savePrivate = useRef(debounce(() => put('/api/private', { enquiries: storeRef.current.enquiries, subscribers: storeRef.current.subscribers }), 400)).current;
  useEffect(() => { if (hydrated.current) savePrivate(); }, [store.enquiries, store.subscribers, savePrivate]);

  if (phase === 'loading') return <div className="local-gate"><p>Loading EduBI from the local database…</p></div>;
  if (phase === 'error') {
    return (
      <div className="local-gate">
        <h2>The EduBI database is not reachable</h2>
        <p className="small">{error}</p>
        <p className="small">Check that PostgreSQL is running (Windows: Services, postgresql-x64-16), then try again. If EduBI has never been installed on this computer, run Install-EduBI.bat.</p>
        <button className="btn btn-accent" onClick={() => { setPhase('loading'); setAttempt((n) => n + 1); }}>Try again</button>
      </div>
    );
  }
  return <>{children}<SaveBadge /></>;
}

function SaveBadge() {
  const s = useSaveStatus();
  const text = s.state === 'saving' ? 'Saving…' : s.state === 'error' ? `Not saved: ${s.error}` : s.state === 'saved' ? `Saved to database ${s.lastSaved}` : 'Connected to local database';
  return <div className={`save-badge ${s.state}`} role="status" aria-live="polite">{text}</div>;
}
