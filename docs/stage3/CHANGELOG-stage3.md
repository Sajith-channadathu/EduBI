# EduBI prototype: Stage 3 change log

Scope: the Stage 2 review items A to G. The existing design, source code and PRD v1.1 were kept. Requirement IDs refer to PRD v1.1. Everything still runs on fictional, labelled demonstration data, with no database, external APIs, payments, authentication or public deployment.

Commits: `342dd3c` (A, B, C, E, F) and `2d33b7d` (D, G), plus a final commit for fixes, docs and the review pack.

## A. Homepage hierarchy and mobile

| Change | PRD |
|---|---|
| New order: lead story and 5 latest news; 30-day market activity snapshot; 4 opportunities; project tracker (5) next to transactions (5); requirements (3) next to tenders closing soon (3); intelligence (3) with the pipeline chart; sector strip; 4 organisations; 3 interviews; the call-to-action band. | PG-HOME, FR-NEWS-01, FR-INT-15 |
| Every block shows 3 to 5 records and has a "View all" link. Phones show 3 per block (`.cap-mobile`). The duplicate sub-feature cards were removed. | NFR-PERF-01 |
| Projects and transactions use compact list cards instead of a wide table. | |
| Page height: desktop 4,308 → 3,889 px (−10%). Mobile 12,124 → 8,456 px (−30%). The new monitor snapshot and sector strip take up some of the saving. | |
| Collapsible filter bar on phones, with a count of active filters. | |
| Checked at 1440, 820 and 390 px: no horizontal scrolling on any of the 28 routes. The phone layout of the admin nav was fixed. | |

## B. Search, filters, sectors, topic routes

| Change | PRD |
|---|---|
| Global search results page `#/search?q=`, grouped by type: organisations, institutions, projects, transactions, opportunities, **investor and operator requirements**, tenders, news, and countries. It has group chips, and the search matches every term. Enter in the header search opens it, and the dropdown has a "See all N results" link. Permanent IDs (e.g. `PRJ-000015`) can be searched. | FR-DIR-03, PG-SEARCH |
| The global market filter and each page's country filter are synced. Choosing UAE or Saudi Arabia locks the country filter. Choosing GCC or Africa drops a country outside that market. The rule is a pure function (`syncCountry`) and is tested. | GEO-01 to GEO-03 |
| Shared `FilterBar`: active-filter chips with ×, "Clear all filters", a result count, and a mobile toggle. Used on news, projects, deals, opportunities, requirements, tenders, directory and the market monitor. | |
| Education sector navigation: `#/sector` and `#/sector/<slug>` hubs with news, projects, deals, opportunities and organisations per sector. Sectors include **SEN and specialist education** and **Education services and suppliers**. The org taxonomy adds **Supplier** and **Education services**. Four new fictional organisations, one SEN project, one SEN funding round and one SEN opportunity were added. | ENT-TAXONOMY, ADM-08 |
| Topic news routes: `#/news/topic/<slug>` now applies the topic automatically and shows it in the breadcrumb and active filters. Article topic links use this route. | PG-NEWS |
| Opportunities gain deal-size band and minimum-capacity filters, which use the new structured fields. | FR-MKT-12 |

## C. Data model and data access

| Change | PRD |
|---|---|
| Permanent internal IDs (`ORG-000001`, `PRJ-000016`, …) on every entity, separate from slugs. They are shown on detail pages. Slug history: `#/org/nakhla-schools` still resolves after the rename. `nextId()` never reuses an ID. | FR-DATA-10 |
| Versioned field history (`src/data/fieldHistory.ts`): each value has validFrom/validTo, source, confidence, verifiedAt, verifiedBy and acceptedBy. Writes close the current version and never overwrite. The org profile has a "Field history and sources" tab with a "value on a past date" picker. | FR-DATA-01 to FR-DATA-04, ENT-FIELD-HISTORY, AC-DATA-01.1 |
| Key facts show their provenance line: source, effective date, verification date and verifier, plus a confidence grade. | FR-DATA-02, FR-DATA-03 |
| Relationships have end dates. Ended links are shown as "Ended" with their period and can be toggled on the profile. | FR-DATA-05, FR-INT-16 |
| Every money value stores the exchange-rate date (`fxDate`). It is shown on deals and project investment. | GEO-06 |
| Opportunities have structured numeric and categorical fields (`metrics`): deal size min and max, revenue, EBITDA margin, stake, capacity, enrolment, plot and built-up area, target year, tenure and model. They are shown in a table on each opportunity page. Requirements gain ticket min and max. | ENT-LISTING, FR-MKT-12 |
| Configurable taxonomy (`src/data/taxonomy.ts`): sectors, org types, statuses, deal types, relationship types, change-event types, listing categories and deal-size bands. Pages and filters read from it. | ENT-TAXONOMY, ADM-08 |
| Organisation business activity timeline: change events, transactions, project milestones, relationship starts and ends, and coverage, with toggles by kind. | FR-DATA-06, FR-INT-16 |
| Data access layer `src/lib/repo.ts`: every view reads through it. It has finders that take an ID, a slug or an old slug, `commit()` with change notification, field-history helpers and `nextId()`. The next phase swaps its internals for database calls. | NFR-DATA-01 |

