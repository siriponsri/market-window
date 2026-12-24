# Speed and accessibility budgets: measurement protocol

Written on 24 December 2026, before any number was measured. The budgets come from [PRD v2, section 9](../prd/PRD-v2.md). The tool is `tools/budgets/measure.mjs`.

## Speed

| Endpoint | Budget | Definition |
|---|---|---|
| First dossier | p75 at most 3,000 ms | From the start of navigation to `/app/#/drug/<semaglutide>` until the forecast sentence (`decision-finding`) is visible |
| Reader transfer | every trial at most 1 MiB | Encoded bytes received from the start of that navigation until the network has been idle for 500 ms. Files that the user downloads are excluded. |
| Search feedback | p95 at most 200 ms | From one key press in the drug search on the start page until the matching result is in the page |

- Target: the public site, because compression and headers belong to the result. A local build is only a check of the tool.
- Browser: Chromium headless shell of the repository's Playwright version. A new browser context for every trial, so the cache is cold.
- Network: 10 Mbps down, 10 Mbps up and 100 ms added round trip, set through the browser's network emulation.
- Device: 390 x 844 pixels and a CPU slowdown of 4 on this PC. This stands in for a midrange phone. No real phone is available, and the report says so.
- Trials: 20 for each language, Thai and English in turn. All trials are reported. A trial that times out after 30 s counts as a failure and stays in the percentiles as 30,000 ms.
- Percentiles use the nearest-rank method, for each language and for both together. A budget passes only if it passes in each language.

## Accessibility

- axe-core with the WCAG 2.0, 2.1 and 2.2 A and AA rules on the start page, dossier, every evidence page of semaglutide, Monitor, Portfolio, the landing page and the manual. Thai and English, light and dark, at 390 and 1440 px. Budget: no violation.
- Reflow: at 320 px no page scrolls sideways.
- axe-core finds only part of the possible problems. A screen-reader test by a person is outside this measurement.
