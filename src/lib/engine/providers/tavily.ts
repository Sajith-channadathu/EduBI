// Tavily search adapter. Server-side only.
import type { SearchHit, SearchQuery } from '../types';
import { ProviderError, type SearchOptions, type SearchProvider, type SearchResponse } from './types';

export class TavilyProvider implements SearchProvider {
  readonly code = 'tavily' as const;
  readonly label = 'Tavily';
  readonly supportsArabic = false; // partial in practice; the router prefers others for Arabic queries
  readonly supportsNews = true;
  constructor(private apiKey = process.env.TAVILY_API_KEY, private fetchImpl: typeof fetch = fetch) {}

  available() { return !!this.apiKey; }

  async search(q: SearchQuery, o: SearchOptions): Promise<SearchResponse> {
    if (!this.apiKey) throw new ProviderError(this.code, 'TAVILY_API_KEY is not set', 'auth');
    const news = !['research', 'interview', 'media'].includes(q.category);
    let res: Response;
    try {
      res = await this.fetchImpl('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
        body: JSON.stringify({
          query: q.text, topic: news ? 'news' : 'general', ...(news ? { days: o.windowDays } : {}),
          max_results: Math.min(o.maxResults, 20), search_depth: 'basic', include_answer: false, include_raw_content: false,
          exclude_domains: o.blockedDomains ?? [],
        }),
        signal: o.signal,
      });
    } catch (e) {
      throw new ProviderError(this.code, (e as Error).message, 'network');
    }
    if (res.status === 401 || res.status === 403) throw new ProviderError(this.code, `HTTP ${res.status}`, 'auth');
    if (res.status === 429) throw new ProviderError(this.code, 'rate limited', 'rate_limited');
    if (!res.ok) throw new ProviderError(this.code, `HTTP ${res.status}`, 'bad_response');
    const json = (await res.json()) as TavilyResponse;
    return { hits: parseTavily(json, q.lang), usage: { requests: 1 }, raw: json };
  }
}

interface TavilyResponse { results?: { url: string; title: string; content?: string; published_date?: string; score?: number }[] }

export function parseTavily(json: TavilyResponse, lang: SearchQuery['lang']): SearchHit[] {
  return (json.results ?? []).filter((r) => r.url && r.title).map((r) => {
    const d = r.published_date ? new Date(r.published_date) : undefined;
    return { url: r.url, title: r.title, snippet: r.content, pageAge: r.published_date, publishedAt: d && !isNaN(+d) ? d.toISOString().slice(0, 10) : undefined, lang };
  });
}
