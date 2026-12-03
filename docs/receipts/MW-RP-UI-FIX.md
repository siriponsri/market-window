# MW-RP-UI-FIX receipt

**3 December 2026 | D73, D75, D79 | PARTIAL: six acceptance defects fixed, WF005 axe scan exceeds the 120-second test budget**

The UI Developer (DeepSeek V4.1 Flash through OpenRouter, about USD 0.24) changed the research pane against [MW-RP-TEST](MW-RP-TEST.md). The card ended before its own test runs. The planner verified the work, added a unique landmark name for evidence groups, and ran every check below.

## Changes per defect

| Defect from MW-RP-TEST | Change | Files |
|---|---|---|
| Label in name on citation buttons | The accessible name now starts with the visible index, for example "[1] Source and receipt for ...", in both languages. | `CiteButton.svelte`, `lib/i18n.ts` |
| Tab order | The audit panel moved into the left column, so DOM order is summary, cards, audit table, next actions. No positive tabindex. | `Research.svelte` |
| Short heading lines at 390 px | Title shortened to "Evidence for this dossier". Group headings no longer repeat the endpoint, which stays in the scope facts below each heading. | `lib/i18n.ts`, `labels.ts` |
| W14 code overflowing the audit Value cell | `overflow-wrap: anywhere` on audit cells and the withheld reason. | `app.css`, `AuditTable.svelte` |
| "Forecast" on withheld England cards | A withheld England forecast shows the Withheld tag on the card and in the audit Label column. The two-phrase guard is unchanged. | `model.ts`, `LabelTag.svelte`, `EvidenceCard.svelte`, `AuditTable.svelte` |
| EN print audit heading orphan | Print rules keep the audit heading with the table header and first row. | `app.css` |
| Duplicate landmark names (axe best practice) | Each evidence group region is named by kind and endpoint. A repeated name gets its position appended. | `Research.svelte` |

## Runs

| Command or scope | Pass | Fail | Skip | Result |
|---|---:|---:|---:|---|
| `npm run check` | 1 | 0 | 0 | PASS, 0 errors, 0 warnings, 422 files |
| `npm test` (vitest) | 200 | 0 | 19 | PASS, unchanged from MW-RP-TEST |
| Full research Playwright run, 3 workers, clean server | 124 | 8 | 6 | PARTIAL. All 8 failures are the WF005 sealed-edition axe scans. MW-RP-TEST had 35 research failures. |
| WF005 axe only, 1 worker, after the landmark fix | 1 | 7 | 0 | Six scans exceeded the 120-second test timeout inside axe, and one first load did not show the audit table within 12 seconds. The one completed scan (390 px, Thai, light) had zero violations. No label-in-name or landmark finding was reported. |

An earlier full run is invalid and is not counted: 115 of 117 failures were `ERR_CONNECTION_REFUSED` after a concurrent run from the UI card stopped the shared preview server.

The single-worker WF005 run shared the CPU with two Python research jobs (a Torch encoder and a large TSV scan). Timing results from that run are therefore not a clean measurement.

## Remaining

- WF005 renders thousands of citation buttons, and the axe scan takes 1.4 to 3 minutes. Rerun the eight WF005 axe cases on an idle machine. If they still exceed the budget, reduce the rendered audit rows (for example paging or collapsing the audit table) instead of raising the test timeout.
- Tauri WebView execution and G6 PDF conformance remain NOT_RUN. A Windows NSIS build with the MSVC toolchain succeeded from this working tree (see the planner log).
