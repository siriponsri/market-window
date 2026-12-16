# MW-O1 integration and GLM retry request

Base `38f02a3` on `product/ui-design-rules`. The three GLM candidates were applied with the existing CRLF working-tree endings. There were no source integration fixes. The candidate adds the 24-month decision and case identity disclosure and removes the empty actions panel. The existing registered-model journey now scopes its original assertions to the matching disclosure because Overview has two `details.more` elements. There were no existing UNII or alias assertions to move.

## GLM retry request

Revise the O1 candidates within `Dossier.svelte`, `Facts.svelte` and `i18n.ts`.

1. **Forecast details requires a native disclosure.** At `/#/drug/FICTIONAL%20SAMPLE%201`, `Facts.svelte` renders “Forecast details” as an H2 and both horizon estimates and queue ranks are present without opening anything. Place the existing forecast rows and method references inside a default-closed `details` with a uniquely labelled `summary` in both languages. Keep the separate “How the model was tested” summary operable by keyboard and retain its four exact registered values and three links. Keep the decision source buttons [3] and [4] reachable with both disclosures closed. Preserve the exact horizon IDs, values, ranks, budget states, source identities and focus return. Keep the case identity disclosure, including UNII, aliases, release, baseline applications and name citation.
2. **Clarify the decision copy.** The default 390 and 1366 captures show “Rank 1 of 5 1 of 5 entries fit the budget” as one run of text. Render rank and budget capacity as separate phrases or labelled lines, with sensible reading order. In Thai, preserve the meaning of *final* in the 24-month US approval endpoint. Keep Thai demand unknown and the single-drug validation limit readable while forecast details are closed. Use existing values and localization keys where their semantics match.
3. **Return updated copies of the same three files and a change note.** Leave the primary date interaction, timeline layout, and shared CSS and responsive hierarchy to O2. The 390 px Thai captures show the inherited Launch window lead splitting `เป้าหมาย` and the date control extending below the usable first viewport. The 1366 and 1920 captures show the case H1 dominating the decision heading and the scope at 13 px (EN) or 13.8125 px (TH). Carry these observations to O2's layout and typography checks.

Acceptance uses the existing fixture, the Track A pack admitted by the app, and the asymmetric fictional test case for verifying horizon bindings. The latter maintains test-local hashes, ranks and queue slot consistency. Keep the existing source 3 keyboard path and original registered values green. Verify the decision region clears the footer on first arrival and the bilingual copy uses clean phrase breaks without separator glyphs.

## Render evidence

The isolated production preview staged the committed fictional pack. All 12 native first viewports were captured and visually inspected at 390 × 844, 1366 × 768 and 1920 × 1080, in English and Thai with light and dark themes. The browser measured 295 px of minimum clearance between the decision region and the footer across the 12 states. The captures, geometry, gate logs and exit files are under `local-data/ui-audit/mw-o1/`. Layout checks used desktop headless Chromium. Other browser engines, physical touch hardware, screen readers and Tauri were not run.

## Gate results

| Gate | Status | Raw exit | Pass | Fail | Skip |
|---|---|---:|---:|---:|---:|
| `npm run check` with final tests | PASS | 0 | 1 | 0 | 0 |
| `npm test` | PASS | 0 | 284 | 0 | 19 |
| Full `npm run e2e` | FAIL | 1 | 210 | 2 | 9 |
| Overview-only Playwright rerun with final tests and the admitted Track A pack | FAIL | 1 | 17 | 1 | 0 |
| MW-PW01 first Tab arrival | PASS | 0 | 18 | 0 | 0 |
| MW-PW01 Scout wrapping | PASS | 0 | 24 | 0 | 0 |
| MW-PW01 Studio comparison | PASS | 0 | 6 | 0 | 0 |
| Native viewport capture | PASS | 0 | 12 | 0 | 0 |

Svelte reported zero errors and zero warnings. Fresh fixture staging and the production build both exited 0. The full Playwright run used one worker and one isolated loopback production preview. The existing fixture-dependent and opt-in capture skips account for seven. The two Track A checks skipped in that run and passed in the Overview-only rerun. The three MW-PW01 probes share one process exit code. The original source 3 keyboard journeys, registered-model assertions, and WF005 print checks passed in the full run.

The full run's two failures were the missing forecast disclosure and a test setup error: the asymmetric fixture's modified manifest had yet to be admitted in the test page. The test now substitutes only the fictional fixture's pin for that page and retains the normal reader's data checks. An initial scoped rerun then hit Playwright's JSON import-attribute requirement. The final test reads the pins JSON as text and parses it. On the same preview the final rerun passed exact horizon estimates, ranks and citation identities, all three budget states, English and Thai fictional and Track A status, case disclosure keyboard interaction, drawer focus and status retention, footer placement, banned class and separator checks, and the decision-region short-line helper. The only failure was the absent native forecast disclosure.

The full fixture suite log is `local-data/ui-audit/mw-o1/playwright.log`. The final Overview log is `local-data/ui-audit/mw-o1/overview-final.log`. The MW-PW01 counts and geometry are in `probes.log` and `probe-o1.json` in that folder. No commit was made. HEAD is `38f02a3`.

## MW-O1-INT2 retry acceptance

PASS on `product/ui-design-rules` from base `38f02a3`. Applied all three GLM retry files with CRLF working-tree endings and verified their normalized contents against the delivered copies. The journey opens the new forecast disclosure before reading the existing bilingual estimates. The Overview spec checks the default-closed state, Enter and Space, focus retention, separate rank and budget capacity lines, the visible single-drug validation limit, and the full Thai endpoint with “ขั้นสุดท้าย”. It retains the exact independent horizon estimates, ranks, budget states and source identities.

The browser gates shared one fresh loopback Vite production preview with an isolated build and the committed fictional pack. The Overview run supplied the admitted named Track A 1.1.0 members only for the two named-pack tests. The manifest matched app pin `1d805449d78fb10eef478d269bd50ec0b5f73ef38f02df88fc769b11fc1f688a`, and both named-pack tests passed. The full suite's nine skips comprise six named-pack-dependent tests, two Track A Overview tests, and the opt-in baseline capture.

| Gate | Status | Raw exit | Pass | Fail | Skip |
|---|---|---:|---:|---:|---:|
| Fixture stage and production build | PASS | 0, 0 | 2 | 0 | 0 |
| `npm run check` | PASS | 0 | 1 | 0 | 0 |
| `npm test` | PASS | 0 | 284 | 0 | 19 |
| Full `npm run e2e` | PASS | 0 | 214 | 0 | 9 |
| Overview spec with admitted Track A pack | PASS | 0 | 20 | 0 | 0 |
| MW-PW01 first Tab arrival | PASS | 0 | 18 | 0 | 0 |
| MW-PW01 Scout wrapping | PASS | 0 | 24 | 0 | 0 |
| MW-PW01 Studio comparison | PASS | 0 | 6 | 0 | 0 |
| Overview viewport captures | PASS | 0 | 12 | 0 | 0 |

Svelte reported zero errors and zero warnings. The three MW-PW01 counts share the probe process exit. Raw logs, exit files, Playwright JSON, probe JSON and capture geometry are in Git-ignored `local-data/ui-audit/mw-o1b/`. See [the retry screenshot note](../design/ui-audit/MW-O1B-CAPTURES.md) for the four confirmed O2 carry-overs. No push was performed.
