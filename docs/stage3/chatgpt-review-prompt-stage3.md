# Stage 3 review prompt for ChatGPT (copy everything below the line)

How to use: start a new ChatGPT conversation. Attach `edubi-prototype-source-stage3.zip`, `CHANGELOG-stage3.md`, `UNRESOLVED-ISSUES-stage3.md`, `TEST-RESULTS-stage3.md`, `prd/EduBI-Portal-PRD-v1.1.md` and `prd/sitemap-v1.1.md`. Add the screenshots you want reviewed: the `screenshots/` folder has desktop (1440 px), tablet (820 px) and mobile (390 px) captures of 28 routes, and `screenshots/workflow/` shows the agent workflow step by step. Then paste the prompt below.

---

You are reviewing **Stage 3** of the interactive prototype of **EduBI**, an education business intelligence portal for the GCC and Africa. It combines business news, a structured database (organisations, institutions, projects, transactions, tenders) and an investment opportunity marketplace. In your previous review (Stage 2) you made recommendations. They were approved as items A to G:

- **A.** Homepage hierarchy, a shorter page, 3–5 records per block, mobile layout.
- **B.** A grouped search results page, synced country filters, clear-all, sector navigation (including SEN and education services), and topic news routes.
- **C.** Permanent IDs separate from slugs, versioned field history and provenance, relationship end dates, exchange-rate dates, structured opportunity fields, configurable taxonomy, a business activity timeline, and a data access layer.
- **D.** A complete admin, and an end-to-end agent workflow from an announcement to the portal and the newsletter.
- **E.** Consent records, structured enquiry fields, unique enquiry IDs, and the inbox workflow.
- **F.** The Education Market Monitor.
- **G.** Automated tests.

**Attached**
- `CHANGELOG-stage3.md`: what changed for each item, with PRD IDs.
- `UNRESOLVED-ISSUES-stage3.md`: known gaps, including the ones we chose not to fix yet.
- `TEST-RESULTS-stage3.md`: 82 Vitest tests and two browser flows.
- `edubi-prototype-source-stage3.zip`: Next.js 15, React 19 and TypeScript; static export with mock data only.
- The PRD v1.1 and sitemap, and screenshots.

**Scope reminders:** there is no database, authentication, payments, live scraping, external APIs or public deployment, on purpose. All data is fictional. Do not report these as gaps, and do not suggest pricing, monetisation or financial modelling work. **The next phase is the real database and the first AI sourcing agent**, so weight your advice toward making that transition safe.

**Key code to look at:** `src/lib/repo.ts` (data access layer), `src/lib/workflow.ts` (agent bundle, decisions and apply), `src/lib/filters.ts`, `src/lib/monitor.ts`, `src/lib/validation.ts`, `src/data/types.ts`, `src/data/fieldHistory.ts`, `src/data/taxonomy.ts`, `src/views/admin/Admin.tsx`, `src/views/admin/Workflow.tsx`, `src/views/discover.tsx`, and `tests/`.

**What I want from you**, in this order:

1. **Verification of A–G.** For each item, say whether it is done, partly done or not done, with evidence from the code or the screenshots. Where it is only partly done, say exactly what is missing.
2. **The workflow (D) as a contract for the real agent.** Is the `Bundle` / `ProposedItem` / decision / dependency model in `src/lib/workflow.ts` a sound interface between an AI sourcing agent and human review? What would you change before building the real agent? Consider entity-matching confidence, de-duplication, partial approval, and audit.
3. **Database readiness.** Based on `src/data/types.ts`, `src/lib/repo.ts` and the field-history design, propose the Postgres schema for the first release: tables, keys, the versioning approach for tracked fields, slug history, relationships with dates, and provenance. Flag anything in the current model that would be painful to migrate (see unresolved issue 1).
4. **UX and information architecture.** Review the new homepage order, the search page, the sector hubs, the market monitor and the admin navigation at desktop, tablet and mobile widths.
5. **Test coverage.** What important behaviours are still untested? Suggest the next 10 tests.
6. **Responses to the unresolved issues list.** Agree or disagree with each priority, and add anything we missed.

**Format**
- Number every item (1.1, 1.2, …).
- For each item, give: what you observed, why it matters (cite a PRD ID where relevant), a concrete recommendation, and a priority: **P1** (before the database and agent phase), **P2** (during that phase) or **P3** (later).
- Point to the file, route or screenshot where you can.
- End with a table of the top 10 actions for the next phase, in priority order.

Be specific and critical. Do not summarise the PRD or the change log back to me.
