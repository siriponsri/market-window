# UI rules audit

Status: **PARTIAL / acceptance not met**. Baseline: product/ui-design-rules, 12c42c9. Build passed. Source was not edited.

## Coverage and limits

The router defines start, historical replay and replay case, portfolio, global scout, FTO and patent, plus drug overview, market, scout, competitor, scientific, regulatory, patent, FTO, studio, research and locator. The rail lists these drug modules. Unknown routes and IDs also have fallback states.

Headless Chrome captured 102 full-page PNGs for 17 default routes, each in EN and TH at 1920x1080, 1366x768 and 390x844, under `local-data/ui-audit/`. Files are named `<route>-<language>-<width>.png`; `results.json` records navigation results. The app's fictional sample was used. The research screenshot at least in EN 1920 shows the pack verification loading state, not the loaded research view. The three replay case routes, expanded sections, drawers, input-driven states, alternate themes, and full visual review of all screenshots remain **NOT RUN**. Thus screenshots alone do not establish rule compliance or complete route coverage. Browser startup using Playwright's bundled Chromium failed because its executable was absent; installed Chrome was used instead.

## Findings

These are grouped issues, not a claim of exhaustive counts. Screenshot paths below are relative to `local-data/ui-audit/`; source lines are relative to the repository.

| ID | Rule | Route / component | Language / viewport | Finding | Evidence | Suggested fix | Severity |
|---|---|---|---|---|---|---|---|
| U01 | 9, pill and chip badges | Shared chips on dossier and portfolio | EN and TH, all widths | Status uses pill-shaped chips. | app/src/app.css:117; drug-overview-th-390.png | Replace pills with plain labelled status text or restrained square treatment; retain accessible status. | High |
| U02 | 1.3 and 4, one-side stripe | Forecast formula | EN and TH, conditional forecast view | Formula has a coloured left accent border. | app/src/app.css:417; app/src/components/forecast/ForecastPanel.svelte | Use whitespace or a neutral full-width rule, preserving formula meaning. | High |
| U03 | 1.1 and 6, broken words | Shared table cells, headings and claim text | EN and TH, narrow widths | `overflow-wrap: anywhere` allows mid-word breaks, including Thai, across important text. Actual affected strings need individual confirmation. | app/src/app.css:105, 203, 390 | Use semantic Thai breaks and responsive layouts; test long labels and claims without forced mid-word splitting. | High |
| U04 | 6, type scale | Shared table body and secondary copy | EN, all widths | Table body is 15 px and secondary copy is 13 px with the 16 px root, below the requested comparable web body scale. | app/src/app.css:30, 137, 203 | Raise reading text to 16 px; assess captions separately and reflow layouts. | Medium |

Source matches for en dashes in forecast numeric ranges (app/src/lib/i18n.ts:702 and app/src/components/forecast/PackForecast.svelte:148) were noted but not counted: these denote numerical ranges rather than separators between words or phrases. Inset outlines and an elevated drawer shadow were also not classified automatically as decorative shadows.

## Baseline review

**PARTIAL.** The requested baseline matrix and repeat/noise measurement have not been produced. Playwright 1.65.1's Chromium headless shell 159.0.8154.6 was installed; the production build passed (with a Vite chunk-size warning). A focused path check produced two full-page EN/light 390 x 844 images under `local-data/ui-audit/path-check-12c42c9/`, not the requested baseline set. Both were inspected; no full matrix or Thai, dark, desktop, interactions or repeat review is claimed. The first attempt timed out because the synthetic forecast toggle had not been selected; the second selected it. U03 remains **unconfirmed** on rendered strings: the two inspected images do not settle all affected strings, especially Thai. No new finding is counted from this limited review.

The focused path displayed forecast intervals and two synthetic source receipts, then navigated to the same-edition synthetic claim, three candidate passages with document identifiers and locators, and one unresolved limitation. This establishes a synthetic evaluator demonstration, not an end-to-end real-source workflow: the candidate document identifiers and locators in `app/src/components/locator/Locator.svelte:146` are text, not links to source documents, and the cited synthetic documents are invented. The separate real sample has dataset attribution; its route from a real forecast and ability to open the cited document were not verified. A functional card is needed for a real forecast-to-claim-to-openable-source path before claiming the milestone for real evidence. No clearance or time saving is implied.

## Fix batches

All batches are sequential and begin only after the missing baseline is complete; recapture both languages, both themes and all three requested sizes for each named state.

1. **Pilot U01/U02:** `app/src/app.css` only. Recapture portfolio, dossier overview and the conditional synthetic forecast formula and status labels.
2. **Shared stylesheet checkpoint:** `app/src/app.css` only. Address U04 and any confirmed U03, including type scale, Thai leading, table primitives, focus and light/dark tokens. Recapture all routes, long labels, tables, focus and drawers; freeze shared selectors afterwards.
3. **i18n copy card:** `app/src/lib/i18n.ts` only, with approved EN/TH key pairs. Address confirmed wrapping and separator findings after sizing. Recapture every affected string and state.
4. **Shell and overview:** `app/src/App.svelte`, `app/src/components/{Topbar,Rail,Start,Dossier,Drawer,Replay,ReplayCase,Facts,LaunchWindow,NotBuilt,ExtLink}.svelte` as needed. Address findings confirmed on these paths. Recapture start, overview, drawers, replay cases and reveals, fallbacks and focus return.
5. **Forecast and locator:** `app/src/components/forecast/*.svelte`, `app/src/components/locator/*.svelte`. Address findings confirmed there; preserve edition binding and attribution. Recapture real and synthetic forecasts, stale/withheld, real and synthetic locator, claim selection and unresolved filter.
6. **Research and G3:** separate cards per `app/src/components/research/*.svelte` and `app/src/components/g3/{a,b,c}/*.svelte`; each owns its lane drawer. Address findings confirmed in each lane. Recapture loaded research and fallbacks, expanded tables, G3 routes, input changes and respective drawers. Route shared CSS and copy changes back to their owners.

## Existing checks and gaps

`app/e2e/overflow.spec.ts` checks overflow on a limited set of views at 1440, 1280 and 390 widths; it is not a complete owner-rules or requested-viewport audit. `e2e/a11y.spec.ts`, `e2e/journey.spec.ts`, `e2e/replay.spec.ts`, and the forecast, locator, research and G3 specs exercise other application paths. They were not run for this audit. A follow-up test card should cover the complete route/state matrix, Thai semantic line breaks and orphan detection, visible forbidden separators, computed pill/stripe styling, table alignment and rules, focus visibility and screenshot review at the three requested sizes. Distinguish numeric range punctuation and useful overlay elevation from violations.
