'use client';
// Filter panel with active-filter chips, a clear-all control, and a collapsible layout on phones.
import { useState, type ReactNode } from 'react';
import { useStore } from '@/lib/store';
import { regionLabels } from '@/lib/graph';

export interface ActiveFilter { label: string; clear: () => void }

export function FilterBar({ children, active, onClearAll, count }: { children: ReactNode; active: ActiveFilter[]; onClearAll: () => void; count?: string }) {
  const [open, setOpen] = useState(false);
  const { region, setRegion } = useStore();
  const all: ActiveFilter[] = [...(region !== 'ALL' ? [{ label: `Market: ${regionLabels[region]}`, clear: () => setRegion('ALL') }] : []), ...active];
  return (
    <div className="filterbar">
      <button type="button" className="btn btn-ghost btn-sm filter-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        Filters{all.length ? ` (${all.length} active)` : ''} {open ? '▲' : '▼'}
      </button>
      <div className={`filters ${open ? 'open' : ''}`}>{children}</div>
      <div className="active-filters" aria-live="polite">
        {count && <span className="result-count" style={{ margin: 0 }}>{count}</span>}
        {all.map((f) => (
          <button type="button" key={f.label} className="active-chip" onClick={f.clear} title="Remove this filter">{f.label} <span aria-hidden>×</span><span className="sr"> remove</span></button>
        ))}
        {all.length > 0 && <button type="button" className="clear-all" onClick={() => { setRegion('ALL'); onClearAll(); }}>Clear all filters</button>}
      </div>
    </div>
  );
}

/** Country select that respects the global market filter (see useCountryFilter). */
export function CountrySelect({ value, onChange, options, locked }: { value: string; onChange: (v: string) => void; options: { iso: string; name: string }[]; locked: boolean }) {
  return (
    <label>Country
      <select value={value} onChange={(e) => onChange(e.target.value)} disabled={locked} title={locked ? 'Set by the market filter at the top of the page' : undefined}>
        <option value="">All in market</option>
        {options.map((c) => <option key={c.iso} value={c.iso}>{c.name}</option>)}
      </select>
    </label>
  );
}
