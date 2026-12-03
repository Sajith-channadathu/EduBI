# Stage 4 changelog

Date: 3 December 2026. The existing portal, design and data are kept. All new records sit in a separate **live pilot** layer, which is labelled on every page.

## Architecture and schema (brief §12, first priority)
- `docs/stage4/ARCHITECTURE-editorial-engine.md`: components, the 14-step cycle, the provider evaluation, attribution and security rules, the 15 admin sections, deployment and open decisions.
- `db/schema.sql`: 47 tables for PostgreSQL 16, validated against a real Postgres 16 instance.
  - The tables listed in §11 are included: search queries, executions, discovery candidates, source documents, classifications, duplicate clusters, scores and component scores, editorial decisions, featured placements, publication history, entity matching candidates, hypotheses, supporting evidence, watchlists, watchlist events and follow-up tasks.
  - They link to the permanent IDs, the review workflow and the audit log.
  - CHECK constraints enforce that external items carry a URL and publisher and no body, and that listings need an authority record or source.

## Engine (src/lib/engine)
- **§1 Discovery.**
  - One `SearchProvider` interface with implementations for Claude web search (`web_search_20260209`), Brave, Tavily and recorded results.
  - A priority router falls back to the next provider on errors and rate limits, and skips providers without Arabic support for Arabic queries.
  - The engine works with publishers it has never seen. A new publisher gets a provisional credibility for its type and appears under "Newly discovered sources".
- **§2 Research strategy.**
  - The query library has 23 queries, in English and Arabic, by country, sector, category and topic, each with a date window.
  - A planner applies research history and limits.
  - Publication, event and discovery dates are kept separate. Dates are also inferred from URLs, and items with unknown dates can't be published until the date is confirmed.
  - Follow-up queries are generated from discoveries and run within the same cycle. They are bounded by depth (2), request count (60), time (15 minutes) and spend (USD 3 by default).
- **§3 Classification.**
  - Items are classified into the 12 classes, with more than one class allowed and a primary class.
  - Consumer content is excluded unless it has industry significance.
  - Extraction covers amounts with currency and a USD equivalent, capacity, years and named organisations.
- **§4 Scoring.**
  - The brief's weights (25/20/15/10/10/10/5/5) apply to eight components, each with a plain-English explanation.
  - The bands are 85, 75, 60 and 45. Weights and thresholds can be edited in the admin, and everything re-ranks immediately.
- **§5 Editor-in-chief.**
  - It fills these slots: lead, secondary stories, interview, intelligence, transaction, project, opportunity, newsletter and regular.
  - Gates run before ranking: exclusion, blocked publishers, embedded instructions, duplicate reports, unreviewed new publishers and unknown dates.
  - Secondary stories follow diversity rules.
  - Featured items from earlier cycles are compared with new candidates, with a margin. An older interview or research piece can stay featured.
  - Every select, reject, promote, demote and keep decision is recorded with its reason.
- **§6 Curate and link.**
  - External items are stored with the original headline, publisher, author, URL, dates, our brief summary, why it matters, entities, score, verification, permission and image rights.
  - There is no body. Link-only publishers get no summary, and paywalls are never bypassed.
  - The labels are External, Press release, EduBI original and AI insight.
- **§7 Knowledge graph.**
  - Entities are matched to permanent IDs, and new entities are proposed.
  - Hypotheses are kept apart from verified relationships, each with its evidence and a confidence. A hypothesis can never become a listing.
- **§8 Watchlists.** There are six editor watchlists. AI suggestions appear when an organisation keeps recurring. Watchlist events and follow-up research history are recorded.
- **§10 Cycles.**
  - The runner `scripts/engine/run-cycle.ts` covers the morning, midday and evening slots in UAE time.
  - It honours the pause switch.
  - Nothing is published without editor approval.
  - Retrieved text is treated as untrusted: it is cleaned, capped, wrapped as data, and checked for injection in English and Arabic. The Claude classification call has no tools.

## Admin (brief §9)
- There is a new "Intelligence engine" group with 15 sections:
  - Discovery activity; candidate content inbox, with review and publish
  - Featured recommendations; homepage editorial schedule; editorial scoring
  - Duplicate event clusters; entity and relationship suggestions, with hypotheses
  - Intelligence watchlists, with follow-ups; emerging trends
  - Search query manager; search provider configuration
  - Newly discovered sources; source permissions and attribution
  - Publishing history; agent execution logs
- An editor can:
  - adjust weights and thresholds
  - change a ranking (±5)
  - pin to a slot, demote or reject an item
  - review or block a publisher
  - pause automation, or turn queries, providers and watchlists on and off
  - approve, edit or reject each proposed change
- Every action is written to an audit trail.

## Portal
- A curated external article page shows a label, the original headline and publisher, our brief, why it matters, a prominent "Read the full story at [publisher]" button, an attribution box and the linked intelligence records.
- Organisation, project and transaction pages show a "Live pilot: unverified" note on records created from discovery.
- News lists show the label and the publisher.
- The site banner now says that "Live pilot" items link to real published sources.

## Pilot data
- `src/data/live/recordings/2026-12-03.json` holds real search results captured on 3 December 2026 with Claude web search in the build session: 27 results for 10 library queries plus 10 results for 4 follow-up queries.
  - Dates and short descriptions come from each page's metadata where the site allowed it.
  - Two sites refused fetching. Their items keep the title and URL only.
- `src/data/live/latest-cycle.json` is a full cycle run over that recording.

## Tests
- `tests/engine.test.ts` adds 35 tests. The full suite now has 117 tests, and all pass.
- `scripts/e2e/engine.mjs` is a browser check of all 15 sections and of the approval flow, at 1440, 768 and 390 px.

## Deployment update (3 December 2026)

- **Bluehost static package.** `scripts/bluehost/build-package.mjs` builds `EduBI-Bluehost-Test.zip`, or `EduBI-Bluehost-Update.zip` with `--update`. Indexing is blocked through robots.txt, meta robots and X-Robots-Tag. The build includes `.htaccess` and scans every file for secrets and private records.
- **Manual research import.** Admin › Intelligence engine › Manual research import accepts CSV, JSON or pipe-separated lines.
- **Feature status page.** Admin › Feature status shows what fully works, what is demonstration only, and what is disabled until approval.
- **Windows local app.**
  - Runs on Next.js and PostgreSQL. API routes (`route.local.ts`) are built only in the local target.
  - Every change is saved, and earlier versions are kept in `app_record_history`.
  - The Admin › Local app and export page offers a simulation cycle, a backup and both Bluehost exports.
- **Windows scripts:** Install, Start, Backup, Restore, Reset, Run cycle, Schedule cycles and Export (update or full) .bat files.
- **Optional pgvector.** `db/schema.sql` now installs without pgvector; trigram matching is used instead.
- **Paid APIs disabled.** All paid APIs stay disabled until the owner approves them. The runner exits with code 3 for paid providers unless `EDUBI_PAID_APIS=approved`.
