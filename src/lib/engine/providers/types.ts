// Brief §1: an interchangeable search provider interface. Every discovery method (web search
// APIs, news APIs, Claude web search, RSS, official feeds, approved extraction, submissions)
// implements the same contract, and the router decides which one runs.
import type { ProviderUsage, SearchHit, SearchQuery } from '../types';

export interface SearchOptions {
  maxResults: number;
  /** Only results published within this many days, where the provider supports it. */
  windowDays: number;
  /** Domains never to return (blocked publishers). */
  blockedDomains?: string[];
  signal?: AbortSignal;
}

export interface SearchResponse { hits: SearchHit[]; usage: ProviderUsage; raw?: unknown }

export interface SearchProvider {
  /** Stable code, matching search_providers.code. */
  readonly code: 'claude_web_search' | 'brave' | 'tavily' | 'fixture' | 'rss' | 'submission';
  readonly label: string;
  readonly supportsArabic: boolean;
  readonly supportsNews: boolean;
  /** True when credentials are configured (never exposes the key itself). */
  available(): boolean;
  search(q: SearchQuery, o: SearchOptions): Promise<SearchResponse>;
}

export class ProviderError extends Error {
  constructor(public provider: string, message: string, public kind: 'auth' | 'rate_limited' | 'network' | 'bad_response' | 'blocked_by_policy') {
    super(`${provider}: ${message}`);
  }
}
