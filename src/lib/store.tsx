'use client';
// Prototype state shared across the portal and the admin dashboard.
// Everything is in memory (with the region remembered in localStorage). Nothing is sent anywhere.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Region } from '@/data/types';
import { seedEnquiries, type Enquiry } from '@/data/admin';

interface Store {
  region: Region;
  setRegion: (r: Region) => void;
  enquiries: Enquiry[];
  addEnquiry: (e: Omit<Enquiry, 'ref' | 'received' | 'status' | 'owner'>) => string;
  updateEnquiry: (ref: string, patch: Partial<Enquiry>) => void;
  subscribers: number;
  subscribe: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [region, setRegionState] = useState<Region>('ALL');
  const [enquiries, setEnquiries] = useState<Enquiry[]>(seedEnquiries);
  const [subscribers, setSubscribers] = useState(4812);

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

  const addEnquiry: Store['addEnquiry'] = useCallback((e) => {
    const ref = `EBI-ENQ-${26000 + Math.floor(Math.random() * 9000)}`;
    setEnquiries((list) => [{ ...e, ref, received: 'Just now', status: 'New', owner: 'Unassigned' }, ...list]);
    return ref;
  }, []);

  const updateEnquiry = useCallback((ref: string, patch: Partial<Enquiry>) => {
    setEnquiries((list) => list.map((x) => (x.ref === ref ? { ...x, ...patch } : x)));
  }, []);

  const value = useMemo(
    () => ({ region, setRegion, enquiries, addEnquiry, updateEnquiry, subscribers, subscribe: () => setSubscribers((n) => n + 1) }),
    [region, setRegion, enquiries, addEnquiry, updateEnquiry, subscribers],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