## D. Admin dashboard and the end-to-end workflow

New admin sections: **Agent discovery workflow**, **Newsletter management**, **Corrections queue**, **Tender management**, **Audit and change history**, plus separate **Project tracker** and **Transaction management** pages. Existing sections were renamed to match the brief: AI content approval queue, News management, Organisations and institutions, Opportunity management, Source registry, AI agent monitoring. That is 18 sections in total. ADM-01, 03, 04, 05, 06, 07, 09, 12, 14, 16, 17, 18 and 19 are shown.

Workflow (`src/lib/workflow.ts` + `src/views/admin/Workflow.tsx`; FR-SRC-11, FR-SRC-07, ADM-05, ADM-14):

1. "Run news agent (simulation)" discovers a fictional announcement: Sandline Schools plans its first Saudi school, with 1,800 seats in east Riyadh.
2. The agent drafts a news article.
3. It proposes a new project record.
4. It matches the existing operator (ORG-000002).
5. It proposes profile updates (campuses and markets), a market-entry timeline event, and an operator→project relationship.
6. The admin sees the source excerpt and each extracted field: current value, proposed value and the source span it came from.
7. Each change is approved, edited (inline) or rejected. Dependencies are enforced: rejecting the operator match skips the profile update, the event and the relationship, with a stated reason. "Apply" stays disabled until every change has a decision.
8. "Apply approved changes" writes to the shared repository. The news page, homepage, project tracker, project page, operator profile (timeline and field history), Saudi Arabia country page, market monitor and audit log all update immediately. The result panel links to each of them.
9. The article is marked newsletter-ready and leads the next issue, in the admin newsletter preview and on the public newsletter page.

Other admin changes:
- Project status changes and tender status changes made in the admin now write to the shared data, so the public pages update.
- The admin state provider now sits above the router, so decisions survive a visit to the portal.
- Organisations and institutions show their IDs, a field-history panel and version counts.
- The audit page combines admin actions from this session, every field version, every business event and every project status change. It can be filtered and searched.

## E. Consent and enquiries

| Change | PRD |
|---|---|
| Newsletter sign-up (homepage and newsletter page) now validates the email and requires explicit consent. Before, the form could be submitted without consent being recorded. It creates a subscriber record with markets, organisation type, source, consent time and status "Pending confirmation" (double opt-in), shown in Admin → Newsletter. | FR-NL-01, FR-NL-04, NFR-PRIV-01 |
| Enquiry forms store a structured consent record: data processing (required), third-party referral and newsletter, plus a timestamp and wording version (`consent-v1`). Advisory requests require referral consent. | FR-ENQ-10, FR-REV-08 |
| Form-specific fields (investor type, ticket size, …) are stored as structured `fields`, not folded into the message. | FR-ENQ-10 |
| Unique, sequential enquiry references (`EBI-ENQ-25872`, …). Pure function, tested. | FR-ENQ-11, AC-ENQ-11.1 |
| The inbox shows the consent record and structured fields. Forwarding to a lister or to Olmec advisory is disabled without referral consent. Status and owner can be changed and are logged. A submitted enquiry appears at the top of the inbox (verified in the browser). | ADM-18, AC-ADM-18.1 |
| Field-level validation messages, with no browser-native popups, and a honeypot spam check. | FR-ENQ-10 |

## F. Education Market Monitor

`#/intelligence/monitor` (also linked from the Intelligence menu and the homepage snapshot). It shows projects (new and status changes), transactions, opportunities, tenders and requirements over 7, 30 and 90 days, with market, country and sector filters and KPI tiles that filter by kind. A stacked column chart shows daily buckets for 7 days and weekly buckets otherwise. There is a by-country table and an activity feed. Everything is derived from the shared data (`src/lib/monitor.ts`), so workflow changes show up at once. FR-INT-11, FR-INT-15.

## G. Automated tests

`npm test` (Vitest, 82 tests, all passing). See `TEST-RESULTS-stage3.md`. It covers:
- routes: the homepage plus 35 sitemap and admin routes, rendered in jsdom
- linked entities
- search
- filters
- the market monitor
- form validation, in pure functions and in the browser DOM
- the approval workflow: undecided, all rejected, dependency skip, edit and apply

Browser flows in `scripts/e2e/` (puppeteer) check the enquiry→inbox path and the full workflow against the built preview.
