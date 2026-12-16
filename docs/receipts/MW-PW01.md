# MW-PW01 verification of footer focus, Scout wrapping, and WF005 print

## Decision

The checkout was `product/ui-design-rules` at `212fa6d`. The three GLM candidates were already present in the working tree. The only source edit extends the existing Scout `protectWords` expression with `ความเหมาะสม` and `เผยแพร่`. The unmodified candidate split the first compound at 390 px on both Scout routes in light and dark. Protecting it moved the line break into the second compound in the lead paragraph. The same scoped helper now protects both terms.

The browser checks use production builds, bundled fonts, the staged fictional dossier, and Chromium on Windows. The original full suite used the repository Playwright configuration and its one loopback preview server. The final full suite uses the same tests, Chromium project, worker count, and timeouts against one preview of the isolated final build. Both suite runs include the untracked capture spec under its existing opt-in skip. The scoped probes capture local geometry and PNGs under `local-data/ui-audit/mw-pw01/`. They block external browser requests.

## Gate results

| Gate and command | Status | Raw exit | Pass | Fail | Skip |
|---|---|---:|---:|---:|---:|
| Svelte, `npm run check` in `app` | PASS | 0 | 1 | 0 | 0 |
| Vitest, `npm test` in `app` | PASS | 0 | 284 | 0 | 19 |
| Original candidates, `npm run e2e` in `app` | FAIL | 1 | 192 | 2 | 7 |
| Corrected candidates, `npm run e2e -- --config ../local-data/ui-audit/mw-pw01/playwright-final.config.ts --reporter list,json` in `app` | FAIL | 1 | 193 | 1 | 7 |
| First Tab arrival, final browser probe | PASS | 0 | 18 | 0 | 0 |
| Scout wraps, final browser probe | PASS | 0 | 24 | 0 | 0 |
| Business Studio, final browser probe | PASS | 0 | 6 | 0 | 0 |
| WF005 print diagnostic, `node local-data/ui-audit/mw-pw01/print.cjs` | Ran and reproduced the rendering defect | 0 | | | |

Svelte counts one command and reported zero errors and warnings. The three scoped browser gates share the exit code of `node local-data/ui-audit/mw-pw01/probe.cjs http://127.0.0.1:4180 final2`, run from the repository root. Its report is [probe-final2.json](../../local-data/ui-audit/mw-pw01/probe-final2.json). The diagnostic command reports observations without pass/fail assertions.

- **Focus.** The final disclosure was reached by actual Tab presses on Overview, global Scout, and dossier Scout at 390 × 844, 1366 × 768, and 1920 × 1080 in English and Thai, light theme. Every control and its focus outline cleared the footer on first arrival without an additional scroll command. The smallest control gap was 7.97 CSS px and the smallest outline gap was 3.97 CSS px.
- **Scout.** Both routes were tested at the same three sizes in both languages and themes. Thai grapheme rectangles were checked against explicit compound names and segmented words, including the expanded basis. Generated mobile cell labels were measured using a computed-style replica. English runs checked language, theme, expected sections, and document width. The original probe exited 1 with focus 18/0/0, Scout 20/4/0, and Studio 6/0/0. The first one-term retry still split the second term in four cases and was interrupted after 22 of 24 Scout cases.
- **Studio.** The 390 px comparison wrapper reached its horizontal limit with Chromium touch input and with Tab plus ArrowRight in both languages. The desktop wrappers fit at both widths. At all sizes the final rightmost comparison value was geometrically visible above the footer and passed hit-testing after scrolling to the page end.
- **Coverage.** Browser-rendered checks used fixture data and Chromium 159.0.8154.6. A visual spot-check reviewed Thai dark dossier Scout at 390 × 844, 1366 × 768, and 1920 × 1080 on the final build. Physical touch hardware, other browser engines, and the Tauri WebView were outside this run. No paid API calls or dependency installs were performed.

