'use client';
// Shared prototype application state: the market filter, the enquiry inbox, newsletter
// subscribers, and a subscription to the repository so every view re-renders when the admin
// workflow changes data. Everything is in memory; nothing is sent anywhere.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Region } from '@/data/types';
import { seedEnquiries, type ConsentRecord, type Enquiry } from '@/data/admin';
import { getVersion, subscribe as subscribeDb } from './repo';
import { nextEnquiryRef } from './validation';

export interface Subscriber {
  email: string;
  orgType?: string;
  markets: string[];
  source: string;
  consentAt: string;
  status: 'Pending confirmation' | 'Confirmed';
}

export type NewEnquiry = Omit<Enquiry, 'ref' | 'received' | 'status' | 'owner' | 'consents'> & { consents: Omit<ConsentRecord, 'recordedAt' | 'wordingVersion'> };

interface Store {
  region: Region;
  setRegion: (r: Region) => void;
  enquiries: Enquiry[];
  addEnquiry: (e: NewEnquiry) => string;
  updateEnquiry: (ref: string, patch: Partial<Enquiry>) => void;
  subscribers: Subscriber[];
  addSubscriber: (s: Omit<Subscriber, 'consentAt' | 'status'>) => void;
  /** Local app: replace the enquiry inbox and subscriber list with what the database holds. */
  hydratePrivate: (enquiries: Enquiry[], subscribers: Subscriber[]) => void;
  dbVersion: number;
}

const Ctx = createContext<Store | null>(null);
const SEED_SUBSCRIBERS: Subscriber[] = [
  { email: 'demo.reader1@example.com', orgType: 'Investor', markets: ['UAE', 'Saudi Arabia'], source: 'Newsletter page', consentAt: '2026-11-30T08:12', status: 'Confirmed' },
  { email: 'demo.reader2@example.com', orgType: 'Operator', markets: ['Saudi Arabia'], source: 'Enquiry form', consentAt: '2026-11-28T15:40', status: 'Confirmed' },
  { email: 'demo.reader3@example.com', orgType: 'Developer', markets: ['Africa'], source: 'Homepage', consentAt: '2026-11-27T10:03', status: 'Pending confirmation' },
];

const nowStamp = () => new Date().toISOString().slice(0, 16);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [region, setRegionState] = useState<Region>('ALL');
  const [enquiries, setEnquiries] = useState<Enquiry[]>(seedEnquiries);
  const [subscribers, setSubscribers] = useState<Subscriber[]>(SEED_SUBSCRIBERS);
  const dbVersion = useSyncExternalStore(subscribeDb, getVersion, getVersion);

  useEffect(() => {
    try {
      const r = localStorage.getItem('edubi-region') as Region | null;
      if (r && ['ALL', 'AE', 'SA', 'GCC', 'AFRICA'].includes(r)) setRegionState(r);
    } catch { /* storage unavailable */ }
  }, []);

  const setRegion = useCallback((r: Region) => {
    setRegionState(r);
    try { localStorage.setItem('edubi-region', r); } catch { /* ignore */ }
  }, []);

  const addSubscriber = useCallback((s: Omit<Subscriber, 'consentAt' | 'status'>) => {
    setSubscribers((list) => (list.some((x) => x.email.toLowerCase() === s.email.toLowerCase()) ? list : [{ ...s, consentAt: nowStamp(), status: 'Pending confirmation' }, ...list]));
  }, []);

  const issued = useRef<string[]>(seedEnquiries.map((x) => x.ref));
  const addEnquiry = useCallback((e: NewEnquiry) => {
    const ref = nextEnquiryRef(issued.current);
    issued.current.push(ref);
    const rec: Enquiry = { ...e, consents: { ...e.consents, recordedAt: nowStamp(), wordingVersion: 'consent-v1' }, ref, received: 'Just now', status: 'New', owner: 'Unassigned' };
    setEnquiries((list) => [rec, ...list]);
    // Newsletter opt-in on an enquiry form creates a subscriber (double opt-in pending).
    if (e.consents.newsletter) addSubscriber({ email: e.email, markets: [], source: `Enquiry form (${e.type})` });
    return ref;
  }, [addSubscriber]);

  const updateEnquiry = useCallback((ref: string, patch: Partial<Enquiry>) => {
    setEnquiries((list) => list.map((x) => (x.ref === ref ? { ...x, ...patch } : x)));
  }, []);

  const hydratePrivate = useCallback((e: Enquiry[], s: Subscriber[]) => {
    issued.current = [...new Set([...issued.current, ...e.map((x) => x.ref)])];
    setEnquiries(e);
    setSubscribers(s);
  }, []);

  const value = useMemo(
    () => ({ region, setRegion, enquiries, addEnquiry, updateEnquiry, subscribers, addSubscriber, hydratePrivate, dbVersion }),
    [region, setRegion, enquiries, addEnquiry, updateEnquiry, subscribers, addSubscriber, hydratePrivate, dbVersion],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
