# P-ENGINE independent contract and test review

**Verdict: REJECT.** The edition accepts a different forecast ID when the issue date matches. The browser withholds forecast and locator results when the checker reports `STALE` or `INVALID`, so this defect bypasses both view guards by returning `current`. The patch fixes the checker and test gaps described below that fit the D51 review scope.

Reviewed `product/two-engine` at `0a86958b373602fa5ecebffae1e2bb8e5065c71c`, from `product/evidence-locator` at `71189e902afdab76ae0434d5c126542599ac9522`. The baseline ran in a detached worktree. Both Playwright runs used a single Vite preview on `127.0.0.1:4179`, one worker, and headless Chromium. The second run began after the first server stopped. The app used the committed, pinned fictional replay fixture and registered sidecars. Node 24.19.0, npm 12.1.0, svelte-check 4.7.8, Vitest 5.1.2, Playwright 1.65.1, and Vite 8.4.0.

## Findings

Line references below point to the patched source unless the finding describes the original behavior.

| Status | Location | Evidence and disposition |
| --- | --- | --- |
| **FAIL, open** | `app/src/lib/edition/contract.ts:112`, `app/src/lib/forecast/contract.ts:47` | The forecast record has no stable ID, and edition binding compares only `issue_date`. A probe cloned the valid synthetic edition and changed `forecasts[0].id` to `SYNTHETIC-OTHER-FORECAST`, leaving the date and both bound records unchanged. `resolveBundle` returned `ok: true` with `binding.state: current`. The planner needs a forecast identity in the contract and fixture, then a checker that compares it with the edition reference. A content digest or equivalent immutable identity would also detect same-ID content substitution. |
| **PASS after fix** | `app/src/lib/edition/contract.ts:72`, `app/tests/edition/contract.test.ts:42` | The old keyword filter let `Research Use Only` through and accepted the synthetic placeholder licence on a real edition. The checker now uses the named commercial licence list from the [Three-Question Dossier Plan](../plan/THREE-QUESTION-DOSSIER-PLAN.md) and allows the exact synthetic placeholder only for a synthetic edition. The current model manifest has no field for rights evidence, so a public-domain claim needs an evidence-bearing contract before admission. |
| **PASS after fix** | `app/src/lib/edition/contract.ts:115`, `app/src/lib/edition/contract.ts:124`, `app/src/lib/edition/contract.ts:129`, `app/tests/edition/contract.test.ts:133` | A locator with the same claim ID but a different run date, and a forecast source with an unbound ID or retrieval date, originally returned `current`. The checker now matches both parts of each reference. It also compares unresolved limitation IDs element by element, since delimiter joining equated one ID `A\|B` with two IDs `A` and `B`. |
| **PASS after fix** | `app/src/lib/forecast/contract.ts:177`, `app/tests/forecast/contract.test.ts:95` | The field-level unit and currency checks worked. Conflicting `unit` or `currency` keys on an individual annual value passed the checker. The checker now rejects both conflicts, with one independent regression test per key. |
| **PASS after test fix** | `app/tests/forecast/contract.test.ts:28`, `app/tests/forecast/contract.test.ts:36`, `app/tests/forecast/contract.test.ts:60` | The original test for all four value kinds only counted strings in the fixture. The revised case uses `checkForecast`, and negative tests reject an unknown, null or missing kind. Additional tests reject a measured value missing either half of its source and receipt pair even if it carries a valid scenario ID. The fixture-only test for the synthetic labels and test currency remains a fixture safety check. |
| **PASS after test fix** | `app/e2e/forecast/forecast.spec.ts:19`, `app/e2e/forecast/forecast.spec.ts:133` | The stale preview called the real checker but checked a subset of the withheld DOM. The patch asserts the absence of forecast fields, basis, source and scenario lists and actions, plus locator claim, summary, limitations, passages, checklist and pack. A new invalid-binding test changes only the synthetic edition's forecast issue date in the served asset. The test verifies the actual binding reason and withheld output in both views. The browser executes the production checker on the mutated fixture. Edition identity, status and summary counts remain visible in the Market edition strip. |
| **PASS after test fix** | `app/e2e/overflow-check.ts:7`, `app/e2e/overflow.spec.ts:5` | The original `.twrap` exemption ran after the root `scrollWidth` check. It could still hide a wrapper outside the left edge or exempt content based on class alone. The helper now exempts only descendants of `.twrap` with computed `overflow-x: auto` or `scroll` and checks the wrapper itself. Chromium accepts contained wide table content and reports a page-level spill, an off-left wrapper, and a wrapper where scrolling was disabled. |
| **PASS after test fix** | `app/e2e/research/layout.ts:32`, `app/e2e/overflow.spec.ts:32` | The optional selector preserved the default heading selector, but a selector matching nothing silently passed. The helper now reports an empty visible selection. A browser test checks the default, a selected short final line and a missing selector. |

