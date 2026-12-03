# EduBI production architecture, Stage 4: autonomous editorial and market intelligence engine

Status: draft for review, 3 December 2026. It extends PRD v1.1 and does not replace it. Brief references (§1–§12) point to sajith's requirements of 3 December 2026. Schema: `db/schema.sql` (PostgreSQL 16). It is validated by loading it into a clean database: 47 tables, with pgvector columns swapped for arrays because the test machine has no pgvector. Pilot code: `src/lib/engine/` (shared by the portal and the runner) and `engine/` (the command-line runner).

## 1. What changes

EduBI stops depending on a fixed list of feeds. Three times a day, a research cycle searches the open web in English and Arabic. It finds publishers it has never seen before, compares what it finds, and keeps the important items. Each item is linked to the knowledge graph (organisations, projects, transactions, people, countries), scored with an explained, editable model, and recommended for homepage slots. Nothing is published without a person approving it (§10). After approval, one discovered article can update several records at once. The same approval workflow shown in Stage 3 (`src/lib/workflow.ts`) carries those updates.

## 2. Components

```
            ┌──────────── Scheduler (morning 07:00 / midday 12:30 / evening 18:30 GST, configurable) ───────────┐
            ▼                                                                                                      │
  Query planner ──► Provider router ──► Validation ──► Clustering ──► Classification & extraction ──► Entity matching
  (library + watchlists     │  (Claude web search,      (dates, URL,     (URL + title       (LLM, structured output;     (aliases, trigram,
   + follow-ups, EN/AR)     │   Brave, Tavily, RSS,      permission,      similarity,        web text as untrusted       embeddings, LLM
                            │   official feeds,          paywall,         embeddings)        data)                        tie-break)
                            │   submissions)             injection)
                            ▼                                                                                              │
                     search_executions                                                                                    ▼
                                                                  Editorial scoring ──► Editor-in-chief ──► Review queue (bundles)
                                                                  (weights, bands,       (slots, diversity,    ▲      │ approve / edit / reject
                                                                   explanations)          incumbents, reasons) │      ▼
                                                                                                        Admin  │   Apply: articles (external,
  Follow-up generator ◄── hypotheses & watchlist events ◄────────────────────────────────────────────────┘      linked), records, relationships,
  (depth, request, time, budget limits; research history)                                                       field versions, events, newsletter
```

| Component | Pilot implementation | Production |
|---|---|---|
| Provider interface | `SearchProvider` in `src/lib/engine/providers/types.ts`. Adapters: `claude.ts` (Messages API with the `web_search_20260209` server tool), `brave.ts`, `tavily.ts`, `fixture.ts` (recorded responses, used by the tests and offline) | The same interface, run by a worker (Node) on a queue. Keys live in a secret manager. |
| Query library | `src/lib/engine/queries.ts`: English and Arabic, by country × sector × content category × commercial topic, with date windows | `search_queries` table, edited in the admin Search query manager |
| Validation and security | `validate.ts` and `untrusted.ts`: canonical URLs, date parsing (publication, event and discovery dates are kept separate), publisher permission, paywall flag, and detection of prompt-injection patterns, which are flagged and ignored | The same, plus robots.txt checks for any page fetch, and per-domain rate limits |
| Clustering | `cluster.ts`: canonical URL, then title-token similarity, then shared entities and dates | Plus pgvector embeddings over headline and summary |
| Classification and summaries | `classify.ts`: the Claude structured-output path gives multi-label classes, sector, countries, entities, event date, an original 2–3 sentence summary and "why it matters". A rule-based fallback is used when no key is available. | Claude, with prompt versions recorded on each candidate |
| Entity matching | `match.ts` against the repository (aliases, normalised names, token overlap) | Trigram plus embeddings, with an LLM tie-break. Every match is a reviewable `entity_match_candidates` row. |
| Scoring | `score.ts`: 8 components with weights 25/20/15/10/10/10/5/5, each with a reason. Bands: 85 / 75 / 60 / 45. All of these are editable. | `editorial_scoring_models` (one active model, versioned) |
| Editor-in-chief | `editor.ts`: fills the slots (lead, secondaries, interview, intelligence, transaction, project, opportunity, newsletter, regular) with cluster de-duplication and country and sector diversity. Incumbents are compared with challengers using time-decayed scores, so a valuable older interview can stay. Every choice is recorded with its reason. | `featured_placements` and `editorial_decisions` |
| Follow-ups | `followup.ts`: turns entities, hypotheses and watchlist hits into new queries, up to a maximum depth and limits on requests, seconds and spend. Research history means the same query is not repeated within its window. | `follow_up_tasks` and `search_queries.origin = 'follow_up'` |
| Knowledge graph | `hypotheses.ts`: verified relationships are kept apart from analytical hypotheses. Every hypothesis carries its evidence. An inferred opportunity never becomes a listing. | `intelligence_hypotheses` and `supporting_evidence`. A CHECK constraint on `listings` requires an origin and an authority record. |
| Approval and apply | `apply.ts`: an approved candidate becomes a bundle of proposed changes (an external article, organisation updates, a project or transaction, a relationship, an event, a watchlist event), which the existing Stage 3 workflow reviews | `engine_bundles` and `review_tasks`, applied in one transaction with audit rows |

