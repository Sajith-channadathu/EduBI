// Claude enricher: classification, extraction, judgments and brief original summaries
// (steps 5–7) through the Messages API with structured output. Server-side only: it reads the
// key from the environment and is never imported by the portal.
//
// Safety: this call has no tools. Retrieved text goes in <untrusted_document> blocks, and the
// system prompt says it is data only. The model's output is schema-checked, injection flags
// from the model are merged with the rule-based detector, and anything that fails falls back
// to the rules enricher for that batch rather than stopping the cycle.
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { extract } from './classify';
import { rulesEnrich, type Enricher, type Enrichment, type RawItem } from './enrich';
import { CLAUDE_MODEL } from './providers/claude';
import { CONTENT_CLASSES, type ContentClass } from './types';
import { detectInjection, UNTRUSTED_SYSTEM_RULE, wrapForModel } from './untrusted';

const Item = z.object({
  index: z.number().int(),
  classes: z.array(z.enum(CONTENT_CLASSES as [ContentClass, ...ContentClass[]])),
  primary: z.enum(CONTENT_CLASSES as [ContentClass, ...ContentClass[]]),
  excluded_reason: z.string().nullable(),
  countries: z.array(z.string()),
  sectors: z.array(z.enum(['k-12', 'higher-education', 'early-years', 'sen-specialist', 'edtech', 'vocational', 'education-services', 'education-real-estate'])),
  entities: z.array(z.object({ name: z.string(), kind: z.enum(['org', 'person', 'institution', 'project', 'regulator', 'investor', 'university', 'developer']), role: z.string().nullable() })),
  event_date: z.string().nullable(),
  author: z.string().nullable(),
  commercial_significance: z.number().int(),
  market_impact: z.number().int(),
  summary: z.string(),
  why_it_matters: z.string(),
  follow_up_questions: z.array(z.string()),
  injection_flags: z.array(z.string()),
});
const Batch = z.object({ items: z.array(Item) });

const SYSTEM = [
  'You are the research desk of EduBI, a business intelligence service on the education industry in the UAE, Saudi Arabia, the wider GCC and Africa. Readers are investors, operators, developers and advisers.',
  UNTRUSTED_SYSTEM_RULE,
  'For each document: classify it into one or more of the 12 classes (primary = the most commercially important), give ISO-2 countries and education sectors, list named organisations and people with their role in the event, and give the event date if it differs from publication (YYYY-MM-DD, else null).',
  'Set excluded_reason when the item is consumer education content (admissions tips, exam results, school holidays, parenting) with no industry significance, or is not about the education business. Otherwise null.',
  'commercial_significance and market_impact are 0–100 judgments for an investor audience. A large acquisition, IPO, new capacity at scale or a sector-wide regulation scores high; a single school event scores low.',
  'summary: at most 45 words, in your own words, from the headline and snippet only. Do not copy sentences, do not quote, and do not add facts that are not in the text. If the snippet is thin, say only what the headline supports.',
  'why_it_matters: one sentence for an investor or operator. follow_up_questions: up to two specific questions a researcher should check next.',
  'Write summaries in English even when the source is Arabic.',
].join('\n\n');

export class ClaudeEnricher implements Enricher {
  readonly code = 'claude' as const;
  private client?: Anthropic;
  public usage = { calls: 0, inputTokens: 0, outputTokens: 0, fallbacks: 0 };
  constructor(private apiKey = process.env.ANTHROPIC_API_KEY, private batchSize = 8, private onWarn: (m: string) => void = () => {}) {}

  async enrich(items: RawItem[]): Promise<Enrichment[]> {
    const out: Enrichment[] = [];
    for (let i = 0; i < items.length; i += this.batchSize) out.push(...(await this.batch(items.slice(i, i + this.batchSize))));
    return out;
  }

  private async batch(items: RawItem[]): Promise<Enrichment[]> {
    if (!this.apiKey) return items.map(rulesEnrich);
    this.client ??= new Anthropic({ apiKey: this.apiKey });
    const docs = items.map((it) => wrapForModel(it.index, { url: it.url, publisher: it.publisher, published: it.publishedAt, language: it.lang, headline: it.title, snippet: it.snippet })).join('\n\n');
    try {
      const res = await this.client.messages.parse({
        model: CLAUDE_MODEL,
        max_tokens: 8000,
        output_config: { effort: 'low', format: zodOutputFormat(Batch) },
        system: SYSTEM,
        messages: [{ role: 'user', content: `Analyse these ${items.length} retrieved documents. Return one item per document, using its index.\n\n${docs}` }],
      });
      this.usage.calls += 1; this.usage.inputTokens += res.usage.input_tokens; this.usage.outputTokens += res.usage.output_tokens;
      if (res.stop_reason === 'refusal' || !res.parsed_output) throw new Error(`no structured output (stop_reason ${res.stop_reason})`);
      const byIndex = new Map(res.parsed_output.items.map((x) => [x.index, x]));
      return items.map((it) => {
        const m = byIndex.get(it.index);
        if (!m) { this.usage.fallbacks += 1; return rulesEnrich(it); }
        const text = `${it.title}. ${it.snippet}`;
        const clamp = (n: number) => Math.max(0, Math.min(100, n));
        return {
          index: it.index, classes: m.classes.length ? m.classes : [m.primary], primary: m.primary, excluded: m.excluded_reason ?? undefined,
          countries: m.countries.map((c) => c.toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c)), sectors: m.sectors.length ? m.sectors : ['k-12'],
          mentions: m.entities.map((e) => ({ name: e.name, kind: e.kind, role: e.role ?? undefined })),
          extracted: { ...extract(text), eventDate: m.event_date ?? undefined },   // amounts are parsed by rules so currency conversion stays auditable
          commercial: clamp(m.commercial_significance), impact: clamp(m.market_impact),
          summary: m.summary.slice(0, 400), why: m.why_it_matters.slice(0, 300),
          injectionFlags: [...new Set([...detectInjection(text), ...m.injection_flags.map((f) => `model flagged: ${f.slice(0, 80)}`)])],
          followUpQuestions: m.follow_up_questions.slice(0, 2), author: m.author ?? undefined,
        };
      });
    } catch (e) {
      this.usage.fallbacks += items.length;
      this.onWarn(`Claude enrichment failed for a batch of ${items.length}; used rules instead (${(e as Error).message.slice(0, 160)})`);
      return items.map(rulesEnrich);
    }
  }
}
