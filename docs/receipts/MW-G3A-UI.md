# MW-G3A-UI | Shell registration, Portfolio, Scout and Business Studio views (UI part)

30 November 2026. Product Owner (Claude Sonnet 5.5, medium), account 2. UI only (D51): no back-end code, no tests, no git. Planner reviews and commits.

## Decision

**PASS for the UI part (all four checkpoints), NOT integrated.** The views are typed against the published `mw-g3/1.0.0` envelope and the seed payloads, but `Backend` has no `g3` member yet, so in the real app every G3 view currently shows its bilingual "reader not installed" state and no number. No test was authored and no git command was run.

| Checkpoint | State |
|---|---|
| 1. Shell registration | DONE |
| 2. Portfolio import view | DONE |
| 3. Scout view | DONE |
| 4. Business Studio view | DONE |

## Evidence (30 Nov 2026, about 06:50 Bangkok)

- `npm run build` passes. `npm run check` shows no error in any file I own. It reports 33 errors, all in MW-G3C-BE files (`src/lib/g3/c/index.ts`, `tests/g3/c/lane.test.ts`) that were mid-edit; an earlier snapshot of that lane failed the build once and passed on the next run.
- Visual check with a throwaway harness (outside the repo, deleted) that mounted each view with the seed values at 1440, 1280 and 390 px in Thai and English: no page overflow and no console error. Screenshots are in `_scratch/g3a-ui/` beside the repo (`{portfolio,scout,studio}-{1440,1280,390}-{en,th}.png`; English at 1440 and 390, Thai at all three). Displayed canonical values: Scout 65/100 and 40 to 65 (needs evidence). Studio base revenue 100,000, contribution 40,000, net 15,000, ROI 75%, break-even 625. Downside and delayed also match `data-pack/g3/a/studio.json`.
- Not run: the real reader, Playwright keyboard, axe, copy and import round trips. G3A views use no drawer; sources sit in an expandable table. These need A-BE wiring.

## What changed

- Shell: `ModuleHost.svelte` (glob registration, missing-view state, read and action bridge), `MissingView.svelte`, route `portfolio` and `G3_SLUGS` in `state.svelte.ts`, `App.svelte`, `Rail.svelte` (Portfolio link), `Start.svelte` (own-list panel), shell strings in `i18n.ts`. View strings live inside each view, keyed by the `lang` prop.
- `Portfolio.svelte`: UTF-8 CSV upload or paste (1 MiB cap, invalid UTF-8 message), preview in import order with original line numbers and text, state tags (known, duplicate, ambiguous, unmatched, parse error), reasons, radio resolution for ambiguous rows (nothing preselected), reject and reopen, correction field for unmatched, parse-error and rejected rows, two-step remove with focus handling.
- `Scout.svelte`: released rank and tie count as given, "Model estimate (M3)" column with a calibration caveat, bounded score (`65/100`, or `40 to 65 out of 100` with amber hatching and a "Needs evidence" tag), "No composite" state, W/T/F with unknown and undefined states, editable weights with a sum check and the invariant note, launch target input, Apply through the `calculate` action, basis and edition panel.
- `Studio.svelte`: three scenario panels with editable assumptions beside the six outputs and their formulas, undefined ROI, unreachable break-even and blocked states, currency and period, version tag, Calculate and Copy scenario actions, and a comparison table.

## Interface requests for MW-G3A-BE

1. Expose `g3: G3Api` on `Backend` (web and desktop). `ModuleHost` reads `(backend as {g3?: G3Api}).g3`.
2. Project rows with these field names (the views read them defensively and compute nothing):
   - **portfolio**: `id, importId, line` (original physical line), `original`, `status` (`known|duplicate|ambiguous|unmatched|parse_error`), `reasonCode` (`stable_id|normalized_identity|duplicate_of_row|ambiguous_brand|conflicting_presentation|no_match|parse_error`), `reason`, `drugId`, `displayName`, `duplicateOf` (line), `candidates[{drugId, displayName}]`, `resolution` (`confirmed|rejected`).
   - **scout**: `id, drugId, displayName, rank, rosterSize, tieSize, m3` (0 to 1), `W, T, F` (number or null), `wState` (`undefined` for a singleton), `state` (`complete|needs_evidence|no_composite`), `points`, `bounds [lower, upper]`, `reason`, `locator`. Optionally a top-level `weights {W,T,F}` on the view to seed the form.
   - **studio**: the scenario inputs from `studio.json` plus `result {units, revenue, contribution, netAfterInvestment, simpleRoi, breakEvenUnits, roiState: "undefined", breakEvenState: "unreachable", status: "blocked", blockReason}`.
3. Action payloads the views send: `import {id, csv}`; `confirm {importId, rowId, drugId, resolution: "confirmed"}`, `{importId, rowId, resolution: "rejected" | "reopen"}`, `{importId, rowId, correctedText}`; `remove {importId}`; scout `calculate {drugId?, weights {W,T,F}, target?}` returning `data.rows` in the scout shape; studio `calculate {drugId, scenarioId, version, inputs}` returning `data.rows` with the updated scenario; `copy {drugId, scenarioId}` returning `data.id`. Validation errors should carry `field` and `rowId` (scenario ID for studio, row ID for portfolio) so messages land beside the input.
4. The host reads each module at horizon 24 and territory TH. Say if Scout should offer 12 months.

## Items for the planner

- `Topbar.svelte` is not in my ownership, so Portfolio has no top bar entry. It is reachable from Start and the dossier rail.
- Global `#/fto` now goes through `ModuleHost` and shows the missing-view state until a C-UI `Fto.svelte` exists. Previously it showed "not built".
- Registered file names: A uses `Portfolio`, `Scout`, `Studio`. B uses `Market`, `Competitor`, `Regulatory`. C uses `Scientific`, `Patent`, `Fto`.

## Next action

A-BE adds `Backend.g3` and the projections above. Then the planner exercises fixtures `fictional-th-import`, `confirmed-mismatch`, `incomplete-search` and the three studio scenarios through the real reader, with Codex running Playwright keyboard, axe and overflow checks.

## Registration convention (for B-UI and C-UI)

A view for slug `market` is any `app/src/components/g3/{a,b,c}/Market.svelte` (lower-cased file name equals the slug: `market, scout, competitor, scientific, regulatory, patent, fto, studio, portfolio`). `ModuleHost.svelte` finds it with `import.meta.glob`, reads the module through `backend.g3` and renders `<View {model} lang {drugId} {target} {onaction} />`. Types `ViewProps`, `ViewModel` and `ActionCallback` are exported from `ModuleHost.svelte` (`import type { ViewProps } from "../a/ModuleHost.svelte"`). Global `#/scout` and `#/fto` render the same slug with an empty `drugId`.