The original suite failures were WF005 print and the G3B Thai 390 px open source drawer bounds check. The drawer test reported the open drawer and its descendants outside the viewport at the measurement instant. It passed in the corrected-build suite. WF005 reproduced the same assertion failure and is the only failing gate on the corrected build. Local HEAD remains at `212fa6d`. No commit or push was made. The three source paths and this receipt are in the working tree.

The corrected full-suite [log](../../local-data/ui-audit/mw-pw01/playwright-final.log) and [Playwright JSON](../../local-data/ui-audit/mw-pw01/playwright-final.json) are retained locally.

## WF005 print fix specification for the front-end lane

### Root cause

[Research.svelte:37](../../app/src/components/research/Research.svelte#L37) deliberately caps large groups at 20 fields on screen and computes a shared window for the evidence cards and audit rows. The loaded model already contains all fields. The print edge exposes a full synchronous render of both views. The media-query change at [Research.svelte:77](../../app/src/components/research/Research.svelte#L77) is asynchronous and the listener at line 80 only handles transitions. When print media is already selected on mount, the print flag stays false because the listener never reads the initial `matches` value. The separate `beforeprint` path already calls `flushSync` at line 75.

The full Playwright run reproduced the 5,000 ms failure [at the card assertion](../../app/e2e/research/evidence.spec.ts#L292) after selecting print media. The expected count was 1,414 and the last received count was 224. A separate loopback Chromium probe observed the following:

- Screen started with 224 cards and 224 audit rows. Immediately after the browser matched print media, the print stylesheet hid the pagination controls while the DOM still had 224 of each. The media change event arrived at 2,539 ms on the page clock. The next successful probe saw 1,414 cards and 1,414 rows at 8,189 ms on the same clock, about 5.65 s later. This is an observed completion bound under concurrent test load.
- Selecting print media before navigating produced 224 cards and 224 rows after seven seconds, with `matchMedia("print").matches === true` and no change event.
- Dispatching `beforeprint` from screen mode produced all 1,414 rows before the event handler returned. The measured synchronous dispatch took about 3.18 s. `afterprint` restored 224 cards and 224 rows. The browser recorded 22 fetches throughout all transitions. Those observations locate the delay in front-end state and render work. Print CSS changes visibility, and no new data is loaded.

The expansion instantiates 1,190 additional evidence cards at [Research.svelte:248](../../app/src/components/research/Research.svelte#L248) and 1,190 additional audit rows at [AuditTable.svelte:31](../../app/src/components/research/AuditTable.svelte#L31). Both use the same trace-number callback. That callback currently performs a linear lookup for each card and row via [Research.svelte:153](../../app/src/components/research/Research.svelte#L153) and [model.ts:130](../../app/src/components/research/model.ts#L130). This is avoidable repeated work. Its share of total render time was not profiled.

### Smallest change and files

- Edit `app/src/components/research/Research.svelte`. Initialize printing from `matchMedia("print").matches` on mount. Send media changes, `beforeprint`, and `afterprint` through one idempotent setter that flushes the state before print capture and keeps pre-print group limits available for restoration.
- In the same component, derive a citation index once per loaded pane and use it for the per-card and per-row number lookups. Preserve the published trace order, first-match behavior, and the current null result for missing traces. Measure after this change before extending the rendering work. Keep both print views complete and preserve the normal screen window and controls.

### Acceptance

Run [the existing WF005 print E2E](../../app/e2e/research/evidence.spec.ts#L278) with the unchanged 5 s assertion timeout. On entry to print, assert 1,414 cards and 1,414 audit rows, the 95/107/1,048 large-group counts, and a visible final card and row. Verify that `beforeprint` produces the full count before the dispatch returns and that `afterprint` restores the previous screen limits and notices. Also cover a fresh navigation with print media already active and verify the full counts without dispatching a synthetic print event. Repeat the print cycle several times on the same preview and report counts and timing. Keep the test addition in the test lane.

The print defect belongs to the Svelte front end. This card did not edit that path or change any assertion timeout.
