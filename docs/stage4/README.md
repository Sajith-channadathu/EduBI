# Stage 4: Autonomous daily editorial and market intelligence engine

The Stage 4 brief is built into the existing EduBI portal. The design and code are unchanged except where the brief needs something new.

## What to read

| File | What it covers |
|---|---|
| `ARCHITECTURE-editorial-engine.md` | Production architecture: the 14-step cycle, the provider evaluation, attribution and security rules, the 15 admin sections, and deployment |
| `../../db/schema.sql` | PostgreSQL 16 schema with 47 tables. Part A covers the core intelligence records. Part B covers the engine: queries, executions, candidates, scores, decisions, placements, hypotheses, evidence, watchlists and follow-ups. It is validated against a real Postgres 16. |
| `CHANGELOG-stage4.md` | Everything added or changed |
| `TEST-RESULTS-stage4.md` | Automated tests and browser checks |
| `UNRESOLVED-ISSUES-stage4.md` | What is not done yet, and why |

## Where things are in the code

- `src/lib/engine/`: the engine. These are pure TypeScript modules shared by the scheduled runner and the admin.
  - `providers/`: one `SearchProvider` interface with these implementations: Claude web search, Brave, Tavily, and recorded results. The router tries providers in priority order and falls back to the next on errors.
  - `queries.ts`: the English and Arabic query library and the planner. It applies research history, date windows and limits.
  - `validate.ts`: canonical URLs, publisher resolution (including newly discovered publishers), and the publication, event and discovery dates kept apart.
  - `classify.ts`, `enrich.ts`, `llm.ts`: the 12 content classes, consumer-content exclusion, extraction and summaries. There are two paths, rules (offline) and Claude (structured output, no tools, untrusted-data wrapper).
  - `cluster.ts`, `score.ts`, `editor.ts`: duplicate events, the eight explained score components and the bands, and the AI editor-in-chief with its gates, slots, incumbents, diversity and reasons.
  - `hypotheses.ts`, `followup.ts`, `watchlists.ts`: hypotheses with evidence, bounded follow-up research, and watchlists with AI suggestions.
  - `cycle.ts`: the 14 steps. `apply.ts` turns one candidate into a review bundle and applies only the changes an editor approved.
- `scripts/engine/run-cycle.ts`: the scheduled runner (07:00, 12:30 and 18:30 Asia/Dubai). It writes `src/data/live/latest-cycle.json`.
- `src/lib/engineDesk.ts` and `src/views/admin/Engine.tsx`: the 15 admin sections, with live re-ranking, overrides and an audit trail.
- `src/views/news.tsx` (`ExternalArticleView`): the public page for a curated external item. It shows a label, our own brief, a prominent "Read the full story at [publisher]" link, and the linked records. There is no article body.

## Running a cycle

In the Windows local app, use Run-Research-Cycle.bat or Admin › Local app and export (simulation mode, no cost). See docs/local-app/WINDOWS-LOCAL-APP.md.

```bash
npm install
# Replay of the real search results captured on 3 December 2026 (works offline):
npx tsx scripts/engine/run-cycle.ts --provider fixture:src/data/live/recordings/2026-12-03.json --slot morning --classifier rules
# Live search is a paid API and stays DISABLED until the owner approves activation.
# After approval only: set EDUBI_PAID_APIS=approved and the provider key in .env.local, then
#   npx tsx scripts/engine/run-cycle.ts --provider claude --slot morning --max-queries 12 --max-usd 2
# Without approval the runner refuses paid providers (exit code 3).
npm run build   # the portal reads the new cycle file
```

## Seeing it in the preview

1. Open **Admin**, then **Intelligence engine**, then **Discovery activity**. This shows the cycle, its 14 steps and its usage.
2. Open **Candidate content inbox** and click "OFG Education enters GCC schools market…". Look at the score breakdown and the editor's reasons, then choose **Prepare review bundle**.
3. Choose **Approve all remaining**, then **Publish approved changes**. One discovered article creates a curated news page and three organisation records, and adds a transaction, a relationship and a timeline event. Follow the links to see each one.
4. Open **Editorial scoring**, move a weight, then return to **Featured recommendations** to see the ranking change. Every change is listed in **Agent execution logs**.
