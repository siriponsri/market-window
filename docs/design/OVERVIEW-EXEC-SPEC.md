# Executive Overview specification

MW-OVR-SPEC | Design handoff | Baseline `product/ui-design-rules` at `241d1903`

Read the [app-wide owner-rules audit](UI-AUDIT-OWNER-RULES.md) first. The [implementation plan](UI-OWNER-RULES-BATCH-PLAN.md) assigns the GLM work and Codex checks. Overview is the first screen **inside a dossier** at `#/drug/<id>`. Start at `#/` remains the search and queue entry point.

## 1. Current Overview

The fresh Chromium baseline uses FICTIONAL SAMPLE 1, no launch target, both languages and themes. Local captures are under `local-data/ui-audit/mw-ovr/retry/`. Each state has `overview-<en|th>-<light|dark>-<width>-fold.png` and a corresponding `-full.png`. Measurements come from [metrics.json](../../local-data/ui-audit/mw-ovr/retry/metrics.json).

| Viewport | EN / TH Key figures heading top | EN / TH usable bottom above fixed footer |
|---|---:|---:|
| 390 × 844 | 1010 / 1131 px | 765 / 755 px |
| 1366 × 768 | 790 / 844 px | 731 / 728 px |
| 1920 × 1080 | 790 / 844 px | 1043 / 1040 px |

- At 390 and 1366 in both languages the estimate and queue rank are below the usable first viewport. The decision appears as a small “Inside budget” label among provenance text. At 1920 the EN viewport reveals both estimate rows, but queue rank is lower. In TH only the first estimate row is fully presented above the footer. See [EN light 1366](../../local-data/ui-audit/mw-ovr/retry/overview-en-light-1366-fold.png), [TH dark 390](../../local-data/ui-audit/mw-ovr/retry/overview-th-dark-390-fold.png) and [TH dark 1920](../../local-data/ui-audit/mw-ovr/retry/overview-th-dark-1920-fold.png).
- Forecast date and “Not set” have the same visual weight. A long introduction and timeline precede the finding. The equally framed “Next actions” panel displays an empty-state explanation while the usable date field sits in another panel. The date input falls behind the footer in the default Thai 390 viewport. This fails owner §§3–4 and 7 and Taste's hierarchy and one-main-action checks.
- The metadata wraps into short fragments on mobile. In the Thai 390 lead, `ป้อนเป้า` ends one line and `หมายเปิดตลาด` starts the next. The Thai 1920 estimate separates `12` from `เดือน`. Decision-bearing labels and caveats are treated as 13 px EN metadata. Filled Model output labels and the target-state lozenge compete for attention. See `Dossier.svelte:54–79`, `Facts.svelte:19–53`, `app.css:108–125,147–148,169–176`. Owner §§1, 6 and 9 apply.
- Preserve the ruled facts treatment, actual date scope, hatching, labelled data status, exact citations with drawer focus return, and persistent counsel disclaimer. Keep Research and Evidence locator accessible as distinct destinations.

## 2. Target hierarchy

**Focal element: the 24-month review-queue decision.** Use a neutral-ink heading and one flat, ruled decision region. The queue budget determines the heading (inside, tied at boundary, outside). The same existing 24-month row supplies rank, roster size, and the calibrated M3 estimate. Present the latter as an estimate of first final US generic approval within 24 months. Keep the current rounding and case data. The fictional default illustrates “Inside review budget” with rank 1 of 5 and a 20.0% model estimate. The 12-month result retains its own value, ranking, budget, and citation.

- **1366 × 768.** Retain shell and rail. Above the legal footer show the drug identity, plain-language dataset status, and one aligned decision region. Use approximately 7/5 columns within it. Decision and finding are on the left. The supported-through date, US scope, Thai demand unknown and lack of single-drug validation sit with the date action on the right. Put provenance and detail summaries below. The drug name is a contextual H1, the decision an H2 with dominant visual weight. Use the existing body, display/figure, divider and link tokens.
- **390 × 844.** Retain nav and footer. Read top to bottom in one column with 16 px gutters: case name, data status, queue decision and rank, 24-month estimate with scope, short material limitations and supported-through date, then the labelled date input and its comparison status. Default TH and EN must fit above the actual footer. For long names, zoom or longer error messages, allow natural vertical scroll and keep text and controls clear of the footer. Keep decision, finding and action together in DOM order. Use one accent for the focal region or its interaction, with semantic warning colour paired with words.
- **Keep in view.** Track A “Frozen forecast, outcomes pending” or fictional replay status. Give the entered target, outside-span duration and before-origin or invalid result readable text beside the date input. Show explicit gaps and unknowns while disclosures are closed. Keep the fixed counsel and data footer.
- **Move down and disclose.** Place the detailed timeline and text-equivalent dates below the first-view decision, with an accessible summary. Default closed with no target. An accepted target opens the timeline on entry or edit without moving focus. The analyst can close it while retaining the inline status. Under forecast details, give the existing 12- and 24-month rows, model method, original model card, release and registration links. Under case identity, give cutoff, release ID/version, identifiers, baseline applications, aliases and name source. Use labelled rows in place of the old metadata line. Preserve the separate “How the model was tested” summary and exact registered values. Replace the placeholder actions card with the existing date field, the single primary action. Keep “Clear” secondary and adjacent when applicable.

## 3. Interaction and navigation

