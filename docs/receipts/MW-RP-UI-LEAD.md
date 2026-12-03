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

## Polisher (MiMo V2.6 Flash)

**3 December 2026 | card MW-RP-UI, polish pass | Worked in place on the paths named in the card, no Git writes, no test file written.**

### Thai strings changed (old -> new, TH only unless noted)

| Key | Old | New |
| --- | --- | --- |
| `rpEndpoint` | จุดสิ้นสุดที่วัด | จุดสิ้นสุด (matches `colEndpoint` in `Scientific.svelte`) |
| `rpExposure` | การเปิดใช้ข้อมูล | การได้รับยา (scope exposure is drug exposure, as in `EXPOSURE-LEDGER` and "development exposure", not data access) |
| `rpFixtureStale` | ดูตัวอย่างที่ข้อมูลกรณีไม่ตรง | ดูตัวอย่างกรณีที่ข้อมูลไม่ตรง |
| `rpStaleTitle` | งดแสดงหลักฐานของกรณี | หลักฐานของกรณีถูกงดแสดง (statement, not an instruction) |
| `rpStaleBody` | ข้อมูลกรณีไม่ตรงกับสเปกหรือชุดหลักฐานที่ปิดผนึกไว้ จึงงดแสดงค่าของกรณีนี้และล้างส่วนหัวของกรณีปัจจุบัน งานวิจัยทั่วไปยังแสดงตามปกติ | ข้อมูลของกรณีไม่ตรงกับสเปกหรือชุดหลักฐานที่ปิดผนึกไว้อีกต่อไป จึงงดแสดงค่าของกรณีนี้และไม่แสดงหัวข้อกรณีปัจจุบัน ส่วนงานวิจัยทั่วไปยังแสดงตามปกติ |
| `rpIncompatibleBody` | ข้อมูลไม่ตรงกับที่รุ่นนี้ล็อกไว้ จึงไม่แสดงค่าใด | ข้อมูลไม่ตรงกับที่รุ่นนี้กำหนดไว้ จึงไม่แสดงค่าใด |
| `rpMissingOwner` | ยังไม่มี ผู้รับผิดชอบ: {owner} | ยังไม่มีค่า ผู้รับผิดชอบ: {owner} |
| `rpMissingNoOwner` | ยังไม่มี ไม่มีผู้รับผิดชอบที่บันทึกไว้ | ยังไม่มีค่า ไม่ได้บันทึกผู้รับผิดชอบ |
| `rpIdentity` | ตัวตนของสเปกและชุดหลักฐาน (SHA-256) | สเปกและชุดหลักฐาน (SHA-256) |
| `rpNoScope` | หลักฐานที่ไม่มีขอบเขตที่บันทึกไว้ | หลักฐานที่ไม่ได้บันทึกขอบเขตไว้ |
| `rpOwnerNone` | ไม่มีผู้รับผิดชอบที่บันทึกไว้ | ไม่มีผู้รับผิดชอบ (also shortens the Owner column) |
| `rpTraceMissing` | ไม่มีร่องรอยแหล่งข้อมูลหรือใบรับรอง | ไม่มีแหล่งข้อมูลหรือใบรับรอง |
| `rpCauseStale` | ข้อมูลผูกของกรณีไม่ตรงกับสเปกหรือชุดหลักฐานที่ปิดผนึกไว้ | การผูกข้อมูลของกรณีนี้ไม่ตรงกับสเปกหรือชุดหลักฐานที่ปิดผนึกไว้ |
| `rpCauseEngland` | ... แต่รายการนี้ไม่ได้ระบุขอบเขตดังกล่าว | ... แต่รายการนี้ไม่มีขอบเขตดังกล่าว (the required phrase is unchanged in both languages) |
| `rpCauseUnverified` | ... จึงงดแสดง | ... จึงงดแสดงที่นี่ |
| `rpTransformation` | การเปลี่ยนแปลงที่ทำ | การเปลี่ยนแปลง |
| `rpAuditTitle` | ตารางตรวจทานทุกรายการ | ตารางตรวจสอบทุกรายการ |
| `rpAuditMeta` | ป้าย รหัสสถานะเดิม และเหตุผลที่งดแสดง ตามที่ได้รับมา | ป้ายหลักฐาน รหัสสถานะเดิม และเหตุผลที่งดแสดงค่า ตามที่ได้รับมา |
| `rpColTrace` | ร่องรอย | แหล่งอ้างอิง |