## Rule coverage

| Rule | Verified result |
| --- | --- |
| Four value kinds | `checkForecast` accepts the four supported kinds and rejects unknown, null and missing kinds. `app/tests/forecast/contract.test.ts:28` |
| Provenance | Tests cover missing and undefined source and scenario IDs, a missing receipt, and a receipt from another source. Unavailable values require a nonblank reason and no numbers. `app/tests/forecast/contract.test.ts:42`, `app/tests/forecast/contract.test.ts:142` |
| Unit and currency consistency | Tests mutate the counting unit, unit-price denominator, priced currency, nonpriced currency and annual overrides. `app/tests/forecast/contract.test.ts:77`, `app/tests/forecast/contract.test.ts:94` |
| Observed entry and validated horizon | The checker rejects a future observation and a date within a simulated period that has yet to end as of issue. The same year-two calibration fails at a one-year horizon and passes at two. The plain historical observation date carries no observation-level provenance, so the checker cannot verify whether a plausible past date came from an observation. `app/src/lib/forecast/contract.ts:61`, `app/tests/forecast/contract.test.ts:103`, `app/tests/forecast/contract.test.ts:134` |
| Legal clearance and model rights | Edition tests reject true and missing clearance flags, and locator checks have their own literal-false rule. The fixture browser assertions confirm the clearance display. The model tests exercise refusal and a licensed control. `app/tests/edition/contract.test.ts:34`, `app/src/lib/locator/contract.ts:64` |
| Withholding | Browser coverage passes for recognized `STALE` and `INVALID` states. The open same-day forecast identity failure prevents accepting the complete binding requirement. `app/e2e/forecast/forecast.spec.ts:124`, `app/src/lib/edition/contract.ts:112` |

The scoped contract and browser specs execute real checkers and render live browser DOM. They contain no skips or snapshot-only assertions. The browser route for `INVALID` mutates a single bundled fixture entry and asserts its mutation count, the state and the specific rejection reason.

## Execution

Commands ran from the detached worktree's `app` directory. `MW_STAGE_DIR` pointed to `app/.review-stage` for fixture staging and browser runs. `MW_E2E_OUTPUT_DIR` was set to a separate evidence directory for each browser run. The suite wrappers were run through `rtk proxy`.

| Revision or phase | Command | Exit | Exact result | Log |
| --- | --- | --- | --- | --- |
| Setup | `npm ci` | 0 | 72 packages installed | `npm-ci.log` |
| Setup | `node scripts/stage-pack.mjs fixture web` | 0 | 26,030 pack bytes, 16,306 replay default bytes, 5,390 reveal bytes | Tool output |
| Original commit | `npm run check` | 0 | 0 errors, 0 warnings | `baseline-check.log` |
| Original commit | `npm test` | 0 | 240 passed, 0 failed, 19 skipped across 20 test files | `baseline-vitest.log` |
| Original commit | `npm run e2e` | 0 | 172 passed, 0 failed, 6 skipped | `baseline-playwright.log` |
| New unit tests against original checkers | `npm test -- tests/edition/contract.test.ts tests/forecast/contract.test.ts` | 1 | 34 passed, 5 failed, 0 skipped | `regression-before-checkers.log` |
| Forecast identity and annual unit probes | `npm test -- tests/edition/p-engine-review-probe.test.ts tests/forecast/contract.test.ts` | 1 | 23 passed, 3 failed, 0 skipped. The annual unit and currency checks were fixed after this run. The same-day forecast ID probe remains a failure and its temporary test file was removed. | `regression-identity-and-units.log` |
| Patched worktree | `npm run check` | 0 | 0 errors, 0 warnings | `patched-check.log` |
| Patched worktree | `npm test` | 0 | 252 passed, 0 failed, 19 skipped across 20 test files | `patched-vitest.log` |
| First patched browser run | `npm run e2e` | 1 | 174 passed, 1 failed, 6 skipped. The test HTML for the new heading check omitted `lang`, causing the segmenter to throw. The final test HTML declares `lang='en'`. | `patched-playwright.log` |
| Final patched worktree | `npm run e2e` | 0 | 175 passed, 0 failed, 6 skipped | `final-playwright.log` |
| Worktree cleanup | `git worktree remove --force <detached-review-worktree>` | 0 | Detached path removed. `product/two-engine` still at `0a86958`. | Tool output |
| Patch verification | `git diff --check` and `git apply --check <patch>` against the clean product checkout | 0 each | Whitespace and applicability checks passed | Tool output |

