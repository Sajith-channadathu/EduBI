// Claude web search provider: the Messages API with the web_search server tool. Server-side
// only (it imports the Anthropic SDK and reads the key from the environment); the portal
// never imports this file.
import Anthropic from '@anthropic-ai/sdk';
import type { SearchHit, SearchQuery } from '../types';
import { ProviderError, type SearchOptions, type SearchProvider, type SearchResponse } from './types';

export const CLAUDE_MODEL = 'claude-opus-5-5';

const TZ: Record<string, string> = { AE: 'Asia/Dubai', SA: 'Asia/Riyadh', QA: 'Asia/Qatar', KW: 'Asia/Kuwait', BH: 'Asia/Bahrain', OM: 'Asia/Muscat', EG: 'Africa/Cairo', NG: 'Africa/Lagos', KE: 'Africa/Nairobi', ZA: 'Africa/Johannesburg' };

export class ClaudeWebSearchProvider implements SearchProvider {
  readonly code = 'claude_web_search' as const;
  readonly label = 'Claude web search';
  readonly supportsArabic = true;
  readonly supportsNews = true;
  private client?: Anthropic;
  constructor(private apiKey = process.env.ANTHROPIC_API_KEY, private maxUsesPerQuery = 2) {}

  available() { return !!this.apiKey; }

  async search(q: SearchQuery, o: SearchOptions): Promise<SearchResponse> {
    if (!this.apiKey) throw new ProviderError(this.code, 'ANTHROPIC_API_KEY is not set', 'auth');
    this.client ??= new Anthropic({ apiKey: this.apiKey });
    const prompt =
      `Search the web for ${q.lang === 'ar' ? 'Arabic-language' : 'English-language'} reports matching this research query:\n"${q.text}"\n\n` +
      `Focus on items published in the last ${o.windowDays} days about the business of education (investment, operators, projects, ` +
      `transactions, regulation, tenders, executive interviews, research). Skip consumer content such as admissions tips or exam results. ` +
      `After searching, list the most relevant results, one per line, as: URL | publication date if known | why it is relevant (max 15 words).`;
    const messages: Anthropic.MessageParam[] = [{ role: 'user', content: prompt }];
    const hits = new Map<string, SearchHit>();
    let inputTokens = 0, outputTokens = 0, webSearches = 0;
    try {
      for (let turn = 0; turn < 3; turn++) {
        const res = await this.client.messages.create({
          model: CLAUDE_MODEL,
          max_tokens: 4000,
          output_config: { effort: 'low' },
          tools: [{
            type: 'web_search_20260209', name: 'web_search', max_uses: this.maxUsesPerQuery,
            ...(o.blockedDomains?.length ? { blocked_domains: o.blockedDomains.slice(0, 64) } : {}),
            ...(q.country ? { user_location: { type: 'approximate' as const, country: q.country, timezone: TZ[q.country] ?? null } } : {}),
          }],
          messages,
        }, { signal: o.signal });
        inputTokens += res.usage.input_tokens; outputTokens += res.usage.output_tokens;
        webSearches += res.usage.server_tool_use?.web_search_requests ?? 0;
        collectHits(res.content, q.lang, hits);
        if (res.stop_reason !== 'pause_turn') break;
        messages.push({ role: 'assistant', content: res.content }); // resume a paused server-tool loop
      }
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new ProviderError(this.code, e.message, 'auth');
      if (e instanceof Anthropic.RateLimitError) throw new ProviderError(this.code, e.message, 'rate_limited');
      if (e instanceof Anthropic.APIConnectionError) throw new ProviderError(this.code, e.message, 'network');
      if (e instanceof Anthropic.APIError) throw new ProviderError(this.code, e.message, 'bad_response');
      throw e;
    }
    // Rough usage estimate for the budget guard; actual billing comes from the Console.
    const estUsd = webSearches * 0.01 + inputTokens * 4e-6 + outputTokens * 20e-6;
    return { hits: [...hits.values()].slice(0, o.maxResults), usage: { requests: 1, webSearches, inputTokens, outputTokens, estUsd } };
  }
}

/** Harvest web_search_result blocks (URL, title, page age) and any cited text as the snippet. */
export function collectHits(content: Anthropic.ContentBlock[], lang: SearchQuery['lang'], into = new Map<string, SearchHit>()) {
  for (const block of content) {
    if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
      for (const r of block.content) {
        if (!into.has(r.url)) into.set(r.url, { url: r.url, title: r.title, pageAge: r.page_age ?? undefined, lang });
      }
    }
    if (block.type === 'text' && block.citations) {
      for (const c of block.citations) {
        if (c.type !== 'web_search_result_location') continue;
        const h = into.get(c.url) ?? { url: c.url, title: c.title ?? c.url, lang };
        h.snippet = [h.snippet, c.cited_text].filter(Boolean).join(' … ').slice(0, 600);
        into.set(c.url, h);
      }
    }
  }
  return into;
}
