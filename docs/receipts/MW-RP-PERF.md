# MW-RP-PERF receipt

**3 December 2026 | D51, D75, D84 frontend fallback | Product Owner (Claude Sonnet 5.5) | Worked in place, no Git writes, no push.** Closes the remaining [MW-RP-UI-FIX](MW-RP-UI-FIX.md) failures: the eight WF005 sealed-edition axe scans that exceeded the 120-second test budget.

## Cause

The sealed `research-v1` edition has 1,414 fields. Three groups hold almost all of them: the S3 diagnostic arms (1,048), the WF005 scenario (107) and the TimesFM CPU addendum (95). The WF005 pane rendered one card and one audit row for each field, so 2,828 trace buttons and about 65,000 DOM nodes. Axe time grows with the node count. The product, not the test, was the cause. No test, timeout or helper was changed.

## Change

Each evidence group has a window. The cards and the audit table share it.

| Rule | Value |
|---|---|
| A group of up to **60** fields | Renders in full, with no new control. Every group the tests name (S3 paired, W14, S5 census, S6, S7, S7b, WF005 case) is in this class. |
| A larger group | Shows its first **20** fields. A "Show 100 more fields" button adds the next hundred. "Show all N fields" opens the group, and the same button then reads "Show only the first 20 fields". |
| Status line | "Showing 20 of 1,048 fields in this group." plus the count of withheld values among the fields not shown ("260 of the fields not shown have a withheld value"), so a hidden withheld value is never silent. The line is a polite status region. |
| Audit table | Lists the same fields as the cards. A note under the table says "224 of 1,414 fields are listed", points to the group buttons and says printing includes every field. |
| Print | `beforeprint` and the print media query open every group, so the printed record stays complete. `afterprint` restores the window. The controls and the table note carry `rp-noprint`. |
| Keyboard and focus | The controls are native buttons inside their group, so Tab order stays summary, cards, audit table, next actions. After a press, focus returns to the group's second button (the one that swaps between Show all and Show only the first), so it is never lost. |
| Model and actions | Unchanged. The view model still holds all 1,414 items. The next-actions list, trust summary and withholding rules read the full model, so a blocker in a hidden field still appears in the actions with its trace button. |
| Reset | A new read (retry, fixture switch) clears every window. |

Result on WF005: 224 cards and 224 audit rows, 642 trace buttons (earlier 2,842), about 10,000 DOM nodes (earlier about 65,000; the first 50-per-group variant measured 14,408 nodes and a 30-second idle scan, so the window was reduced to 20 for large groups).

Preserved from MW-RP-UI-FIX: label-in-name on citation buttons, Tab order, the withheld England forecast label, print rules and heading breaks, unique group landmark names, closed labels and statuses, Thai and English parity (every new string has both). New strings avoid em dashes and middle dots, and none is a heading.

## Files changed

| File | Change |
|---|---|
| `app/src/components/research/Research.svelte` | Window state, shared card and table window, controls and status line, print listeners, focus return, reset on read. |
| `app/src/lib/i18n.ts` | Six strings in English and Thai (`rpAuditPartial`, `rpShowing`, `rpHiddenWithheld`, `rpShowMore`, `rpShowAll`, `rpShowFewer`). `rpAuditTitle` now reads "Audit table of fields" / "ตารางตรวจสอบรายการหลักฐาน", because the table can list fewer than every field until a group is opened. |
| `app/src/app.css` | `.rp-more` and `.rp-audit-note`, composed from existing spacing tokens. |

| `docs/plan/THREE-QUESTION-DOSSIER-PLAN.md` | New plan only (task 2): three-question dossier, `mw-research/1.1.0` additive contract, screens, labels, tests and build split. No code or data. |

No colour, size or radius token was added. No test file, timeout or e2e helper was touched.

## Runs

Run from `app/` with one preview server at a time (the Playwright config owns it), npm offline.

| Command or scope | Pass | Fail | Skip | Result |
|---|---:|---:|---:|---|
| `npm run check` | 1 | 0 | 0 | PASS, 0 errors, 0 warnings, 422 files |
| `npm test` (vitest) | 200 | 0 | 19 | PASS, unchanged |
| `npm run e2e -- --config e2e/research/playwright.config.ts --workers 2 --reporter=list` | 132 | 0 | 6 | PASS (138 tests, 3.2 min, exit 0) |
| Eight WF005 axe scans in that run | 8 | 0 | 0 | Each finished in 6.8 to 13.0 s (budget 120 s). Zero violations. |

An earlier full run on the previous revision of this change (focus return not yet added to "Show all" and "Show only the first") gave 132 passed, 0 failed, 6 skipped, with WF005 axe scans of 23 to 47 seconds. A first variant (50 per group) also passed all eight scans, but at 30 to 96 seconds, too near the budget, so it was tightened. The six skips are the legacy Track A and opt-in cases named in MW-RP-TEST.

Manual browser check on a throwaway preview (Thai, WF005, 1,280 px): 224 cards at load; "Show 100 more" gives 324; "Show all" opens the S3 diagnostic group to 1,048 cards and focus stays on the swapped button; print media shows all 1,414 cards and rows; `afterprint` returns to 224. Idle axe on the 14,408-node variant took 30.8 s, split mainly between color-contrast (14 s) and region (10 s).

## Limits and open issues

1. **No automated test covers the new controls.** Under D51 the Product Owner writes no tests. A Codex card should add: window counts per group, status text and withheld-among-hidden count in both languages, focus after each button, print opening every group through `beforeprint`, and the audit note. The existing keyboard test uses fictional fixtures with small groups, so it does not exercise the controls.
2. **`emulateMedia` back to screen did not reset the print window in my check.** Chromium did not fire the `change` event for the return to screen, so the window stayed open until `afterprint`. A real print dialog fires `afterprint`. Not a product defect, but a test using emulation should dispatch `afterprint` or reload.
3. **Opening a very large group is heavy.** "Show all 1,048 fields" renders about 1,000 cards and rows and takes a visible moment. It is a reader's choice, and an axe scan of that state would exceed the budget. No test opens it.
4. **The 60 and 20 thresholds are fixed constants** in the component, chosen from measured scan time and the tests' needs (the largest group a test reads is 45 fields). If a later edition adds a tested group above 60 fields, its fields will not all be visible without a click.
5. Tauri WebView execution and G6 PDF conformance remain NOT_RUN. Planner reviews and commits.
