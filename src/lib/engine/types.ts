// Types for the autonomous editorial and market intelligence engine (Stage 4).
// They mirror db/schema.sql Part B so the pilot JSON can be loaded into Postgres unchanged.

export type Lang = 'en' | 'ar';
export type Slot = 'morning' | 'midday' | 'evening' | 'manual';

export type ContentCategory =
  | 'news' | 'interview' | 'research' | 'statistics' | 'project' | 'branch_campus' | 'transaction' | 'listing'
  | 'requirement' | 'property' | 'regulation' | 'tender' | 'edtech_investment' | 'appointment' | 'media';

/** Brief §3: multi-label content classes. */
export type ContentClass =
  | 'news' | 'interview' | 'opinion' | 'analysis' | 'research_report' | 'investment_opportunity' | 'transaction'
  | 'education_project' | 'regulatory' | 'tender' | 'leadership_appointment' | 'commercial_signal';

export const CONTENT_CLASSES: ContentClass[] = [
  'news', 'interview', 'opinion', 'analysis', 'research_report', 'investment_opportunity', 'transaction',
  'education_project', 'regulatory', 'tender', 'leadership_appointment', 'commercial_signal',
];

export interface SearchQuery {
  id: string;
  text: string;
  lang: Lang;
  country?: string;          // ISO-2
  sector?: string;           // sector slug
  category: ContentCategory;
  topic?: string;            // commercial topic
  windowDays: number;
  origin: 'library' | 'follow_up' | 'watchlist' | 'editor';
  parentId?: string;
  depth: number;
  active: boolean;
}

/** What a provider returns for one result. Everything here is untrusted text from the web. */
export interface SearchHit {
  url: string;
  title: string;
  snippet?: string;
  publishedAt?: string;      // ISO date if the provider or page states it
  pageAge?: string;          // raw provider value, e.g. "3 days ago" or "December 1, 2026"
  source?: string;           // provider-reported site name
  lang?: Lang;
}

export interface ProviderUsage { requests: number; webSearches?: number; inputTokens?: number; outputTokens?: number; estUsd?: number }

export interface SearchExecution {
  id: string;
  queryId: string;
  provider: string;
  at: string;
  durationMs: number;
  status: 'ok' | 'error' | 'rate_limited' | 'skipped_budget';
  resultCount: number;
  error?: string;
  usage?: ProviderUsage;
}

export type Permission = 'blocked' | 'link_only' | 'link_and_summary' | 'excerpt_allowed' | 'full_text_licensed';

export interface Publisher {
  id: string;
  name: string;
  domain: string;
  type: 'media' | 'company' | 'government' | 'regulator' | 'research' | 'association' | 'blog' | 'podcast_video' | 'unknown';
  credibility: number;           // 0–100
  credibilityBasis: string;
  permission: Permission;
  imageRights: 'none' | 'licensed' | 'own_content';
  paywalled: boolean;
  status: 'new' | 'reviewed' | 'trusted' | 'blocked';
  firstSeen: string;
}

export interface EntityMention { name: string; role?: string; kind: 'org' | 'person' | 'institution' | 'project' | 'regulator' | 'country' | 'investor' | 'university' | 'developer' }

export interface EntityMatch {
  mention: EntityMention;
  matchedId?: string;            // permanent ID in the intelligence database, or undefined for a proposed new entity
  matchedLabel?: string;
  score: number;                 // 0–1
  method: 'exact_alias' | 'token_overlap' | 'llm' | 'none';
}

export interface Extracted {
  amounts: { value: number; currency: string; usdMillions?: number; text: string }[];
  capacity?: number;
  years: number[];
  eventDate?: string;
  locations: string[];
}

/** Signals behind the eight score components, so the admin can re-weight without re-running a cycle. */
export interface ScoreSignals {
  commercial: number;    // 0–100 judgment (LLM or rules)
  impact: number;        // 0–100 judgment (LLM or rules)
  watchlistHits: number;
  newEntities: number;
  similarityToExisting: number;   // 0–1, highest similarity to published EduBI items or previous placements
}

export interface Hypothesis {
  id: string;
  statement: string;
  type: 'possible_transaction' | 'possible_market_entry' | 'possible_opportunity' | 'possible_relationship' | 'trend';
  entityIds: string[];
  confidence: number;
  status: 'open' | 'supported' | 'confirmed' | 'refuted';
  evidence: { candidateId: string; url: string; note: string; supports: boolean }[];
}

