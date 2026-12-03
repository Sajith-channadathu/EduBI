// Step 3: validate sources and dates. Canonical URLs, publisher resolution (known or newly
// discovered), and the three dates the brief asks to keep apart: publication, event, discovery.
import { KNOWN_PUBLISHERS, TYPE_CREDIBILITY } from './config';
import type { Publisher, SearchHit } from './types';

const TRACKING = /^(utm_|fbclid$|gclid$|mc_|ref$|ref_src$|cmpid$|ocid$|sr_share$)/i;

export function canonicalUrl(raw: string): string | undefined {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return undefined; }
  if (!/^https?:$/.test(u.protocol)) return undefined;
  u.hash = '';
  u.hostname = u.hostname.toLowerCase().replace(/^(www\.|m\.|amp\.)/, '');
  [...u.searchParams.keys()].forEach((k) => { if (TRACKING.test(k)) u.searchParams.delete(k); });
  u.pathname = u.pathname.replace(/\/amp\/?$/, '/').replace(/\/+$/, '') || '/';
  return u.toString().replace(/\/$/, '');
}

export const domainOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

/** Registrable-ish domain: last two labels, or three for second-level public suffixes (gov.sa, com.eg, co.za…). */
export function baseDomain(host: string) {
  const parts = host.split('.');
  const sld = parts.at(-2) ?? '';
  const n = ['gov', 'com', 'co', 'org', 'edu', 'ac', 'net'].includes(sld) && parts.length > 2 ? 3 : 2;
  return parts.slice(-n).join('.');
}

export function guessPublisherType(host: string, title = ''): Publisher['type'] {
  if (/\.gov(\.[a-z]{2})?$|\.gov\b|government|ministry|\.mil\b/.test(host)) return /moe|khda|adek|spea|regulat|authority/.test(host) ? 'regulator' : 'government';
  if (/youtube\.com|youtu\.be|spotify\.com|podcasts?\.|soundcloud|vimeo/.test(host)) return 'podcast_video';
  if (/medium\.com|substack\.com|blogspot|wordpress\.com|linkedin\.com/.test(host)) return 'blog';
  if (/prnewswire|businesswire|globenewswire|newswire/.test(host) || /press release/i.test(title)) return 'company';
  if (/\.(ac|edu)(\.[a-z]{2})?$|university|research|institute|holoniq|magnitt|pwc|deloitte|kpmg|ey\.com|alpen|colliers|knightfrank/.test(host)) return 'research';
  if (/news|times|daily|post|gazette|herald|journal|business|tribune|press|media|arab|gulf|khaleej|zawya|agbi|argaam|wamda|cabal|africa/.test(host)) return 'media';
  return 'unknown';
}

const prettyName = (host: string) => baseDomain(host).split('.')[0].replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

/** Find or create the publisher for a URL. New publishers get a provisional score and status "new". */
export function resolvePublisher(url: string, registry: Map<string, Publisher>, today: string, hint?: { source?: string; title?: string }): Publisher {
  const host = domainOf(url);
  const base = baseDomain(host);
  const existing = registry.get(base);
  if (existing) return existing;
  const known = KNOWN_PUBLISHERS.find((k) => base === k.domain || host.endsWith(k.domain));
  const type = known?.type ?? guessPublisherType(host, hint?.title);
  const p: Publisher = {
    id: `PUB-${String(registry.size + 1).padStart(6, '0')}`,
    name: known?.name ?? (hint?.source && hint.source.length < 60 && !hint.source.includes('.') ? hint.source : prettyName(host)),
    domain: base,
    type,
    credibility: known?.credibility ?? TYPE_CREDIBILITY[type],
    credibilityBasis: known ? 'Known publisher (editor-maintained list)' : `Provisional: newly discovered ${type} site, default for its type`,
    permission: known?.permission ?? 'link_and_summary',
    imageRights: 'none',
    paywalled: known?.paywalled ?? false,
    status: known ? 'trusted' : 'new',
    firstSeen: today,
  };
  registry.set(base, p);
  return p;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Parse provider date strings: ISO, "3 Dec 2026", "December 3, 2026", "2 days ago", "1 week ago". */
export function parseDate(raw: string | undefined, asOf: string): { date?: string; confidence: 'stated' | 'inferred' | 'unknown' } {
  if (!raw) return { confidence: 'unknown' };
  const s = raw.trim().toLowerCase();
  const iso = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return { date: `${iso[1]}-${iso[2]}-${iso[3]}`, confidence: 'stated' };
  const rel = s.match(/(\d+)\s*(minute|hour|day|week|month|year)s?\s+ago/);
  if (rel) {
    const n = Number(rel[1]);
    const days = { minute: 0, hour: 0, day: n, week: n * 7, month: n * 30, year: n * 365 }[rel[2] as 'day'];
    return { date: new Date(Date.parse(asOf) - days * 86400000).toISOString().slice(0, 10), confidence: 'inferred' };
  }
  if (/yesterday/.test(s)) return { date: new Date(Date.parse(asOf) - 86400000).toISOString().slice(0, 10), confidence: 'inferred' };
  const dmy = s.match(/(\d{1,2})\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})/);
  const mdy = s.match(/([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/);
  const pick = dmy ? { d: dmy[1], m: dmy[2], y: dmy[3] } : mdy ? { d: mdy[2], m: mdy[1], y: mdy[3] } : undefined;
  if (pick && MONTHS.includes(pick.m)) {
    return { date: `${pick.y}-${String(MONTHS.indexOf(pick.m) + 1).padStart(2, '0')}-${pick.d.padStart(2, '0')}`, confidence: 'stated' };
  }
  return { confidence: 'unknown' };
}

/** Is a hit inside the query's date window? Unknown dates pass but are marked, and lose freshness later. */
export function inWindow(date: string | undefined, asOf: string, windowDays: number, slackDays = 2) {
  if (!date) return true;
  const age = (Date.parse(asOf) - Date.parse(date)) / 86400000;
  return age <= windowDays + slackDays && age >= -2;
}

export function looksLikeArticle(hit: SearchHit) {
  const u = hit.url.toLowerCase();
  if (/\/(tag|tags|category|categories|search|author|topics?)\//.test(u)) return false;
  if (/\.(pdf)$/.test(u)) return true; // reports
  try { const p = new URL(u).pathname; return p.split('/').filter(Boolean).length >= 1; } catch { return false; }
}
