# MW-G3B-UI | Market, Competitor and Regulatory views (UI part)

30 November 2026. Product Owner (Claude Sonnet 5.5, medium), account 2. UI only (D51): no back-end code, no tests, no git. Planner reviews and commits.

## Decision

**PASS for the UI part (all three checkpoints), NOT integrated.** The views are typed against the `mw-g3/1.0.0` envelope and the `mw-g3b/1` row contract. They show the fixture `FICTIONAL SAMPLE 1` through a throwaway harness. In the real app they show the bilingual "reader not installed" state until MW-G3A-BE exposes `Backend.g3`. No test was authored and no git command was run.

| Checkpoint | State | Files | Fixture | Last observed state |
|---|---|---|---|---|
| 0. Read and plan | DONE | none | none | Shell, data contract and G3A views read |
| 1. Market | DONE | `g3/b/Market.svelte`, `g3/b/SourceDrawer.svelte` | `FICTIONAL SAMPLE 1` | Chart, gap lanes, table, singles, awards at 1440/1280/390, TH and EN |
| 2. Competitor | DONE | `g3/b/Competitor.svelte` | `FICTIONAL SAMPLE 1` | Counts 2 presentations, 1 holder, 2 manufacturers, 1 pipeline lead; applicant 1 and assignee 1 listed apart |
| 3. Regulatory | DONE | `g3/b/Regulatory.svelte` | `FICTIONAL SAMPLE 1` | Tile map plus table, four authorities separate, draft visible, Thai items unresolved |

## Evidence (30 Nov 2026, about 07:25 Bangkok)

- From `app/`: `npm run build` passes. `npm run check` reports 0 errors and 0 warnings across 371 files at the final run.
- Visual check: throwaway harness in `_scratch/g3b-ui/` (outside the repo, port 5185, process stopped, junction removed) mounting each view with `data-pack/g3/b/modules.json` rows. At 1440, 1280 (Thai) and 390 px in Thai and English there was no page overflow and no console error. Screenshots are in `_scratch/g3b-ui/shots/`: `{market,competitor,regulatory}-{1440-en,1440-th,1280-th,390-th,390-en}.png`, drawer captures `drawer-{market-th,regulatory-endark,competitor-th}.png`, dark theme map selection `reg-selected-dark.png`.
- Keyboard: opening a Source button with Enter moves focus into the drawer, Esc closes it, and focus returns to the same button (Market TH, Regulatory EN dark, Competitor TH).
- Fixture checks as displayed: Market FFSU 2025 Q1 = 17, Q2 suppressed, Q3 missing quarter, Q4 reported zero, 2026 Q1 after last observation; MCOU separate with 111 (prescriptions) and 11,100 USD (reimbursement); award FIC-001 item level, 1,000 THB, 10.00 THB per pack (10 tablets), 1 duplicate counted once; FIC-002 tender level 9,000 THB, not allocated, covers 2 drugs. Competitor launch dates show "No documented launch"; alias shows "Needs confirmation" with the reviewer task. Regulatory US row shows Draft with a note, Thai row shows two unresolved review tasks, ASEAN row shows "National adoption evidence needed".
- Not run: the real reader, Playwright, axe, copy and persistence round trips (Codex owns these). A real-data render, because only fixture rows exist in `modules.json` at this time.

## What changed

- `SourceDrawer.svelte` (private): right drawer per row with source ID, edition, locator, SHA-256, issuer and capture date when present, link, rights note, coverage state, and the hash caveat. It is built on the shared `.drawer` styles but is its own instance, so it does not touch the app-level citation state. Focus moves in on open and returns to the opener on Esc or Close.
- `Market.svelte`: one panel per measure, territory and unit, with a chart and a table equivalent. Breaks the line at gaps, draws five distinct states with pattern, glyph and word (reported, reported zero, suppressed, missing quarter, after last observation, plus source unavailable), a per-series state lane under the chart, last-observation boundary, coverage lists per series, single-period measures as ruled rows (no trend from one point), procurement awards table with tender-level labelling and item price rules. No revenue is shown or derived.
- `Competitor.svelte`: counts by role, presentation table with the "No documented launch" state, companies by role with original names and linked presentations, role glossary, alias proposals as "Needs confirmation" with the reviewer task and no apply action.
- `Regulatory.svelte`: schematic tile map (no third-party map tiles and no network request) with regional guidance above national rows, plus the table as primary record. Draft status kept visible, Thai registration and BE waiver unresolved, regional adoption evidence needed.
- Each view carries a "fixture, not live coverage" or "captured sample, full coverage not measured" chip, an edition and sources section, bilingual empty, unavailable, partial, incompatible and loading states, and the sentence that nothing is estimated.

## Interface requests

For MW-G3A-BE (shell, `Backend.g3`):
1. Expose `g3: G3Api` on `Backend`, as requested in MW-G3A-UI. Without it every G3 view shows its unavailable state.
2. `ViewProps` has no evidence cutoff, release or territory. The regulatory `exportReferral` preview needs `{drugId, territory, cutoff, release}`, so no export button is shown. Please pass the cutoff and territory to views (or put them on the `ModuleView`).
3. A cross-country read uses `territory: "ALL"`, which the shared validator rejects (already raised in MW-G3B-BE). The host reads Market at TH only, so US rows will not reach the view until this is settled.

For MW-G3B-BE:
1. Competitor counts: please put reader-computed counts on the view, `view.counts = {presentations, holder, manufacturer, sponsor, applicant, "recorded-assignee"}`. The component uses them when present. When absent it falls back to the number of rows listed under each role. That fallback is a display of listed rows, not a derived statistic, but a reader value is the intended source.
2. Per-source `coverageState` (`CAPTURED-SCOPED`, `PENDING-EVENING`, `NOT_RUN`) on `SourceRef`. The drawer shows it when present and otherwise says only "fixture" for synthetic sources. Real rows currently cannot be labelled CAPTURED-SCOPED versus PENDING-EVENING from the view alone.
3. Optional `license`, `termsUrl`, `issuer` and `capturedAt` on each source reference. The drawer shows an unverified-rights line when `license` is absent.
4. A `coverage` value for an unavailable source (the component accepts `unavailable` or `source-unavailable`). The fixture has no such row, so that state is drawn from the key and code path only.
5. Alias adjudication has no action yet, so the view states that confirmation is not available in this build.

## Limitations

- Series with more than two channels use a dashed line for the third and later; two series use a filled circle and a diamond.
- The chart scrolls sideways inside a labelled region on narrow screens, and the table is the full equivalent.
- Country, channel, unit and measure display names are a small bilingual map inside each view. Unknown codes are shown as received.
- Thai text was checked by screenshot at the three widths and by the page-overflow test. A bounding-box overflow check per element is for Codex.

## Next action

A-BE adds `Backend.g3`, B-BE settles the territory scope and counts, then the planner exercises the three views through the real reader with Codex running Playwright keyboard, axe and overflow checks.