## 3. Research cycle (§10, 14 steps)

Each cycle writes a `research_cycles` row, with a step-by-step entry in `step_results`.

1. **Generate queries.** The planner takes active library queries for this slot, watchlist queries and queued follow-ups, then drops any query already run inside its window (research history).
2. **Discover.** The router sends each query to the highest-priority enabled provider and falls back to the next one on an error or rate limit. Each call is logged in `search_executions` with its usage.
3. **Validate.** Canonicalise URLs. Parse dates and keep publication, event and discovery dates apart. Drop items outside the date window. Apply the publisher's permission: blocked publishers are excluded, and paywalled pages are linked but never bypassed. New publishers are recorded with a provisional credibility score.
4. **De-duplicate and cluster.** Exact URL duplicates are merged. Reports of the same event form a cluster, and only the cluster's best report can be featured.
5. **Classify.** Multi-label classification into the 12 classes in §3. Consumer education content is excluded unless it is industry-significant, and the reason is recorded.
6. **Extract.** Amounts with currency, capacity, dates, parties and their roles, locations.
7. **Identify relationships.** Match entities to existing records. Propose new entities. Form hypotheses, each with its evidence.
8. **Score.** Eight explained components give a total from 0 to 100 and a band.
9. **Compare and rank.** Compare across the cycle, and against the current homepage and recent placements.
10. **Recommend.** Fill the slots, each with its reasons.
11. **Prepare portal updates.** Create bundles in the review queue.
12. **Publish** only what an editor has approved. External items are published as curated links with an original summary and a prominent "Read at [publisher]" link.
13. **Update watchlists and research questions.** Record watchlist events and queue follow-ups.
14. **Record results.** Usage, counts, errors, and any limit that was hit.

Default limits for a cycle (all configurable): depth 2, 60 provider requests, 15 minutes, and a USD spend cap per cycle and per month. These guard usage; they are not a pricing feature. When a limit is hit, the cycle ends with status `stopped_limit` and keeps everything found so far.

## 4. Provider evaluation (§1)

| | Claude web search (`web_search_20260209`) | Brave Search API | Tavily |
|---|---|---|---|
| Discovery quality | The model plans and refines its own searches. Good on intent-heavy queries ("expansion into Saudi Arabia") and on Arabic. | Independent index. Fast, cheap per query, and has a news endpoint with freshness filters. | Built for LLM agents. Returns cleaned content and relevance scores, with a news topic and day windows. |
| Control | `max_uses`, `allowed_domains`/`blocked_domains`, `user_location`. Results are `web_search_result` blocks with page age, plus cited text. | Exact query, country, `search_lang`, `freshness` (pd, pw, pm) | `topic: news`, `days`, include and exclude domains, `search_depth` |
| Arabic | Yes | Yes (`search_lang=ar`) | Partial |
| Structured output | Needs a second call for classification and summaries, or one call doing both | Raw results; the LLM step is separate | Raw results plus an optional answer; the LLM step is separate |
| Cost profile | Per search, plus tokens | Per request, cheapest | Per credit |
| Network status here | Reachable from this workspace | **Blocked** by this workspace's network policy | **Blocked** by this workspace's network policy |
| Pilot recommendation | **Primary** for the pilot: one key covers search, classification and summaries | Production primary for bulk news sweeps once allowed | Secondary, for deep extraction on high-score items |

