// Provider router: tries enabled providers in priority order and falls back on errors or rate
// limits. Arabic queries skip providers without Arabic support.
import type { SearchExecution, SearchQuery } from '../types';
import { ProviderError, type SearchOptions, type SearchProvider, type SearchResponse } from './types';

export interface RoutedResult { response?: SearchResponse; execution: Omit<SearchExecution, 'id'>; provider?: SearchProvider }

export async function routeSearch(providers: SearchProvider[], q: SearchQuery, o: SearchOptions, now = () => new Date()): Promise<RoutedResult[]> {
  const attempts: RoutedResult[] = [];
  const eligible = providers.filter((p) => p.available() && (q.lang === 'en' || p.supportsArabic));
  for (const p of eligible) {
    const t0 = Date.now();
    try {
      const response = await p.search(q, o);
      attempts.push({ response, provider: p, execution: { queryId: q.id, provider: p.code, at: now().toISOString(), durationMs: Date.now() - t0, status: 'ok', resultCount: response.hits.length, usage: response.usage } });
      return attempts;
    } catch (e) {
      const err = e instanceof ProviderError ? e : new ProviderError(p.code, (e as Error).message, 'bad_response');
      attempts.push({ provider: p, execution: { queryId: q.id, provider: p.code, at: now().toISOString(), durationMs: Date.now() - t0, status: err.kind === 'rate_limited' ? 'rate_limited' : 'error', resultCount: 0, error: err.message } });
      // try the next provider
    }
  }
  if (!eligible.length) attempts.push({ execution: { queryId: q.id, provider: 'none', at: now().toISOString(), durationMs: 0, status: 'error', resultCount: 0, error: 'No enabled provider with credentials supports this query' } });
  return attempts;
}
