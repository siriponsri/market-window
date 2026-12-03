# MW-RP-PERF-TEST receipt

3 December 2026 (Bangkok). Baseline `51a3155`, the change recorded in [MW-RP-PERF](MW-RP-PERF.md). The card adds three Playwright regressions to `app/e2e/research/evidence.spec.ts`.

## Coverage

| Case | Assertions |
|---|---|
| Synthetic groups in English and Thai | A 60-field group renders in full. The 61- and 125-field groups start at 20 each. The cards and audit rows match the exact field IDs and order at each step. |
| Keyboard controls | Enter on Show 100 more expands the 125-field group from 20 to 120, and focus stays on the same button, relabelled Show 5 more. Tab reaches Show all, and Space expands the group to 125 and focuses Show only the first 20. Enter on Show 41 more completes the 61-field group and moves focus to its collapse button. Enter on the 125-field group's collapse button restores its first 20 fields and focuses Show all. |
| Status and audit note | The 125-field group begins with one visible and three hidden withheld values. The status reports three, then one, then omits the withheld clause when all fields are shown, and reports three again after collapse. In both languages the audit note follows the displayed count, gives expansion and print instructions, disappears at 246 of 246, and returns after collapse. |
| Sealed edition WF005 | The initial 224 cards and 224 audit rows include 20 fields from each of the three large groups, whose totals are 95, 107 and 1,048. The initial status reports 260 hidden withheld values in the diagnostic group. Print media emulation opens every group and yields 1,414 cards and audit rows. The group controls are hidden and the audit note is absent in print. `beforeprint` exposes all 1,414 rows synchronously. `afterprint` restores the 224-field window in both cases. |

The focus assertions follow the implemented behavior. While Show more still exists, it retains focus. When that button disappears, focus moves to the group's remaining button. This refines the focus description in the previous receipt. The emulation test dispatches `afterprint` explicitly when returning to screen because Chromium can omit the corresponding media-query change event. The WF005 axe cases run in their default windowed state.

## Verification

The commands ran from `app/` on 3 December 2026. Playwright used the research config's single managed Vite preview server on port 4297 and two Chromium workers. The config also runs the existing browser suites outside `e2e/research/`.

| Command or subset | Pass | Fail | Skip | Result |
|---|---:|---:|---:|---|
| `npm run check` | 1 | 0 | 0 | PASS, 0 errors and 0 warnings |
| `npm test -- --reporter=default --reporter=json --outputFile=test-results/MW-RP-PERF-TEST/vitest.json` | 200 | 0 | 19 | PASS, 219 Vitest cases across 17 files |
| `npm run e2e -- --config e2e/research/playwright.config.ts --workers 2 --reporter=list,json` | 135 | 0 | 6 | PASS, 141 cases in 188.6 seconds, zero flaky results |
| `e2e/research/` subset | 61 | 0 | 0 | PASS, 15 evidence cases and 46 presentation cases |
| New windowing cases | 3 | 0 | 0 | PASS, one fixture case per language and one sealed-edition print case |
| WF005 axe subset | 8 | 0 | 0 | PASS, zero violations, 7.7–15.4 seconds per case |

All three commands exited with code 0. After Playwright exited, port 4297 had no listener. The six browser skips are the existing named-roster and opt-in G3 cases. Run evidence is under `app/test-results/MW-RP-PERF-TEST/` in `check.log`, `vitest.log`, `vitest.json`, `playwright.log`, `playwright.json` and `artifacts/`. These cases exercise the production web build in Chromium.
