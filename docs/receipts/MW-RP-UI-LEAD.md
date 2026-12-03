# MW-RP-UI research evidence pane, frontend lead pass

**3 December 2026 | D73, D75, D77 | OpenRouter frontend team (GLM 5.4 lead) | Worked in place, no Git writes.**

## Decision

The dossier has a research route at `#/drug/<id>/research`, with a Rail entry named "Research evidence" / "หลักฐานงานวิจัย" in the first rail group beside Overview. It dispatches in `App.svelte` before the G3 ModuleHost. The page reads through `Backend.research.read({baseDigest, asOf, binding: null})` and renders only what the reader returns. [Plan](../plan/RESEARCH-PANE-PLAN.md), [contract](../../app/src/lib/research/contract.ts).

1. **Show as returned.** A wired reader always wins. Its answer is shown as returned, including an absent (unavailable) or unreadable (incompatible) edition, for which no value appears. The pane passes a light shape check (`checkedPane`) before any field reaches the screen.
2. **Fixtures only by absence or by explicit request.** The fictional examples are shown under a visible amber FIXTURE notice when no reader is wired, or when the hash asks for them (`?fixture=current` or `?fixture=stale`). MW-RP-BE wired `Backend.research` into `backend.ts` while this card ran, so the explicit request is currently the only way to see the examples before an edition is staged. The Planner should decide whether to remove the `?fixture=` path when `data-pack/research/editions/research-v1` is staged. A notice, the edition label FIXTURE and the scope limitation "FIXTURE. Values are fictional." all stay visible in that mode.
3. **Withholding rules in the screen.** A field is withheld, and shows its reason and never a value or a zero, when any of these hold: the value is null; the original state or scope exposure is STALE, or the pane is STALE and the scope is a case scope; the label is UNVERIFIED with a value; the trace is missing or has no source or receipt; or the rule in point 4 applies. The reason is the reader's text (`field.reason`, then `trace.reason`), with a translated fallback sentence for a cause that the reader did not explain.
4. **England forecast guard.** A field labelled forecast whose scope geography names England is shown only when the scope text (endpoint, event period, exposure, limitation) contains both "current release" and "community dispensing", in any of hyphen, underscore or space form. The card then prints the line "Forecast scope: current-release, England community dispensing". Otherwise the value is withheld with a reason. The current fixture's `fixture.performance` is withheld by this rule. MW-RP-BE must put both phrases into the scope of any real England forecast, or the value will not appear.
5. **STALE.** A STALE pane hides the current case header even if a reader supplies one, shows a notice, keeps general groups with values, and shows case items as withheld with the reader's reason.
6. **A research drawer beside the evidence drawer.** The existing `Drawer.svelte` is typed to the pack citation shape and cannot carry a receipt locator and receipt SHA-256. The research pane therefore has `TraceDrawer.svelte` under `components/research/`, built from the same `.drawer` surface, motion, Esc handling and focus return. This follows the precedent of the lane drawers in `components/g3/`. Folding it into the shared drawer is a Planner choice that needs `DrawerCite` in `lib/contract.ts` widened.
7. **Trust summary first.** The first panel answers with one block per evidence group: evidence scope, main limitation and next question. It has no chip counts and no scores. The next question is the reader's open review text when a human-pending item exists, otherwise a question about the first withheld item with its reason, otherwise the sentence that none is recorded. This applies Amershi et al.'s guidance on showing capability and limits beside values. Harvey Review Tables is the comparator for tracing a cell to its source. Both are external references here; pane comprehension and speed are unmeasured. [Primary study](https://www.microsoft.com/en-us/research/publication/guidelines-for-human-ai-interaction/), [Harvey Review Tables](https://www.harvey.ai/platform/review-tables)

## Files changed

| File | Change |
| --- | --- |
| `app/src/App.svelte` | Imports `Research` and dispatches `route.current.module === "research"` before the G3 ModuleHost. |
| `app/src/components/Rail.svelte` | Adds `{ key: "research", label: "modResearch" }` to the first group. |
| `app/src/lib/state.svelte.ts` | Adds `research` to `MODULES`, the `ResearchDrawer` type, `ui.researchDrawer`, `openResearchTrace` and `closeResearchTrace` (same focus-return contract as `openCite` / `closeCite`). |
| `app/src/lib/i18n.ts` | Adds the `modResearch` and `rp*` strings in English and Thai, and the eight closed label and status words from the plan table. |
| `app/src/app.css` | Adds `.tag-gap` and the `.rp-*` rules, the research print rules, and a `.drawer dl + dl` rule. Removes nothing. |
| `app/src/components/research/model.ts` | Pure view-model: `itemOf` (withholding rules), `paneView` (groups, STALE header), `actionsOf` (at most three), `traceNumber`, `formatValue`, `NO_EDITION`. |
| `app/src/components/research/fixtures.ts` | Dynamic imports of the two frozen fixture files and `checkedPane`. |
| `app/src/components/research/labels.ts` | Sentence templates and the label and status translation keys. |
| `app/src/components/research/Research.svelte` | The page: read, notices, header facts box, groups, audit table, next actions. |
| `app/src/components/research/TrustSummary.svelte`, `ScopeFacts.svelte`, `EvidenceCard.svelte`, `AuditTable.svelte`, `CiteButton.svelte`, `LabelTag.svelte`, `StatusTag.svelte`, `TraceDrawer.svelte` | Components. |

No file outside the owned paths was edited. No test file was written. `npm run build` writes `app/dist/`, which is ignored.

## Tokens

No colour, font, size, radius or spacing token was added. One class was added, `.tag-gap`, composed from the existing amber tokens (`--amber-bg`, `--amber`, `--amber-line`) with the same values as the existing `.chip-gap`. Tags use the existing `i-check`, `i-model`, `i-flask`, `i-warn`, `i-lock` and `i-close` symbols.

## Evidence

| Check | Result |
| --- | --- |
| `npm run check` (svelte-check) | 0 errors, 0 warnings. |
| `npm run build` | PASS, about 1.5 s. Each fixture is a separate chunk of about 3.2 kB that loads only in fixture mode. |
| `npm test` (vitest, existing suite) | 181 passed, 19 skipped, 14 files passed and 1 skipped. No test was added or changed. |
| Throwaway Playwright script (not committed) against the built app with the fixture pack staged in a temporary directory | 16 combinations (1440 and 390 px, EN and TH, light and dark, current and stale): no page or text overflow under the rules of `e2e/overflow-check.ts`, no console or page error, no red-line phrase ("legal clearance", "FTO cleared", "validated", "Thai national demand") in the page text. |
| Drawer | Five inline citations on the current example. Open moves focus to Close. Esc closes and returns focus to the citation that opened it. Source and receipt each show their own locator and SHA-256. |
| Stale example | The current case header is absent, case items are withheld with the reader's reason, general items keep their values. |
| Print emulation at A4 width, EN and TH | Top bar, rail, fixture buttons and drawer are hidden. The FIXTURE notice, scope facts, limitations, withheld reasons, source and receipt locators with full SHA-256, the audit table and the counsel line print. Each card carries its trace because the drawer does not print. |
| Reader path without `?fixture=` | Shows "Research evidence is not available in this build" with no value, because no edition is staged. |

Not run: axe accessibility scan, PDF page-break inspection by a person, real edition data, a case binding, and the Tauri build.

## Failures and limits

- svelte-check reported `$state` as an undeclared variable in `Research.svelte` when the state variable was named `state` and a second `$state` declaration followed. Renaming it to `loaded` resolved it. The cause was not found.
- The first draft re-ran the read when a drawer opened, because the loading effect tracked the drawer state it read. The effect now reads only the fixture choice and runs the load untracked.
- The first draft printed "{date}" in the meta line. Fixed and re-verified.
- The audit table is dense at A4 width: the Value and Owner columns wrap. MiMo should widen or shorten them.
- The request sends `binding: null` because no locally selected spec exists yet (MW-RP-SPEC). Case evidence from a real reader therefore depends on that card.
- The two preview servers used for verification were stopped. The temporary staging and build directories are under the system temporary directory and are not part of the repository.

## Next for the Developer (DeepSeek)

1. Wire the locally selected binding from MW-RP-SPEC into the read in `Research.svelte` when it exists, and show the header's binding beside it. Keep the request for general evidence separate from the case binding.
2. Remove `?fixture=` forcing if the Planner asks for it, and keep the absent-reader fallback until the reader is confirmed in every build (web and Tauri).
3. Show the S3 and S5 fields when an edition is staged: December +1 AutoETS minus seasonal naive with 304 pairs, 38 clusters and the rounded MAE difference with its 95% cluster interval, and the US grant counts 83/70/172 with the 2025-12-30 coverage end. Check that each England forecast scope carries both phrases from point 4 of the Decision.
4. Keep the pane read-only. Add no statistic, count of chips or score.

## Next for the Polisher (MiMo)

1. Check every Thai string for natural short wording, in particular "การเปิดใช้ข้อมูล" (Exposure), "งดแสดง" (Withheld) and the STALE notice.
2. Check heading and caption line breaks in both languages with the bundled fonts: no line of one or two words, no stranded Thai fragment. `text-wrap: balance` is set on the research headings and `pretty` on paragraphs.
3. Tighten the audit table for A4 print and 390 px, where the Value and Owner columns wrap.
4. Confirm the amber notice is the only warm colour on the page and that every state has an icon and a word.

## What Codex MW-RP-TEST must test (own `app/e2e/research/**`)

1. Route and rail: `#/drug/<id>/research` opens the pane, the rail marks the entry current, the Topbar keeps Dossiers current.
2. Fixtures: `?fixture=current` and `?fixture=stale` show the FIXTURE notice, edition FIXTURE and the fictional scope limitation in EN and TH, light and dark, 390 and 1440 px. Without the parameter and without a staged edition, the page shows the unavailable state and no value.
3. Withholding: every null value renders the word Withheld with a reason and no numeral; `fixture.audit` shows the value 0 with unit pairs, which is a supplied zero and must not be dropped; `fixture.performance` is withheld with the England forecast reason; STALE shows no header and withholds both case items.
4. England guard: a forecast with geography England and both scope phrases is shown with the qualifier line; a forecast with either phrase missing is withheld; the same fixture with a label other than forecast is not affected.
5. Red lines on every state in both languages: no "legal clearance", "FTO cleared", "validated" or "Thai national demand"; no forecast label on England data without "current-release, England community dispensing".
6. Drawer: one action opens it, focus moves to Close, Esc closes, focus returns to the opener, source and receipt each show locator and SHA-256, and the counsel sentence stays in the footer.
7. Keyboard: Tab order follows the visual order through the summary, the cards, the audit table and then next actions; the fixture buttons toggle and re-render.
8. Print A4 in both languages from the same fixture: IDs, values, units, original state codes, limitations, null reasons, both locators with full SHA-256 and the counsel line. No clipped row, no heading stranded at a page break, Thai glyphs present.
9. Labels: the eight closed words match the plan table exactly in both languages; an unknown label or status renders as Unverified or Not run.
10. Overflow with the existing `overflow-check.ts` rules on the pane, including the table inside `.tablewrap`.
