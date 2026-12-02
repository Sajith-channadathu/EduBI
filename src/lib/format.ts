import type { Money } from '@/data/types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m) return iso;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function fmtShortDate(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

export function fmtNum(n: number): string {
  return n.toLocaleString('en-GB');
}

function compact(amount: number): string {
  if (amount >= 1000) return `${(amount / 1000).toLocaleString('en-GB', { maximumFractionDigits: 2 })}bn`;
  return `${amount.toLocaleString('en-GB', { maximumFractionDigits: 1 })}m`;
}

export function fmtMoney(m?: Money): string {
  if (!m) return 'Undisclosed';
  if (m.currency === 'USD') return `USD ${compact(m.amount)}`;
  return `${m.currency} ${compact(m.amount)}`;
}

export function fmtUsd(m?: Money): string {
  return m ? `USD ${compact(m.usd)}` : '—';
}

/** Days from the prototype's fixed "today" (2 Dec 2026) so demo data reads consistently. */
export const TODAY = '2026-12-02';
export function daysUntil(iso: string): number {
  return Math.round((Date.parse(iso) - Date.parse(TODAY)) / 86400000);
}
export function daysSince(iso: string): number {
  return -daysUntil(iso);
}
