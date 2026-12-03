// Fixture provider: replays recorded search results. Used by the automated tests, for offline
// development, and to replay a captured live run. Recorded results are real search output and
// are still treated as untrusted data.
import type { SearchHit, SearchQuery } from '../types';
import type { SearchOptions, SearchProvider, SearchResponse } from './types';

export interface Recording { capturedAt: string; capturedWith: string; results: Record<string, SearchHit[]> }

export class FixtureProvider implements SearchProvider {
  readonly code = 'fixture' as const;
  readonly label: string;
  readonly supportsArabic = true;
  readonly supportsNews = true;
  constructor(private recording: Recording) { this.label = `Recorded results (${recording.capturedWith}, ${recording.capturedAt})`; }
  available() { return true; }
  async search(q: SearchQuery, o: SearchOptions): Promise<SearchResponse> {
    const hits = (this.recording.results[q.id] ?? this.recording.results[q.text] ?? [])
      .filter((h) => !o.blockedDomains?.some((d) => h.url.includes(d)))
      .slice(0, o.maxResults);
    return { hits, usage: { requests: 1 } };
  }
}