Checked and kept: `rpWithheld` TH **งดแสดง** (two syllables, register matches the pane, and it now appears in the same words in the STALE notice and every reason), the eight closed label and status words (they are fixed by the plan table, so untouched), `rpRetrievedOn`/`rpSnapshotOn` (one pattern: พร้อมใช้เมื่อ / ดึงเมื่อ / สำเนาเมื่อ), and all EN strings.

New key: **`rpActionsTitle`** `{ en: "Next actions for this evidence", th: "สิ่งที่ต้องทำต่อกับหลักฐานชุดนี้" }`, used only by this pane instead of the shared `actionsTitle` (`Next actions` / `สิ่งที่ต้องทำต่อ`), whose heading line of two words (EN) and one segment (TH) broke the no-short-heading rule. Shared keys were not edited.

### Headings and captions

`text-wrap: balance` now covers every heading on the pane: `h1`, `.rp-panel h2, h3`, `.rp-sum h3`, and `.rp-state h2` (the five state headings were not covered before); `.panel-meta` inside a research panel gets `balance` too. Paragraphs keep `pretty` from the global rule. The actions panel gained the `rp-panel` class so its heading and meta line take those rules. No manual break, no uppercase and no letter-spacing was added to Thai. No em dash or middle dot appears in any UI string (grep over `app/src/**/*.svelte` and `i18n.ts`: no match).

### Audit table (A4 print and 390 px)

- `table-layout: fixed` with column widths 16 / 14 / 19 / 11 / 17 / 14 / 9 percent (item, label, value, status, original state, owner, trace). Value keeps a readable measure; Owner cannot be squeezed to a sliver by the auto layout.
- `overflow-wrap: break-word` on audit cells: the owner and label break at word and Thai word boundaries, and only break mid-word when the word alone cannot fit. The old `white-space: nowrap` on the headers was dropped, and `rp-nowrap` was removed from the state cell, so no cell can overflow into its neighbour.
- An original state code is emitted with `<wbr />` after each underscore, so `REVISED_HISTORY_DIAGNOSTIC` breaks as `REVISED_HISTORY_` / `DIAGNOSTIC` instead of mid-word, and `NOT_ESTIMABLE` still prints on one line.
- Print rules: `.rp-audit-panel .panel-body` padding `--s2`, cells `padding: 4px 6px` and `font-size: var(--t-xs)`, first and last cell padding 6 px. The old `.rp-audit td:nth-child(6) { white-space: nowrap }` was removed, because it was what forced the Owner column wide.
- 390 px (inside the existing `max-width: 640px` block): the research `.tablewrap` is shown again (the generic rule hides tables below 640 px), the header row is clipped but kept in the accessibility tree, and each row becomes a block whose cells are label-plus-value pairs driven by a new `data-th` on every cell. `td small` (the scope kind) sits in the value column.

### Colour and states

Amber is the only warm hue on the pane: `--amber` / `--amber-bg` / `--amber-line` appear on the two notices, `.tag-gap` (unverified and human-pending labels, the BLOCKED status and the withheld tag in a card) and `.rp-word-gap` (the withheld word in the audit table). No red, orange or brown is rendered anywhere on this route: the read-error state stays neutral, and `--red` is not used by any research rule. Green (`--green`) and blue (`--link`) appear only on the observed and model tags.

Icon and word, every state: fixture notice and STALE notice (`i-warn` + sentence); loading `i-check`, read error `i-warn`, unavailable `i-lock`, incompatible `i-warn`, empty edition `i-close` (these five `.state` headings had no icon before, and now sit in `.rp-state`); all five evidence labels and all three statuses carry their icon and word; a withheld value carries `i-warn` + Withheld in the card and, newly, in the audit table cell. Colour-free definition readouts (edition state in the meta line, missing header field, empty next actions, missing trace) keep their word only, as they carry no hue.

### Evidence

| Check | Result |
| --- | --- |
| `npm run check` (svelte-check) | 0 errors, 0 warnings. |
| `npm run build` | PASS, 1.12 s. |
| Strings | No em dash, middle dot or en dash in any UI string; the eight closed words and both England phrases unchanged; EN parity kept for every changed TH string. |
| Tests | None written, per the card. `app/e2e/research/**` stays with MW-RP-TEST. |

