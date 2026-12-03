// Manual research import (Stage 4 follow-up): an editor pastes or uploads items they found
// themselves (URL, headline, optional summary notes and date). Each item goes through the same
// validation, classification, matching and scoring as discovered items, and then the same
// review and approval. Works fully offline and in the browser; no paid API is called.
import { labelFor } from './classify';
import { rulesEnrich } from './enrich';
import { matchAll, type MatchTarget } from './match';
import type { Candidate, Publisher } from './types';
import { sanitize } from './untrusted';
import { canonicalUrl, parseDate, resolvePublisher } from './validate';
import { jaccard, tokens } from './cluster';

export interface ManualRow { url: string; title: string; snippet?: string; publishedAt?: string; publisher?: string; lang?: 'en' | 'ar' }
export interface ImportResult { candidates: Candidate[]; publishers: Publisher[]; skipped: { row: number; reason: string }[] }

/** Parse pasted text: JSON array, CSV with a header row (url,title,snippet,publishedAt,publisher), or one URL | title | date per line. */
export function parseManual(text: string): { rows: ManualRow[]; errors: string[] } {
  const t = text.trim();
  if (!t) return { rows: [], errors: ['Nothing to import'] };
  if (t.startsWith('[') || t.startsWith('{')) {
    try {
      const j = JSON.parse(t);
      const arr = Array.isArray(j) ? j : Array.isArray(j.items) ? j.items : [j];
      return { rows: arr.map((x: Record<string, string>) => ({ url: x.url, title: x.title ?? x.headline, snippet: x.snippet ?? x.summary ?? x.notes, publishedAt: x.publishedAt ?? x.date, publisher: x.publisher, lang: x.lang === 'ar' ? 'ar' : undefined })), errors: [] };
    } catch (e) { return { rows: [], errors: [`Not valid JSON: ${(e as Error).message}`] }; }
  }
  const lines = t.split(/\r?\n/).filter((l) => l.trim());
  const head = lines[0].toLowerCase();
  if (head.includes(',') && head.includes('url') && head.includes('title')) {
    const cols = splitCsv(lines[0]).map((c) => c.trim().toLowerCase());
    const at = (cells: string[], k: string) => { const i = cols.indexOf(k.toLowerCase()); return i >= 0 ? cells[i]?.trim() || undefined : undefined; };
    return { rows: lines.slice(1).map((l) => { const c = splitCsv(l); return { url: at(c, 'url') ?? '', title: at(c, 'title') ?? at(c, 'headline') ?? '', snippet: at(c, 'snippet') ?? at(c, 'summary') ?? at(c, 'notes'), publishedAt: at(c, 'publishedAt') ?? at(c, 'date'), publisher: at(c, 'publisher') }; }), errors: [] };
  }
  return { rows: lines.map((l) => { const [url, title, date, ...rest] = l.split('|').map((x) => x.trim()); return { url, title: title ?? '', publishedAt: date || undefined, snippet: rest.join(' | ') || undefined }; }), errors: [] };
}

function splitCsv(line: string): string[] {
  const out: string[] = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
    else if (ch === ',' && !q) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

/** Turn rows into candidates, skipping invalid rows and URLs already known. */
export function importManual(rows: ManualRow[], o: { existing: Candidate[]; publishers: Publisher[]; targets: MatchTarget[]; existingHeadlines: string[]; asOf: string; now: string; seqStart: number }): ImportResult {
  const registry = new Map(o.publishers.map((p) => [p.domain, { ...p }]));
  const before = new Set(registry.keys());
  const known = new Set(o.existing.map((c) => c.url));
  const out: Candidate[] = [];
  const skipped: ImportResult['skipped'] = [];
  rows.forEach((r, i) => {
    const url = r.url ? canonicalUrl(r.url) : undefined;
    if (!url) { skipped.push({ row: i + 1, reason: 'Missing or invalid URL' }); return; }
    if (!r.title?.trim()) { skipped.push({ row: i + 1, reason: 'Missing headline' }); return; }
    if (known.has(url)) { skipped.push({ row: i + 1, reason: 'Already in the inbox' }); return; }
    known.add(url);
    const pub = resolvePublisher(url, registry, o.asOf, { source: r.publisher, title: r.title });
    if (r.publisher && pub.status === 'new') pub.name = sanitize(r.publisher, 80);
    const dt = parseDate(r.publishedAt, o.asOf);
    const title = sanitize(r.title, 240), snippet = sanitize(r.snippet, 600);
    const lang = r.lang ?? (/[؀-ۿ]/.test(title) ? 'ar' : 'en');
    const e = rulesEnrich({ index: 0, url, title, snippet, publisher: pub.name, publisherType: pub.type, lang });
    const entities = matchAll(e.mentions, o.targets);
    const id = `CND-MAN-${String(o.seqStart + out.length + 1).padStart(4, '0')}`;
    out.push({
      id, cycleId: 'MANUAL', queryId: 'MANUAL', executionId: 'MANUAL', url, originalHeadline: title, snippet, publisherId: pub.id, lang,
      publishedAt: dt.date, eventDate: e.extracted.eventDate, discoveredAt: o.now, dateConfidence: dt.confidence, classes: e.classes, primaryClass: e.primary,
      countries: e.countries, sectors: e.sectors, entities, extracted: e.extracted, summary: pub.permission === 'link_only' ? '' : e.summary, whyItMatters: e.why,
      summaryMethod: 'rules', label: labelFor(pub.type, e.classes, title), verification: 'unverified', permission: pub.permission, imageRights: pub.imageRights,
      paywalled: pub.paywalled, injectionFlags: e.injectionFlags, excluded: e.excluded,
      signals: { commercial: e.commercial, impact: e.impact, watchlistHits: 0, newEntities: entities.filter((x) => !x.matchedId && x.mention.kind !== 'person').length,
        similarityToExisting: Math.round(Math.max(0, ...o.existingHeadlines.map((h) => jaccard(tokens(title), tokens(h)))) * 100) / 100 },
      followUps: e.followUpQuestions, hypothesisIds: [],
    });
  });
  return { candidates: out, publishers: [...registry.values()].filter((p) => !before.has(p.domain)), skipped };
}
