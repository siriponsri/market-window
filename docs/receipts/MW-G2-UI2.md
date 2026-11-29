# MW-G2-UI2 | Names, historical replay screens and M3 wording (UI part)

29 November 2026. Product Owner (Claude Sonnet 5.5, medium). Scope was narrowed mid-card by owner decision D51: Claude owns the UI only, and the readers, Rust, pins, tests, installer and linker warning belong to MW-G2-BE (Codex). No git command, test suite, installer build or desktop launch was run here.

## Decision

**PASS for the UI part, with two integration items below.** The screens were written against [contract.ts](../../app/src/lib/contract.ts) and the Codex readers already on disk (`commandViews.ts`, `backend.ts`). `npm run check` reports 0 errors and 0 warnings. One headless look (screenshots only) at the search, dossier, replay list, case before and after reveal, and the Thai case at 390 px found no console error and no layout fault.

## What changed (UI only)

- **Names.** `Start.svelte` and `Dossier.svelte` show `display_name` (fallback to roster components), keep UNII visible, show "Matched on: <alias>" when only a registry synonym matched, list up to five aliases with the remaining count and a name source citation button. Search label, hint and lede were reworded (all 651 now have names).
- **Historical replay.** New `Replay.svelte` (list) and `ReplayCase.svelte`. Routes `#/replay` and `#/replay/<id>`, and a top bar entry "Historical replay" (Thai: เล่นซ้ำย้อนหลัง). The case shows archived Orange Book products and one listed patent with citations 1 and 2, a banner "Historical replay of real public data as of 1 Jan 2014. No samples and no fictional records.", then a decision (radio: Send to FTO review, Not now). The Reveal button stays disabled until a choice is made and calls `replayReveal` only on press. The outcome (class, development rank against 108 slots, first final ANDA date or the bounded "none observed" sentence, the user's choice, a development-only caveat, later sources 3 and 4) renders in its own panel with focus moved to its heading. "Hide the outcome again" and leaving the view clear it. The reveal is never cached by the UI.
- **Before reveal.** The default view renders no window end date, no retrieval date (the drawer hides any date after the as-of date), no class or rank, and the footer on replay routes carries no 2026 date. Print CSS hides chrome and adds a print note: "Outcome not revealed" or "This page contains a revealed historical outcome". The title is `<drug> | Historical replay | Market Window` before and after. No `title` attributes are used.
- **Wording decision.** Key figures read "Model estimate (M3)" with "Calibrated score for first final US generic approval within {m} months. Not validated for a single drug; prospective outcomes pending." and a Thai translation. The word "chance" is gone from the UI, including the "How the model was tested" text. The test id `chance-{m}` became `estimate-{m}`. Queue position and review-budget rows are unchanged.
- **Drawer.** Gains a "Source title" row (for example "US FDA Orange Book, archived edition") and hides dates after the as-of date for replay default citations.
- **i18n.** About 70 new bilingual strings. No em dashes or middle dots.

## Reader interface the UI relies on

`Backend.replayCases()`, `replayCase(id)`, `replayReveal(id)`; `SearchHit.display_name` and `matched_alias`; `DossierView.drug.display_name`, `aliases`, `alias_total`, `name_cite`; replay views as in `contract.ts` (`ReplaySummary.as_of` and `window_months`, `ReplayRevealView.window_end`, citations 1 and 2 without `retrieved_on`, reveal citations numbered 3 and 4). All of these already exist in the Codex code.

## Items for the planner and MW-G2-BE

1. **Test selectors changed or assumed.** `e2e/replay.spec.ts` clicks `replay-reveal` without choosing a decision, but the brief says the user decides first, so the button is disabled until `replay-decide-fto` or `replay-decide-later` is checked. The spec needs one `check()` before the click (or the planner may relax the rule). `journey.spec.ts` must use the new labels ("Drug name, synonym or UNII") and `estimate-` ids.
2. **Date rule is stricter than the reveal audit.** I interpreted "no later date" literally: the 24 month window end (1 Jan 2016) is a reveal-only item and appears only in the outcome panel.

## Not run

Everything beyond `npm run check` and the screenshots: vitest, Rust, parity, Playwright suites, axe and overflow at 1440, 1280 and 390 px, the keyboard journeys, the NSIS rebuild and the linker warning. These are MW-G2-BE items, so the G2 exit checklist is theirs; this card marks nothing PASS beyond the UI behaviour above.

## Next action

The planner runs `npx playwright test` after MW-G2-BE lands, fixes item 1, and reviews `app/src/components/Replay*.svelte`, `app/src/lib/i18n.ts`, `app/src/lib/contract.ts`, `app/src/lib/state.svelte.ts`, `app/src/app.css`. Screenshots are in the task scratch folder, not the repository.
