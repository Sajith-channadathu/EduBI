// Brave Search API adapter (web and news endpoints). Server-side only: the key comes from the
// environment and is never sent to the browser.
import type { SearchHit, SearchQuery } from '../types';
import { ProviderError, type SearchOptions, type SearchProvider, type SearchResponse } from './types';

const BASE = 'https://api.search.brave.com/res/v1';

export function braveFreshness(days: number) {
  return days <= 1 ? 'pd' : days <= 7 ? 'pw' : days <= 31 ? 'pm' : 'py';
}

export class BraveProvider implements SearchProvider {
  readonly code = 'brave' as const;
  readonly label = 'Brave Search API';
  readonly supportsArabic = true;
  readonly supportsNews = true;
  constructor(private apiKey = process.env.BRAVE_API_KEY, private fetchImpl: typeof fetch = fetch) {}

  available() { return !!this.apiKey; }

  async search(q: SearchQuery, o: SearchOptions): Promise<SearchResponse> {
    if (!this.apiKey) throw new ProviderError(this.code, 'BRAVE_API_KEY is not set', 'auth');
    const endpoint = ['news', 'transaction', 'project', 'appointment', 'tender', 'edtech_investment', 'branch_campus'].includes(q.category) ? 'news/search' : 'web/search';
    const params = new URLSearchParams({
      q: q.text, count: String(Math.min(o.maxResults, 20)), freshness: braveFreshness(o.windowDays),
      search_lang: q.lang, safesearch: 'moderate', spellcheck: '0',
    });
    if (q.country) params.set('country', q.country);
    let res: Response;
    try {
      res = await this.fetchImpl(`${BASE}/${endpoint}?${params}`, { headers: { Accept: 'application/json', 'X-Subscription-Token': this.apiKey }, signal: o.signal });
    } catch (e) {
      throw new ProviderError(this.code, (e as Error).message, 'network');
    }
    if (res.status === 401 || res.status === 403) throw new ProviderError(this.code, `HTTP ${res.status}`, 'auth');
    if (res.status === 429) throw new ProviderError(this.code, 'rate limited', 'rate_limited');
    if (!res.ok) throw new ProviderError(this.code, `HTTP ${res.status}`, 'bad_response');
    const json = (await res.json()) as BraveResponse;
    return { hits: parseBrave(json, q.lang).filter((h) => !o.blockedDomains?.some((d) => h.url.includes(d))), usage: { requests: 1 }, raw: json };
  }
}

interface BraveItem { url: string; title: string; description?: string; age?: string; page_age?: string; meta_url?: { hostname?: string }; profile?: { name?: string } }
interface BraveResponse { web?: { results?: BraveItem[] }; results?: BraveItem[]; news?: { results?: BraveItem[] } }

export function parseBrave(json: BraveResponse, lang: SearchQuery['lang']): SearchHit[] {
  const items = [...(json.results ?? []), ...(json.web?.results ?? []), ...(json.news?.results ?? [])];
  return items.filter((i) => i.url && i.title).map((i) => ({
    url: i.url, title: i.title, snippet: i.description, pageAge: i.page_age ?? i.age,
    publishedAt: i.page_age && /^\d{4}-\d{2}-\d{2}/.test(i.page_age) ? i.page_age.slice(0, 10) : undefined,
    source: i.profile?.name ?? i.meta_url?.hostname, lang,
  }));
}
