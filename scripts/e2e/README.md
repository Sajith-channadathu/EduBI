# Browser checks (puppeteer)

These scripts drive the built preview in headless Chrome. They need `puppeteer-core`, a local Chrome at `/usr/bin/google-chrome`, and the preview served at `http://localhost:8765/site/index.html` (for example `python3 -m http.server 8765` in a folder that holds `site/` = a copy of `preview/`).

- `shot.mjs <baseUrl> <outDir> <width> <route…>`: full-page screenshots, and a check that no page scrolls sideways.
- `flow.mjs`: submits an enquiry on an opportunity page and checks it appears at the top of the admin inbox with a new reference.
- `wf.mjs [width]`: runs the agent discovery workflow end to end (run the agent, edit the capacity, approve, apply) and checks that the news page, project tracker, operator profile, country page, newsletter, admin newsletter, audit log, market monitor and homepage all show the result. Screenshots go to `/tmp/shots3/workflow/`.

The unit and route tests (`npm test`) do not need a browser.
