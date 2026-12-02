# EduBI Stage 3 review pack

This pack contains the Stage 3 prototype. It responds to the Stage 2 review items A to G. Everything in it is fictional demonstration data.

| File | What it is |
|---|---|
| `chatgpt-review-prompt-stage3.md` | A prompt ready to paste into ChatGPT, with a list of what to attach |
| `CHANGELOG-stage3.md` | Changes for each item (A–G), with PRD v1.1 IDs |
| `UNRESOLVED-ISSUES-stage3.md` | Known gaps and limits, with priorities |
| `TEST-RESULTS-stage3.md` | 82 automated tests plus two browser flows, all passing |
| `edubi-prototype-source-stage3.zip` | Full source with git history (no `node_modules`). Run `npm install`, then `npm run dev`, `npm test` or `npm run build` |
| `screenshots/desktop`, `screenshots/tablet`, `screenshots/mobile` | 28 routes at 1440, 820 and 390 px |
| `screenshots/workflow` | The agent workflow: the bundle awaiting review, the applied result, then each public page after applying |
| `prd/` | PRD v1.1, sitemap and MVP feature list |

Live preview: the same private EduBI prototype artifact as before. Open `#/admin/workflow` and click "Run news agent (simulation)" to try the end-to-end demo. Changes reset when the page reloads.