The router lets any provider be primary. Recommended production setup: Brave for high-volume sweeps; Claude web search for follow-ups and Arabic intent queries; Tavily for enrichment. The final choice should follow a two-week side-by-side test logged in `search_executions.yield_score`.

## 5. Attribution and content rules (§6)

- External items are stored as `articles.content_origin = 'external_curated'`, with the original headline, publisher, author, canonical URL, publication and discovery dates, EduBI's own short summary and "why it matters". **There is no body**, which the schema enforces with a CHECK constraint.
- Four labels appear on every card and page: "External: [publisher]", "EduBI original", "Press release" and "AI insight". AI insights also carry their evidence links.
- Paywalls and access restrictions are never bypassed. Fetching a page is only allowed for publishers marked `excerpt_allowed` or higher. Pages are never fetched for blocked or robots-restricted publishers.
- Images: none, unless the image rights are `licensed` or `own_content`. Otherwise a neutral illustration is used.

## 6. Security: web content is untrusted (§10)

- Retrieved text is data. It is placed inside delimited `<untrusted_document>` blocks, and the system prompt tells the model to treat it as data and never as instructions. The classification call has **no tools**, so a hostile page cannot trigger actions.
- `untrusted.ts` strips markup, caps length, and flags instruction-like patterns (for example "ignore previous instructions", "you are now", or hidden HTML text). Flagged documents are scored with a credibility penalty and shown to the editor.
- Model outputs are validated against a schema. Entity IDs proposed by the model must exist in the database, otherwise they become "new entity" proposals for review.
- Publishing, record updates and featured placements always need human approval in R1. A future auto-publish option is limited to low-risk content: verified publisher, band "regular", no money values, no people, no status changes. It is off by default, and switching it on is audited.

## 7. Admin (§9)

Fifteen new sections sit in an "Intelligence engine" group of the existing admin. All overrides go to `audit_log`.

| Section | What it does |
|---|---|
| Search query manager | Library by country, sector, category and language. Add, pause or edit queries; see each query's yield and lineage. |
| Search provider configuration | Enable and prioritise providers, set caps and limits, see reachability and key status (never the key itself). |
| Discovery activity dashboard | Cycles, the 14 steps with their counts, usage against limits. |
| Newly discovered sources | Publishers seen for the first time: set credibility, permission, paywall and status. |
| Candidate content inbox | Every candidate with its classes, score, band, cluster, dates and labels. Approve into a bundle or reject. |
| Editorial scoring dashboard | Edit weights and thresholds and see the ranking change live; per-candidate component explanations. |
| Featured content recommendations | The editor-in-chief's slot picks with reasons. Approve, override or pin. |
| Homepage editorial schedule | Placements by slot over time, incumbents compared with challengers, pinned items. |
| Duplicate event clusters | Reports grouped by event, the representative report, merge and split. |
| Entity relationship suggestions | Proposed matches and new entities, and hypotheses kept apart from verified links, with evidence. |
| Intelligence watchlists | Watchlists, AI suggestions, events, follow-up questions. |
| Emerging trends | Topics, countries and sectors with rising counts across cycles. |
| Publishing history | What was published, where, by whom, and from which candidate. |
| Source permissions and attribution | Publisher permissions, image rights, paywall handling, and the attribution template. |
| Agent execution logs | Provider calls, errors, injection flags, limit stops, and the pause control. |

## 8. Deployment outline (for the database phase)

- **Postgres 16** with the pgvector, pg_trgm and citext extensions, applying `db/schema.sql` through migrations. Seed data: the existing mock records move in with `layer = 'demo'`; pilot records use `layer = 'live_pilot'`.
- **Worker:** a Node service running the engine on a scheduler or queue (three slots plus manual runs), with secrets in a secret manager.
- **Portal:** the Next.js app reads through an API that keeps the same function signatures as today's `src/lib/repo.ts`.
- **Observability:** each cycle and provider call is logged, and alerts fire on errors, injection flags and spend against the cap.

## 9. Open decisions

1. Which provider is primary in production once Brave and Tavily are allowed. The pilot can only use Claude web search here.
2. Publisher permission defaults: the pilot treats an unknown publisher as `link_and_summary`, meaning a link plus our own summary and no excerpts.
3. Whether interviews published as video or podcast get a transcript summary. They are currently link-only unless permission is granted.
