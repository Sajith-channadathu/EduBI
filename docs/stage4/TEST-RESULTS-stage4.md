# Stage 4 test results (3 December 2026)

## Automated (`npm test`, vitest)
- **117 of 117 tests pass**, across 5 files. 35 of them are new in `tests/engine.test.ts`. The 82 Stage 3 tests are unchanged and still pass.
- The new tests cover:
  - brief weights and bands; editable thresholds; re-ranking when weights change
  - slower ageing for interviews; the credibility penalty for embedded instructions
  - multi-label classification; consumer exclusion; extraction with USD equivalents; organisation names; ID matching
  - URL canonicalisation; date parsing and windows; newly discovered publishers
  - injection detection in English and Arabic; the wrapper that can't be broken out of; holding flagged items back
  - provider fallback on rate limits; missing credentials; Brave and Tavily parsing
  - the query library; research history and limits; request, time and spend stops; follow-ups dropped beyond the depth limit
  - one featured report per event; keeping an older interview; pins and rejections; gates for new publishers and unknown dates
  - hypotheses with evidence that are never confirmed; watchlist matches and suggestions
  - one approval creating an article, organisations, a transaction, a relationship and an event
  - dependent changes skipped when an entity is rejected
  - never creating a listing from a hypothesis
  - a full 14-step cycle on the real recording; stopping at the request limit
- `npx tsc --noEmit`: clean. `next build`: succeeds.

## Browser (`scripts/e2e/engine.mjs`, headless Chrome, at 1440, 768 and 390 px)
- All 15 engine admin sections render with no page errors.
- Approval flow: open the OFG Education candidate, prepare the bundle, approve all, then publish. This created:
  - a curated article (`/news/ofg-education-enters-gcc-schools-market-with-two-uae-acquisitions`)
  - 3 organisations (OFG Education, Crown American Private School, Gulf International Private Academy)
  - 1 transaction, 1 relationship and 1 timeline event
- Each created page was opened and mentions OFG Education. The item also appears in News, Publishing history, the engine audit log and the main Audit page.
- Screenshots are in the review pack under `screenshots/{desktop,tablet,mobile}`.

## Not tested
- Live API calls to Claude, Brave and Tavily. There is no key, and Brave and Tavily are blocked by the network policy. See UNRESOLVED-ISSUES.

## Deployment update tests (3 December 2026)

- **Unit tests and type check:** 117 of 117 tests pass, and `tsc --noEmit` reports no errors.
- **Static package** (`EduBI-Bluehost-Test.zip`, extracted and served by a plain web server, which stands in for Bluehost):
  - The manual import end-to-end test passes: it creates a curated article, an organisation and a project.
  - The engine end-to-end test passes.
  - meta robots is `noindex, nofollow`, and there are no page errors.
- **Local app** (PostgreSQL 16 without pgvector, `scripts/e2e/local.mjs`), all passing:
  - The first start seeds 204 records.
  - A manual import is published, and survives a page reload: the article, the organisation, the desk import and the publication history all come back.
  - The enquiry inbox is stored privately.
  - From the admin: a simulation cycle runs and is stored, the database is backed up (both .dump and .json), and an update package is exported.
- **Command-line scripts:**
  - `setup.mjs` works for a fresh install and for a re-run.
  - `restore.mjs` restores both .json and .dump backups, and makes a safety backup first.
  - `run-cycle.mjs` runs in simulation, and refuses `--provider claude` (exit code 3).
  - The history trigger records edits.
- **Not tested on real Windows here.** The .bat files are thin wrappers around the Node scripts tested above. Windows-specific paths (finding PostgreSQL under Program Files, opening the browser, Task Scheduler) need a first run on the laptop.
