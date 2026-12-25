# Completion plan, 25 December 2026

Owner request: complete the product. This plan follows a gap audit of [PRD v2](../prd/PRD-v2.md) against the code at `582f213`. It lists what software can close now. Items that need the owner or other people are at the end.

## Result, 26 December 2026

All six cards are closed. Evidence: [completion receipt](../receipts/MW-COMPLETE.md).

| Card | Result |
|---|---|
| C1 FTO review record | Done (`4fff189`) |
| C2 Working documents | Done (`7060944`, `2697029`) |
| C3 Back up and move my work | Done (`7bc1d3e`), tested between the web and the Windows app |
| C4 Assistant key in memory | Done (`f7e05e6`) |
| C5 First page speed | Closed without a gain. Loading the pack files earlier did not help and was taken out. |
| C6 Thin pages | Done (`e8676c8`). Regulatory has 650 of 651 drugs, Market 347. |

Shared rules for every card:

- Private work stays on the device. Nothing in these cards sends a request to any server.
- The Rust core and the TypeScript reader give the same result for the same input.
- Every text has English and Thai. Plain words. No em dash and no middle dot between words. No line of one or two words where the layout can avoid it.
- Qualified counsel determines freedom to operate. No text states a legal conclusion.
- Each card edits only its own files. Skeleton routes exist: `#/papers[/<kind>[/<drug id>]]` and `#/workspace`.

## C1. Review record in the FTO workspace

Files: `app/src/lib/g3/c/index.ts`, `app/crates/mw-app-core/src/g3/c.rs`, `app/src/components/g3/c/Fto.svelte`, `app/tests/g3/c/*`, one new `app/e2e/g3/fto-review.spec.ts`.

Every changing action (`assign`, `verify`, `lock`, `flag`, `unflag`, `signoff`) accepts `payload.at` (ISO 8601 UTC time from the page, `YYYY-MM-DDTHH:mm:ss(.sss)Z`) and `payload.reviewer` (a name of 1 to 80 characters after trimming).

- `verify`, `lock`, `flag`, `unflag` and `signoff` require both. Missing or invalid values fail with `invalid_time` (field `at`) or `invalid_reviewer` (field `reviewer`). `assign` needs only the role.
- The saved review keeps `verifiedAt` and `lockedAt` as the evidence date, as today, and adds `verifiedByName`, `verifiedOn`, `lockedByName`, `lockedOn` for the person and the real time. Reviews saved before this card have none of these. They still load, and the page says that the name and the time were not recorded.
- `flag` needs `payload.reason` (3 to 500 characters after trimming, else `invalid_reason`). It works on any row that is not already flagged, including a locked one. The row then has `reviewStatus: "flagged"`, `reviewAction: "resolve-flag"`, `flagReason`, `flaggedBy`, `flaggedByName`, `flaggedOn`. A flagged row cannot be verified, locked or signed off, and it has an open task (`labelKey: "fto.flagged"`). A verified or locked state from before the flag is withdrawn: after `unflag` the row is `reopened` if it had been verified, else `unreviewed`. Past flags stay in the record as history.
- `flag` applies to the row and to the revision of its evidence. When the source changes, an open flag stays open on the new revision, because the dispute has not been answered.
- `signoff` works on a locked row. It needs `payload.question` (what the signer reviewed), `payload.recipient` (who receives it) and `payload.gaps` (what is still open, may be "none"), each 1 to 500 characters after trimming, else `invalid_signoff` with the field name. The row keeps `reviewStatus: "locked"` and adds `signoff: { by, byName, on, question, recipient, gaps }`. A new flag removes the sign-off from the row and keeps it in the history.
- `exportReferral` never carries the private fields (reviewer names, reasons, gaps), as the current sentinel test requires for notes.

The page: one "Your name" field above the table, kept for the session only, with the reason shown when it is empty. Flag and sign-off open a small form inside the row's own detail line, with a visible label for each field, focus moved into the form and back, and errors next to the field. Do not use a modal. A flagged row says who raised it, when and why. The table must not get wider.

## C2. Working documents

Files: new `app/src/components/papers/*`, `app/src/lib/papers/*`, `app/src/lib/strings/papers.ts`, `app/tests/papers/*`, `app/e2e/papers.spec.ts`.

A page that builds four A4 documents from the work saved on this device, through `backend.g3.readModule` (see `ModuleHost.svelte` for the query). The reader fills the missing parts in a form beside a live preview, then prints or saves it as PDF through the browser's own print window (`window.print()`).

