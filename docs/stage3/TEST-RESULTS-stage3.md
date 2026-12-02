# Stage 3 test results

Run on 2 December 2026 against commit `391428d` (the tests and flows were re-run after the last code change; this commit only adds documentation on top).

## Summary

| Suite | Result |
|---|---|
| TypeScript (`npx tsc --noEmit`) | No errors |
| Unit and route tests (`npm test`, Vitest 2) | **82 passed, 0 failed** (4 files) |
| Browser flow: enquiry → admin inbox (`scripts/e2e/flow.mjs`) | Passed |
| Browser flow: agent workflow end to end (`scripts/e2e/wf.mjs`) | Passed: the result appears on all 9 checked pages |
| Layout check: 28 routes × 3 widths (1440, 820, 390 px) | No horizontal overflow on any page |

What the automated tests cover (item G):
- **Routes** (`tests/routes.test.tsx`): the homepage plus 35 public and admin routes render the right page in a browser-like DOM (jsdom). This includes the new search, sector, topic, monitor and admin routes, an old slug, and the not-found page.
- **Linked entities** (`tests/data.test.ts`, `tests/linked-search-filters.test.ts`): every relationship endpoint, article mention and project operator resolves. Links always use the current slug. Field history answers "value on a date". IDs are unique and well-formed. Money values have exchange-rate dates.
- **Search**: results are grouped, requirements are included, all terms must match, and IDs can be searched.
- **Filters**: market and country sync, deal-size and capacity filters, newest-first ordering, topic slugs, and the market monitor window and filters.
- **Form validation**: enquiry and newsletter rules, honeypot, unique references, and DOM-level error display.
- **Approval workflow**: apply is blocked until every change has a decision; rejecting everything changes nothing; a rejected match skips the changes that depend on it; edits are applied; and the results show up in projects, the profile, field history, events, relationships, articles, the newsletter and the monitor.

One real bug was found and fixed by the tests: global search did not index permanent IDs.

## Browser flow output

Agent workflow (`wf.mjs`): "found" means the new Riyadh East school or the article appears on that page after "Apply".

```
Source: Sandline Schools investor news
/news → found: true
/projects?country=SA → found: true
/org/sandline-schools?tab=activity → found: true
/country/sa → found: true
/newsletter → found: true
/admin/newsletter → found: true
/admin/audit → found: true
/intelligence/monitor?days=7 → found: true
/ → found: true
```

Enquiry flow (`flow.mjs`): submit an enquiry on EBI-OPP-1001, then open the admin inbox:

```
Thank you. Your reference is EBI-ENQ-25872
EBI-ENQ-25872Listing enquiryTest PersonTest Org · Not givenEBI-OPP-1001Just nowUnassignedS. Admin (demo)R. Editor (demo)
6
```

## Vitest output (verbose)