**NOT_RUN.** The 19 optional full-pack unit tests and six browser tests gated on the full roster or explicit G3B/G3C opt-ins remained skipped. The target forecast and edition tests were all exercised. Production forecast and locator ingestion, Tauri WebView, and commercial forecast calibration or real-case provenance were outside this fixture review. Paid API calls, commits, pushes and merges were zero.

## Patch and handoff

Patch and unfiltered logs are under `../_private_artifacts/market-window/P-ENGINE-REVIEW-0a86958/` relative to the repository. The patch is `P-ENGINE-REVIEW.patch` with SHA-256 `1277722fcc908673cf008bcbc3043e123c6d141e673cac9e1340d55b5da7f06a`. It contains the following eight paths.

- `app/e2e/forecast/forecast.spec.ts`
- `app/e2e/overflow-check.ts`
- `app/e2e/overflow.spec.ts`
- `app/e2e/research/layout.ts`
- `app/src/lib/edition/contract.ts`
- `app/src/lib/forecast/contract.ts`
- `app/tests/edition/contract.test.ts`
- `app/tests/forecast/contract.test.ts`

This receipt is `docs/receipts/P-ENGINE-REVIEW.md`. The detached worktree was removed after patch verification and the final test run. The planner can apply the patch to `0a86958`, resolve forecast identity in the contract, and require an ID-mismatch regression before acceptance.

## Forecast identity fix

Implemented in the `product/two-engine` working tree at `aed1980` under D51. `mw-forecast/0.2.0` requires a nonblank `forecast_id`. The producer keeps this ID stable for an issued record and assigns a new ID to each revision. `mw-edition/0.2.0` requires the forecast ID and issue date to match the same `forecasts` entry. A mismatch returns `INVALID` for a live case with no stale condition and reports that the ID and issue date do not match a forecast bound by the edition. The existing source, locator and stale checks still apply.

Both version literals and their bundled fixtures moved to `0.2.0` because the forecast shape gained a required field and the edition's meaning of a valid forecast reference changed. The validated synthetic pair shares `SYNTHETIC-FORECAST-1` and resolves `current`. The checkers reject legacy version literals. The contract verifies producer-assigned IDs, so detection of changed forecast contents depends on the producer assigning a new ID to each revised record.

The unit regression calls `resolveBundle` with a different edition forecast ID and the same issue date. Before the binding check changed, the case returned `current` and the test failed. Additional unit cases exercise absent, blank and nonstring IDs. The Playwright regression changes exactly one forecast reference ID in the served synthetic asset, verifies the rejection reason in the Market and Evidence Locator views, and checks that forecast values and locator evidence are absent from the DOM. A separate browser case changes only the issue date and exercises the same withholding path.

Commands ran from `app` via `rtk proxy` with Node 24.19.0 and npm 12.1.0. Playwright used the pinned synthetic replay fixture, one Vite preview on `127.0.0.1:4179` and one headless Chromium worker. The logs are local in `app/test-results/forecast-identity-fix/`.

| Status | Command | Exit | Exact result | Local log |
| --- | --- | ---: | --- | --- |
| FAIL reproduced | `npm test -- tests/edition/contract.test.ts tests/forecast/contract.test.ts` before the binding change | 1 | 46 passed, 1 failed, 0 skipped | [Regression log](../../app/test-results/forecast-identity-fix/regression-before-binding.log) |
| PASS | `node scripts/stage-pack.mjs fixture web` | 0 | 26,030 pack bytes, 16,306 replay default bytes, 5,390 reveal bytes | [Staging log](../../app/test-results/forecast-identity-fix/stage-pack.log) |
| PASS | `npm run check` | 0 | 0 errors, 0 warnings | [svelte-check log](../../app/test-results/forecast-identity-fix/svelte-check.log) |
| PASS | `npm test` | 0 | 257 passed, 0 failed, 19 skipped across 20 test files | [Vitest log](../../app/test-results/forecast-identity-fix/vitest.log) |
| PASS | `npm run e2e` | 0 | 176 passed, 0 failed, 6 skipped. Both forecast mismatch cases passed. | [Playwright log](../../app/test-results/forecast-identity-fix/playwright.log) |

**NOT_RUN.** The 19 optional full-pack unit tests and the six browser tests gated on the full roster or explicit G3B/G3C opt-ins were skipped. Production forecast and locator ingestion, commercial calibration, and the Tauri WebView were outside this fixture run. Paid API calls, commits, pushes and merges totaled zero.

The forecast identity finding is resolved in the tested working tree. The planner can review and commit the eight changed paths on `product/two-engine`.