| Kind | Content |
|---|---|
| `fto/<drug>` | FTO review record. First: decision or assignment, drug, territory, evidence date, next responsible role. Then counts by review state, and each row: act, territory, feature, original claim number and text, parent, dated status, reviewer, times, sign-off. Rows that are `flagged`, `rejected`, `parent-missing`, `claim-missing` or `unresolved` go in their own section named "Not usable as support" with the reason, never in the reviewed section. Then open tasks and sources with locators. |
| `letter/<drug>` | Hand-off letter with exactly one route: Department of Intellectual Property, Thai FDA or counsel. Fields: sender company, sender name and position, addressee, subject, request text (a neutral starting text per route that the user edits), enclosures chosen from the rows and sources of that route only, date, blank signature line. Changing the route clears the enclosures. No seal and no emblem. |
| `proposal/<drug>` | Investment proposal from scenarios saved in the Studio. The reader picks one main scenario and any number of alternatives. Values come from the saved calculation, never retyped. Fields: requested funding (starts from the scenario), decision owner, source of each assumption, milestones, stop conditions, approval lines. Fictional built-in scenarios may be shown only with a clear "Fictional example" mark on the page and in the print. If nothing is saved, say so and link to the Studio of that drug. |
| `portfolio` | Screening report from one imported portfolio: rows matched, duplicate, ambiguous, unmatched, rejected and invalid, with counts that add up to the imported rows, each row's original text, and the released queue position for matched rows. If nothing is imported, say so and link to the portfolio page. |

`#/papers` alone lists the four kinds, says what each needs, and lets the reader choose a drug by name (`backend.search`). `id` may also be missing on a kind route: show the same chooser.

Rules: fields the user typed are kept on the device under the storage name `market-window:papers:1:<kind>:<id>`, with a button that clears them; a failure to save must not break the page. Every printed page carries the document title, the evidence edition and date, "Working draft from this device. Not a conforming final file.", and page numbers where the browser supports them (`@page` margin boxes). Print hides the form, navigation and buttons, uses black on white in both themes, and repeats table headings. Unknown values print as "Not recorded", never blank and never zero.

The older module `app/src/lib/workflow/` (memo, handoff, filing) is tied to one fixed research case. Do not use or change it.

Pure functions in `app/src/lib/papers/` build a plain document model from the views and the form values. The components only draw that model. Unit tests cover the model: a flagged row never enters the reviewed section, portfolio counts add up, one route only, scenario values equal the saved ones, unknown values.

## C3. Back up and move my work

Files: new `app/src/components/workspace/*`, `app/src/lib/workspace/*`, `app/src/lib/strings/workspace.ts`, `app/tests/workspace/*`, `app/e2e/workspace.spec.ts`.

A page that saves the reader's own work to one file with the extension `.mwpack` and reads it back on another device.

- Included: every `localStorage` entry whose name starts with `market-window:g3:1:` or `market-window:papers:1:`. Never included: the assistant key, language, theme, menu state or any other name.
- File: UTF-8 JSON `{ format: "market-window-workspace", version: 1, createdAt, app: { packDigest, releaseId }, audience, note, records: [{ name, group, sha256, value }], digest }`. `value` is the stored text. `digest` is SHA-256 over the canonical JSON of everything except `digest`. The page says plainly that the digest finds damage or change by accident, and does not prove who made the file.
- Before saving, the page lists the groups with counts (FTO reviews, portfolio imports, scenarios, preference runs, document forms, other), says which can hold private figures or names, and lets the reader leave a group out. Private groups (portfolio imports, scenarios, document forms) start unticked when the audience is "someone else" and ticked when it is "my other device".
- Reading: limit 10 MB and 5,000 records. Check the format, version, names (allowed prefixes only, 1 to 512 characters, no control characters), each hash, the digest, no duplicate names, and that each value is valid JSON, all before anything changes. A failure names the first problem and changes nothing.
- Preview: per group, how many records are new, the same, or different. For different ones the reader chooses "Keep mine" (the default) or "Use the file's". If the file was made with another data edition, say so and explain that reviews of another edition may not show until that edition is used.
- Apply: write a restore copy of all present records in memory and under `market-window:workspace:1:previous`, then write. If any write fails, put every record back. After success show a count and an "Undo this import" button, which works until the next import.
- Pure functions in `app/src/lib/workspace/` take a storage object, so tests can use a fake that fails on the nth write. Tests: round trip, one changed byte, wrong version, prefix outside the list, duplicate names, oversize, failed write restores all, undo, the key never exported.

## C4. The assistant key stays in memory

PRD section 6 keeps keys out of browser storage. The "Remember on this device" choice goes. A key saved by an earlier version is deleted at start.

## C5. First page speed

Budget: 75th percentile of 3 s on a throttled phone profile. Study the lost time, load the pack files earlier and measure again on a quiet computer.

## C6. Thin pages

Add open official records for the drugs that have no Regulatory or Market page, with rights recorded first. Discontinued drugs may still have none, and the page then stays hidden.

## Needs the owner or other people

Code signing and store accounts, macOS build and test, a clean second computer, the demo clip, independent Thai copy review, a screen-reader test by a person, the user study, Thai e-GP award data until the terms are confirmed, and any new paid model route.
