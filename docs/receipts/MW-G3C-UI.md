# MW-G3C-UI | Scientific, Patent and FTO Workspace views (UI part)

30 November 2026. Product Owner (Claude Sonnet 5.5, medium), account 2. UI only (D51): no back-end code, no tests, no git. Planner reviews and commits.

Decision support only. Qualified counsel determines freedom to operate.

## Decision

**PASS for the UI part (all three checkpoints), NOT integrated through the production host.** The views are typed against `mw-g3/1.0.0` and were exercised in a throwaway harness that runs the real lane C reader (`app/src/lib/g3/c/index.ts`) on the pinned members in `data-pack/g3/c/`. The real app path (`Backend.g3`, ModuleHost, staged pack) was not exercised by me. No test was authored and no git command was run.

| Checkpoint | State | Files | Fixture | Last observed state |
|---|---|---|---|---|
| 0. Read and plan | DONE | none | none | Shell, interface, lane C reader and six members read |
| 1. Scientific | DONE (harness) | `g3/c/Scientific.svelte`, `g3/c/SourceDrawer.svelte` | `U:U188XYD42P`, real reader | 4 identities (ChEMBL base `CHEMBL32`, salt `CHEMBL1200735`, plus fictional pair), 2 routes (oral 400 mg, ophthalmic 0.5%), 192 assay rows, 1 trial with no posted results, R&D task shown |
| 2. Patent | DONE (harness) | `g3/c/Patent.svelte` | `patent.json`, `patent-editions.json` | 17 US grant leads, 6 cases, 6 unresolved Thai lookups, 0 Thai numbers; edition switch 15 Mar 2030 (patent-fixture/2) and 15 Jan 2030 (patent-fixture/1) |
| 3. FTO Workspace | DONE (harness) | `g3/c/Fto.svelte` | `fto-fixture.json` | assign, verify, lock, export referral and reopen all exercised through the callback and the real reader |

## Evidence (30 Nov 2026, about 08:30 Bangkok)

- From `app/`: `npm run build` passes. `npm run check` reports 0 errors and 0 warnings across 376 files.
- Harness: `_scratch/g3c-ui/` (outside the repo, Vite cache in scratch, port 5188, server stopped, `node_modules` junction removed). Screenshots in `_scratch/g3c-ui/shots/`: `{scientific,patent}-{1440-en,1440-th,1280-th,390-th,390-en}.png`, `patent-open-{1280,390}-th.png`, `patent-drawer-{1280,390}-th.png`, `fto-{initial,referral,reopened}-{1440-en,1280-th,390-th}.png`. At all sizes the page had no horizontal overflow and no console error.
- Keyboard: Source button opens the drawer with Enter, focus moves into it, Esc closes it and focus returns to the same button (Patent TH at 1280 and 390). The FTO referral preview moves focus to its heading and returns it to the Export button on close.
- Scientific as displayed: salt and base as separate cards with the relationship line "Salt form of moxifloxacin (parent CHEMBL32)". Assay rows show relation operator, value and unit (for example `= 10,900 nM`, `< 195 nM`), and "No value recorded (unit nM)" when the value is null. The trial row shows "No posted results", "No efficacy estimate is shown" and the R&D task. Technical feasibility is an R&D task with no verdict. The CC BY-SA 3.0 notice sits under the ChEMBL identities and in the drawer with links.
- Patent as displayed: timeline per case (US grant, family lead, Thai lookup), a table equivalent of all 17 leads, search scope per case with the blocked dispositions, Thai number "Not recorded, none shown". The earlier edition shows its original row labelled by edition.
- FTO as displayed: initial states `unreviewed, unreviewed, parent-missing, rejected, unresolved`. Lock is disabled with the reason shown. "Parent lookup needed" appears for claim 8. The ophthalmic row shows the rejection and both sources (US District Court order and US FDA letter). After locking features A and B at edition 1, switching to edition 2 reopened only `release coating`; `tablet shape` stayed locked and the strip said the other 4 rows are not affected. The referral preview for `unresolved-thai` shows the task "Verify Thai patent status with the national authority" and owner "Patent analyst".
- Not run: the production host (`ModuleHost`, `Backend.g3`), Playwright, axe, bounding-box overflow per element, dark theme, the live `#/fto` route. Codex owns these.

## What changed (all under `app/src/components/g3/c/`)

- `SourceDrawer.svelte` (private copy): per-row drawer with source ID, edition, exact locator, SHA-256, digest scope, issuer, dates, coverage state, link and rights. ChEMBL rows get the CC BY-SA 3.0 notice, FDA rows an attribution line, fixture rows the synthetic note. Focus moves in and returns to the opener. Exports `sourcesFor`, `isChembl`, `isOrangeBook` for the three views.
- `Scientific.svelte`: answer panel with four counts, identity cards, route panels, assay tables per molecule (10 rows, then 25 more on request), trial table, technical feasibility panel, sources by group.
- `Patent.svelte`: edition switch (radio group), case timelines in `details`, table equivalent, search scope tables, Orange Book rows when present. Works with and without a drug.
- `Fto.svelte`: review table with seven columns, role picker per row, Assign, Verify, Lock and Export referral through `onaction` with `{rowId, revision, role}`, reopened strip, rejection block, referral preview with copy, live status region. The disclaimer sits at the top in both languages and in the preview. Works with and without a drug.

## Interface requests

For MW-G3C-BE or MW-G3A-BE:
1. `SourceRef` has no `license`, `termsUrl` or `coverageState`. The drawer derives the ChEMBL and FDA notices and the coverage label from the source ID prefix. Please project these fields so the UI stops guessing.
2. The reader marks ClinicalTrials.gov as PENDING-EVENING only in the receipt. The Scientific chip "Registry trials: PENDING-EVENING, none captured" appears whenever no non-synthetic trial row is listed. Please give the view a per-member coverage state.
3. `usGrant` rows carry no priority date and no family ID in the pinned evidence. The view says so. If a date becomes available, project it as `priorityDate`.
4. ModuleHost reads FTO and Patent at territory TH only. Patent without a drug is not routable, so the "17 leads across six cases" replay shows only through a no-drug read (the harness). Please add a global replay entry or a cross-case read if the owner wants it on a route.
5. `ModuleHost` does not pass an evidence cutoff, so the production view cannot show the earlier FTO snapshot. The Patent edition switch works from the row's `supersedes` field instead.
6. Task labels come from the reader in English only. The FTO and Scientific views translate known labels. Please send stable task IDs for FTO tasks.

## Limitations

- Source drawer coverage labels are derived, not reported.
- The harness covered ChEMBL, Orange Book, fixtures and replay rows for the one development drug only.
- Thai labels were checked by screenshot at 390, 1280 and 1440 and by the page-overflow test, not by per-element bounding boxes.

## Next action

A-BE or the planner mounts the three views through `ModuleHost` on the staged pack, then Codex runs Playwright keyboard, axe and overflow at 390, 1280 and 1440 in both languages. Priority checks: the three scroll regions per view, the `#/fto` global route, and focus return from the referral preview.
