// Steps 5–7 behind one interface: classify, extract, judge, summarise. Two implementations
// return the same shape: the rules enricher below (offline, deterministic, used by tests) and
// the Claude enricher in llm.ts (used when an API key is configured). The cycle does not care
// which one ran; the candidate records it in summaryMethod.
import { classifyText, consumerExclusion, detectCountries, detectSectors, extract, ruleJudgments, ruleSummary } from './classify';
import { extractMentions } from './match';
import { detectInjection } from './untrusted';
import type { ContentClass, EntityMention, Extracted, Lang } from './types';

/** One retrieved item, as given to an enricher. All text is untrusted. */
export interface RawItem { index: number; url: string; title: string; snippet: string; publisher: string; publisherType: string; lang: Lang; publishedAt?: string }

export interface Enrichment {
  index: number;
  classes: ContentClass[];
  primary: ContentClass;
  excluded?: string;
  countries: string[];
  sectors: string[];
  mentions: EntityMention[];
  extracted: Extracted;
  commercial: number;
  impact: number;
  summary: string;
  why: string;
  injectionFlags: string[];
  followUpQuestions: string[];
  author?: string;
}

export interface Enricher { readonly code: 'claude' | 'rules'; enrich(items: RawItem[]): Promise<Enrichment[]> }

export function rulesEnrich(it: RawItem): Enrichment {
  const text = `${it.title}. ${it.snippet}`;
  const { classes, primary } = classifyText(text);
  // A bare headline from an education query may not say "school": only exclude it as off-topic when there is a snippet to judge.
  const ex = consumerExclusion(text);
  const excluded = ex && !(ex.startsWith('Not about') && !it.snippet) ? ex : undefined;
  const x = extract(text);
  // Headlines are often in Title Case, which confuses name extraction: prefer the snippet.
  const mentions = extractMentions(it.snippet.length > 80 ? it.snippet : it.title);
  const countries = detectCountries(text);
  const sectors = detectSectors(text);
  const j = ruleJudgments(classes, x, text);
  const s = ruleSummary({ publisher: it.publisher, primary, countries, sectors, x, entities: mentions.map((m) => m.name) });
  const orgs = mentions.filter((m) => m.kind !== 'person').map((m) => m.name);
  const followUpQuestions = [
    ...(classes.includes('transaction') && !x.amounts.length && orgs[0] ? [`What was the value and stake in the ${orgs[0]} transaction?`] : []),
    ...(classes.includes('education_project') && !x.capacity && orgs[0] ? [`What capacity and opening date does the ${orgs[0]} project have?`] : []),
    ...(classes.includes('commercial_signal') && orgs[0] ? [`Is ${orgs[0]} confirmed to be expanding, and where?`] : []),
  ];
  return {
    index: it.index, classes, primary, excluded, countries, sectors, mentions, extracted: x,
    commercial: j.commercial, impact: j.impact, summary: s.summary, why: s.why, injectionFlags: detectInjection(text), followUpQuestions,
  };
}

export const rulesEnricher: Enricher = {
  code: 'rules',
  async enrich(items) { return items.map(rulesEnrich); },
};