```
RUN  v2.1.9 /home/user/edubi

 ✓ tests/data.test.ts > permanent internal IDs > ORG records have unique, well-formed IDs
 ✓ tests/data.test.ts > permanent internal IDs > INS records have unique, well-formed IDs
 ✓ tests/data.test.ts > permanent internal IDs > PRJ records have unique, well-formed IDs
 ✓ tests/data.test.ts > permanent internal IDs > DEA records have unique, well-formed IDs
 ✓ tests/data.test.ts > permanent internal IDs > LST records have unique, well-formed IDs
 ✓ tests/data.test.ts > permanent internal IDs > REQ records have unique, well-formed IDs
 ✓ tests/data.test.ts > permanent internal IDs > TND records have unique, well-formed IDs
 ✓ tests/data.test.ts > permanent internal IDs > ART records have unique, well-formed IDs
 ✓ tests/data.test.ts > permanent internal IDs > IDs are separate from slugs and old slugs still resolve
 ✓ tests/data.test.ts > permanent internal IDs > nextId never reuses an ID
 ✓ tests/data.test.ts > provenance and money > every money value carries an exchange-rate date
 ✓ tests/data.test.ts > provenance and money > field versions never overlap and at most one is current per field
 ✓ tests/data.test.ts > provenance and money > ended relationships end after they start
 ✓ tests/data.test.ts > linked references > every relationship endpoint resolves to a record
 ✓ tests/data.test.ts > linked references > every article mention resolves and has a label
 ✓ tests/data.test.ts > linked references > project operators and developers exist in the directory
 ✓ tests/data.test.ts > linked references > article lookup accepts ID or slug
 ✓ tests/data.test.ts > linked references > taxonomy includes SEN, education services and suppliers
 ✓ tests/validation-workflow.test.ts > enquiry validation > accepts a complete enquiry
 ✓ tests/validation-workflow.test.ts > enquiry validation > reports each missing or invalid field
 ✓ tests/validation-workflow.test.ts > enquiry validation > treats a filled honeypot as spam
 ✓ tests/validation-workflow.test.ts > enquiry validation > issues unique, increasing references
 ✓ tests/validation-workflow.test.ts > enquiry validation > newsletter needs a valid email and explicit consent
 ✓ tests/validation-workflow.test.ts > AI approval workflow > the agent proposes an article, project, operator match, profile updates, event and relationship
 ✓ tests/validation-workflow.test.ts > AI approval workflow > cannot apply until every change has a decision
 ✓ tests/validation-workflow.test.ts > AI approval workflow > rejecting the operator match skips the changes that depend on it
 ✓ tests/validation-workflow.test.ts > AI approval workflow > rejecting everything changes nothing
 ✓ tests/validation-workflow.test.ts > AI approval workflow > approved and edited changes update projects, the profile, the country, news, the monitor and the newsletter
 ✓ tests/linked-search-filters.test.ts > linked entities > entity links use the current slug even when given an ID or old slug
 ✓ tests/linked-search-filters.test.ts > linked entities > an organisation graph connects institutions, projects, deals and news
 ✓ tests/linked-search-filters.test.ts > linked entities > field history answers "what was the value on a date"
 ✓ tests/linked-search-filters.test.ts > global search > groups results by entity type
 ✓ tests/linked-search-filters.test.ts > global search > includes investor and operator requirements
 ✓ tests/linked-search-filters.test.ts > global search > matches every term (AND) and ignores very short queries
 ✓ tests/linked-search-filters.test.ts > global search > finds records by permanent ID and by SEN sector
 ✓ tests/linked-search-filters.test.ts > filters > market filter: GCC excludes Africa and vice versa
 ✓ tests/linked-search-filters.test.ts > filters > regional and local country filters stay in sync
 ✓ tests/linked-search-filters.test.ts > filters > opportunity deal-size band and capacity use structured fields
 ✓ tests/linked-search-filters.test.ts > filters > listings sort newest first whatever their origin (FR-MKT-17)
 ✓ tests/linked-search-filters.test.ts > filters > topic routes map to a topic
 ✓ tests/linked-search-filters.test.ts > filters > requirements filter by country and segment
 ✓ tests/linked-search-filters.test.ts > market monitor > counts are derived from the data and grow with the window
 ✓ tests/linked-search-filters.test.ts > market monitor > geography and sector filters apply
 ✓ tests/linked-search-filters.test.ts > market monitor > newsletter issue is assembled from shared records
 ✓ tests/routes.test.tsx > routes > homepage renders the main sections
 ✓ tests/routes.test.tsx > routes > /news renders
 ✓ tests/routes.test.tsx > routes > /news/topic/ppp-and-tenders renders
 ✓ tests/routes.test.tsx > routes > /news/nakhla-starts-construction-riyadh-north renders
 ✓ tests/routes.test.tsx > routes > /projects renders
 ✓ tests/routes.test.tsx > routes > /projects/nakhla-british-school-riyadh-north renders
 ✓ tests/routes.test.tsx > routes > /deals renders
 ✓ tests/routes.test.tsx > routes > /deals/saqr-ridge-nakhla-35pc renders
 ✓ tests/routes.test.tsx > routes > /opportunities renders
 ✓ tests/routes.test.tsx > routes > /opportunities/EBI-OPP-1001 renders
 ✓ tests/routes.test.tsx > routes > /opportunities/requirements renders
 ✓ tests/routes.test.tsx > routes > /opportunities/requirements/EBI-REQ-2001 renders
 ✓ tests/routes.test.tsx > routes > /opportunities/tenders renders
 ✓ tests/routes.test.tsx > routes > /opportunities/tenders/ksa-ppp-schools-phase-3 renders
 ✓ tests/routes.test.tsx > routes > /opportunities/submit renders
 ✓ tests/routes.test.tsx > routes > /intelligence renders
 ✓ tests/routes.test.tsx > routes > /intelligence/monitor renders
 ✓ tests/routes.test.tsx > routes > /country/sa renders
 ✓ tests/routes.test.tsx > routes > /directory renders
 ✓ tests/routes.test.tsx > routes > /org/nakhla-education renders
 ✓ tests/routes.test.tsx > routes > /org/nakhla-schools renders
 ✓ tests/routes.test.tsx > routes > /institution/nakhla-international-school-olaya renders
 ✓ tests/routes.test.tsx > routes > /interviews renders
 ✓ tests/routes.test.tsx > routes > /newsletter renders
 ✓ tests/routes.test.tsx > routes > /enquire renders
 ✓ tests/routes.test.tsx > routes > /search?q=riyadh renders
 ✓ tests/routes.test.tsx > routes > /sector renders
 ✓ tests/routes.test.tsx > routes > /sector/sen-specialist renders
 ✓ tests/routes.test.tsx > routes > /no-such-page renders
 ✓ tests/routes.test.tsx > routes > /admin renders
 ✓ tests/routes.test.tsx > routes > /admin/workflow renders
 ✓ tests/routes.test.tsx > routes > /admin/enquiries renders
 ✓ tests/routes.test.tsx > routes > /admin/newsletter renders
 ✓ tests/routes.test.tsx > routes > /admin/corrections renders
 ✓ tests/routes.test.tsx > routes > /admin/tenders renders
 ✓ tests/routes.test.tsx > routes > /admin/audit renders
 ✓ tests/routes.test.tsx > forms in the browser > an empty enquiry shows field errors and creates nothing
 ✓ tests/routes.test.tsx > forms in the browser > the newsletter form refuses a sign-up without consent

 Test Files  4 passed (4)
      Tests  82 passed (82)
   Start at  14:46:39
   Duration  3.65s (transform 817ms, setup 0ms, collect 1.38s, tests 2.05s, environment 323ms, prepare 219ms)
```