1. Use native `details` and `summary`, unique labels, and same-page expansion. Enter and Space toggle a focused summary. Tab enters expanded content in reading order. Keep a small plain-text sources row in the decision region with existing 12- and 24-month citation buttons and exact source identity. The citation drawer keeps its current focus model and Escape/Close restore the invoking button at the same reading position. Keep case, target, locale, theme and open details throughout. Preserve the existing keyboard-only path to source 3.
2. The date input remains a native locally handled field and uses the existing ISO target query and date formatter. Entering, clearing or correcting it preserves the dataset and does not reload the dossier. Keep the five existing conditions and their meanings: unset, invalid, on/before origin, inside (including last supported date), and gap. Announce meaningful validation or comparison changes politely and keep focus in the input. Inside means inside the forecast span. A gap draws the existing hatch and gives duration in text. The target is entered by the user.
3. Under **Evidence and assumptions**, show three ordinary links in order. **Forecast** opens the same dossier's `market` route, which already hosts the forecast. The link label should identify both (“Forecast in Market”). The UK demand view and the US approval score are separate evidence. **Patent** opens `patent` for the same dossier and **FTO evidence** opens `fto` for the same dossier. Use `drugHash(id, module, target)`. Preserve existing available, partial, unavailable and incompatible views including source controls where available. Keep Evidence locator in the rail for claim/quote research. Never silently send the user to a different case, edition or locator source.
4. On intentional drill-down, focus the loaded destination heading or main fallback once. Browser Back and the normal same-dossier return link restore the target, open disclosures, reading position and triggering link. Reuse the existing hash navigation. Capture transient return context only for the activated Overview entry, keyed to the dossier and history entry, and restore after the destination DOM is ready. Clear stale context on changes of dossier or a fresh direct entry. Keep destination filters intact on language/theme changes and source drawer close. If a same-entry Forward restoration of an existing destination filter requires component work, preserve it in the affected destination's batch and record any deeper filter state still blocked. Handle browser Back/Forward without double scrolling. Keep Tab and Shift+Tab order logical and check the first arrival clears the fixed footer with no corrective scroll.
5. Baseline boundary: rail links already keep `target`. The three destinations' inline dossier links drop it. The current hash router has no explicit Overview disclosure or focus restoration. The plan includes both gaps. Patent/FTO from the default staged pack display an incompatible notice. A compatible local public pack is necessary for the loaded evidence acceptance path.

## 4. TH and EN copy

| Role | EN | TH |
|---|---|---|
| Decision status examples | Inside review budget / Tied at budget cutoff / Outside review budget | อยู่ในงบตรวจ / เสมอกันที่เส้นตัดงบ / อยู่นอกงบตรวจ |
| Finding label | 24-month model estimate | ค่าประมาณใน 24 เดือน |
| Practical constraint | Thai demand unknown | ยังไม่ทราบความต้องการยาในไทย |
| User action | Launch target date | วันเป้าหมายเปิดตลาด |
| Detail | Forecast details | รายละเอียดพยากรณ์ |
| Evidence navigation | Forecast in Market / Patent / FTO evidence | พยากรณ์ในหน้าตลาด / สิทธิบัตร / หลักฐาน FTO |

Each slash in the table separates editorial alternatives. UI shows one item per control or line. Localize via `i18n.ts`, keeping literal source IDs and official names in their source language with suitable `lang`. Keep labels short, date/number plus unit together, and Thai compounds such as `เป้าหมาย` intact. Set 16 px minimum for decision text, warnings, actions and substantive detail, using the established small token only for genuinely ancillary identifiers or references. Leave Thai tracking at zero. Use explicit phrase boundaries when balanced wrapping is necessary. The final line is at least 40% of the widest line and may not consist of a lone word, number or English token. Avoid middle dots, bullets, em/en dashes and double hyphens as text separators. Use punctuation, a new line or layout. Translate technical states for primary reading and retain verbatim codes in source detail.

## 5. Overview implementation batches

Use the exact write sets, regression specs, new Codex checks and risks in [Priority 0](UI-OWNER-RULES-BATCH-PLAN.md#priority-0-restore-first-view-decisions-and-legible-output). O1 owns decision and disclosures, O2 owns the visible date comparison and shared CSS, O3 owns drill-down and history, and O4 owns the inline return paths. P1 covers print parity. Follow the shared app.css ownership and sequencing recorded there.

## 6. Boundaries

No new metrics, forecast calculation, claims, estimates, evidence, model logic, routing scheme, publication or legal conclusions. Queue priority supports review. It implies neither approval nor a launch recommendation. Keep FICTIONAL SAMPLE cases, synthetic edition and forecast, synthetic locator example, and illustrative Studio inputs/outputs visibly labelled where they appear. User-entered targets and computed gaps are comparisons, with no model recalculation. Real NHSBSA SCMD observations, modelled SCMD scenarios, FiNE-Patents TRAIN evidence and aggregate Research results retain their respective scope and provenance. Keep unsupported Thai demand, absent or incompatible evidence, and pending prospective outcomes explicit.

**Delivery evidence.** Production build and Chromium render passed on the stated baseline. All 12 Overview first viewports were visually inspected, with representative full pages. No candidate UI, cross-browser, assistive-technology or full regression acceptance was run for this specification. The implementation acceptance is in the [batch plan](UI-OWNER-RULES-BATCH-PLAN.md).
