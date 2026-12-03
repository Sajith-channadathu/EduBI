# Stage 4: unresolved issues and decisions needed

1. **No live run yet: paid APIs are disabled until the owner approves them** (instruction of 3 December 2026). Live Claude web search and Claude summaries are switched off; the runner refuses paid providers unless `EDUBI_PAID_APIS=approved`. The pilot therefore replays real search results captured on 3 December 2026, and its summaries come from the rules engine. The code path for live runs is complete (`--provider claude`) but has not been exercised against the live API.
2. **Brave and Tavily are blocked here.** This workspace's network policy refuses both APIs with a 403 from the proxy. Both providers are implemented and their response parsing is tested, but neither has made a real call.
3. **Rules-engine quality.** Without a key, classification and entity extraction run on rules. They work on the recorded results, with known weak spots:
   - Title-case headlines can produce odd entity names.
   - "Middlesex University-owner" becomes "Middlesex University".
   - Some items are filed under "news" when a more specific class fits.
   The Claude path is designed to replace this.
4. **Pilot snippets are paraphrased.** The search tool used for the recording returns only titles and URLs. Where a page allowed it, a short description and date were taken from its metadata and paraphrased. Two sites (Zawya and AGBI) refused fetching, so those items have a title only. A live provider returns real snippets.
5. **Settings live in the browser.** In the preview, weights, overrides and approvals stay in the browser tab and are lost on reload, as in Stage 3. In production they go to `editorial_scoring_models`, `editorial_decisions`, `featured_placements` and `audit_log`. Query and provider changes made in the admin also don't affect the recorded cycle; they would apply to the next scheduled run.
6. **The homepage is not yet driven by placements.** The editor-in-chief's recommendations and approvals are shown in the admin, and approved items appear in News and on the linked records. The homepage hero still uses the Stage 3 demo layout. Wiring approved placements into the homepage is a small follow-up, held back so the existing design stays as it is.
7. **Scheduling is not set up.** The runner accepts `--slot` and honours the pause switch. The cron or queue configuration for 07:00, 12:30 and 18:30 UAE time belongs to deployment and has not been set up.
8. **No pgvector here.** The local Postgres has no pgvector extension, so semantic duplicate detection uses token overlap. The schema keeps the embedding columns optional.
9. **Decisions for sajith:**
   - Which provider should be primary in production, once Brave or Tavily are allowed?
   - What should the default permission be for newly discovered publishers? It is currently `link_and_summary`.
   - Should controlled auto-publishing ever be enabled? It is off, and the brief says to require approval initially.