export type Label = 'External' | 'EduBI original' | 'Press release' | 'AI insight';

export interface Candidate {
  id: string;
  cycleId: string;
  queryId: string;
  executionId: string;
  url: string;                   // canonical URL
  originalHeadline: string;
  snippet: string;               // provider snippet, sanitised and length-capped; internal only
  publisherId: string;
  author?: string;
  lang: Lang;
  publishedAt?: string;          // publication date
  eventDate?: string;            // event date (extracted)
  discoveredAt: string;          // discovery date
  dateConfidence: 'stated' | 'inferred' | 'unknown';
  classes: ContentClass[];
  primaryClass: ContentClass;
  countries: string[];
  sectors: string[];
  entities: EntityMatch[];
  extracted: Extracted;
  summary: string;               // brief ORIGINAL summary
  whyItMatters: string;
  summaryMethod: 'claude' | 'rules';
  label: Label;
  verification: 'unverified' | 'corroborated' | 'verified' | 'disputed';
  permission: Permission;
  imageRights: 'none' | 'licensed' | 'own_content';
  paywalled: boolean;
  injectionFlags: string[];
  excluded?: string;             // reason, when excluded before scoring
  clusterId?: string;
  representative?: boolean;
  signals: ScoreSignals;
  followUps: string[];           // research questions raised by this item
  hypothesisIds: string[];
}

export interface Cluster { id: string; label: string; candidateIds: string[]; representativeId?: string; reason: string }

export interface ComponentScore { component: ScoreComponent; score: number; weight: number; explanation: string }
export type ScoreComponent = 'commercial' | 'strategic' | 'credibility' | 'geographic' | 'freshness' | 'impact' | 'depth' | 'novelty';
export type Band = 'lead' | 'featured' | 'regular' | 'database' | 'reject';
export interface EditorialScore { candidateId: string; total: number; band: Band; components: ComponentScore[] }

export type SlotName =
  | 'lead' | 'secondary' | 'interview' | 'intelligence' | 'transaction' | 'project' | 'opportunity' | 'newsletter' | 'regular';

export interface Placement { slot: SlotName; candidateId: string; since: string; pinned?: boolean }

export interface EditorialDecision {
  candidateId: string;
  decision: 'selected' | 'rejected' | 'promoted' | 'demoted' | 'kept' | 'pinned' | 'overridden' | 'approved' | 'published';
  slot?: SlotName;
  reason: string;
  comparedWith: string[];
  by: string;
}

export interface WatchlistDef {
  id: string;
  name: string;
  type: 'operator' | 'investor' | 'university' | 'developer' | 'executive' | 'country_sector' | 'project' | 'pending_transaction' | 'policy' | 'trend';
  keywords: string[];          // English and Arabic
  entityIds: string[];
  origin: 'editor' | 'ai_suggested';
  status: 'suggested' | 'active' | 'paused';
}

export interface WatchlistEvent { watchlistId: string; candidateId: string; summary: string }

export interface FollowUpTask {
  id: string;
  question: string;
  fromCandidateId?: string;
  depth: number;
  queries: SearchQuery[];
  status: 'queued' | 'ran' | 'dropped_limit' | 'duplicate';
  reason?: string;
}

export interface CycleLimits { maxDepth: number; maxRequests: number; maxSeconds: number; maxUsd: number; perQueryResults: number }

export interface StepResult { step: number; name: string; count: number; note?: string; ms?: number }

export interface LogLine { at: string; level: 'info' | 'warn' | 'error'; message: string }

export interface CycleResult {
  id: string;
  slot: Slot;
  startedAt: string;
  finishedAt: string;
  asOf: string;                  // date used for freshness
  provider: string;
  classifier: 'claude' | 'rules';
  status: 'completed' | 'stopped_limit' | 'failed';
  limits: CycleLimits;
  usage: ProviderUsage & { seconds: number };
  steps: StepResult[];
  queries: SearchQuery[];
  executions: SearchExecution[];
  publishers: Publisher[];
  candidates: Candidate[];
  clusters: Cluster[];
  hypotheses: Hypothesis[];
  watchlists: WatchlistDef[];
  watchlistEvents: WatchlistEvent[];
  followUps: FollowUpTask[];
  scores: EditorialScore[];
  placements: Placement[];
  decisions: EditorialDecision[];
  newsletter: string[];
  skippedQueries: { queryId: string; text: string; reason: string }[];
  log: LogLine[];
  note?: string;
}