Not run here: bounding-box measurement with the real fonts at A4 and 390 px, print PDF inspection, axe, and the fixture journey in a browser. Column widths were derived from the fixture and `research-v1` field IDs and state codes, not measured; MW-RP-TEST should confirm no clipped row and no overflow under the existing rules.

## Planner review of the Polisher pass

`rpExposure` was corrected by the main planner. The field carries the data-exposure category of the evidence (DEVELOPMENT, SIMULATION, SYNTHETIC_CONTROLS, UNSCORED_CENSUS and so on, from the research exposure ledger), not drug exposure. English is now "Data exposure" and Thai "สถานะการเปิดดูข้อมูล".

## Developer (DeepSeek V4.1 Flash)

**3 December 2026 | card MW-RP-UI, developer pass | Worked in place, no Git writes, no test file written.**

### Changes

| File | Change |
| --- | --- |
| `app/src/components/research/Research.svelte` | Imports `RESEARCH_EDITION_AS_OF` from `lib/backend.ts` beside the `Backend` type. The reader path now reads at `asOf: RESEARCH_EDITION_AS_OF` with the installed base `summary.manifest_sha256`, not the G2 `summary.cutoff`. Adds `caseBinding()`, which asks `Backend.dossier({ caseId: id })` for the shared spec `sourceBinding` and returns it, or null for a missing or non-case id or any error. The read passes that binding; general research keeps `binding: null`. The meta line "Evidence as of" now shows `RESEARCH_EDITION_AS_OF`. The `?fixture=` path and the absent-reader fallback are unchanged, so real data is the default and the fictional examples load only for review or tests. |

No other file was edited. `app/src/lib/state.svelte.ts` and `app/src/lib/i18n.ts` needed no change, because the existing header panel already renders the case binding and no new UI string was required.

### What this does

1. The read is at the research edition date (`2026-12-03`), so the general S3, S5, S6, S7 and S7b scopes are included and shown as the edition returns them. No statistic, chip count or score was added.
2. A case selection (WF005) supplies its verified `sourceBinding` from the shared workflow spec, so the reader returns the case scopes beside the general ones and sets `bindingState: "current"`. The header panel then shows the case binding (case id, spec id and version, spec SHA-256, packet SHA-256). A non-case id, or a case the workflow does not know, keeps `binding: null` and stays general.
3. General evidence stays separate from case evidence: the reader skips case scopes when the binding is null, and the pane titles each group "General evidence: ..." or "Case evidence: ...".
4. A STALE response is unchanged: the reader withholds the case values and returns no header, and the pane shows the STALE notice with the current case header absent.
5. The England forecast guard is unchanged: a forecast field whose scope names England renders only when the scope text carries both "current release" and "community dispensing", with the qualifier line.

### Evidence

| Check | Result |
| --- | --- |
| `npm run check` (svelte-check) | 0 errors, 0 warnings. |
| `npm run build` | PASS, 197 modules transformed, about 1.2 s. |
| Strings | No UI string changed, so no em dash, middle dot or short heading line was introduced. |

Not run here: the real staged edition in a browser, the WF005 case journey, the absent, tampered and stale controls, and the Tauri build.

### What MW-RP-TEST should check

1. Real edition: with `data-pack/research/editions/research-v1` staged, `#/drug/<id>/research` shows the general S3, S5, S6, S7 and S7b fields with the edition's verbatim values, units and original state codes, and the meta line reads "Evidence as of" 2026-12-03.
2. Case selection: `#/drug/WF005/research` shows the case evidence groups beside the general ones with `bindingState` current, and the header panel carries the case binding (case id, spec id and version, spec SHA-256, packet SHA-256). A non-case id shows general evidence only and no case header.
3. Separation: case fields appear only with a case binding; general fields appear in both modes.
4. STALE: a tampered case binding shows the STALE notice, no current case header, and case values withheld with the reader's reason, while general groups keep their values.
5. England guard: the S3 forecast fields render only with the "current-release, England community dispensing" qualifier line; a forecast scope missing either phrase is withheld.
6. Fixtures: `?fixture=current` and `?fixture=stale` still load the fictional examples; without the parameter the real reader is used.
