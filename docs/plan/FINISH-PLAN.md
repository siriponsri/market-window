# Finish line for Market Window v1

24 December 2026. The owner asked for the product work to run in parallel until it is finished. This page fixes what "finished" means, so that the work can stop. It compares [PRD v2](../prd/PRD-v2.md) with the repository at `b180858`. All steps are free of cost. Releases follow D134.

## Work to finish

| Card | Result | Done when |
|---|---|---|
| F1 Regulatory records | FDA product-specific guidances and more Singapore registrations for the pack's drugs. Today the page has data for 76 of 651 drugs. | Rows trace to a captured file and line. Rights are recorded. Both readers agree. |
| F2 Study refresh | One command captures the current ClinicalTrials.gov data, rebuilds the study file and reports what changed. | A second run on the same capture gives the same bytes. A failed or partial capture changes nothing. |
| F3 MCP connector | The connector reads the real pack and also returns the prepared evidence of each page. | Its tests pass on the sample and the real pack. Two command-line clients complete a real call. |
| F4 PDF documents | Dossier, FTO evidence pack and portfolio report with real data, in Thai and English, downloadable from the app. | Same facts as the screen. veraPDF passes PDF/A-2u and PDF/UA-1. Pages reviewed by eye. |
| F5 Windows app | An installer built from the released code and data. | The packaged app starts on this PC and shows the same data as the web app. |
| F6 Budgets | Speed and accessibility measured against PRD section 9. | Every budget has a number, or a recorded reason why it was not measured. |
| F7 Wording and manual | No raw source codes on the pages. The manual covers the new pages and downloads. | Checked in both languages at 1440 and 390 px. |

F1 to F4 run in parallel. F5 to F7 follow, because they use their results. The Main integrates, runs the full browser suites and releases.

The hand-off letter and the investment proposal contain what the user types. They stay in the browser and are not part of the downloadable files.

## Not part of the finish line

These need the owner, another person or equipment that is not available:

- code signing and store accounts
- macOS build and test
- installation test on a clean second computer
- G8 demo clip, which needs a spend approval
- Thai copy review by an independent Thai reader, and manual screen-reader tests by a person
- user study
- keyed Thai e-GP award data in the pack, until exact reuse terms are confirmed (D53)
- the forecast's scientific limits: a new model is research and not a product task

## Status

| Card | Status |
|---|---|
| F1 | done, `bf402b8`: 333 of 651 drugs |
| F2 | done, `082ac23`: `data-pack/g3/c/refresh_studies.py` |
| F3 | done, `2daee5e`: [connector guide](../../connect/mcp/README.md) |
| F4 | done and live: [receipt](../receipts/MW-F4-DOCS.md) |
| F5 | done on this PC: [receipt](../receipts/MW-F5-WINDOWS.md) |
| F6 | done: [results](../evidence/BUDGETS-RESULTS.md). All speed budgets pass. Accessibility passes after one fix. |
| F7 | done and live, `1b3f171`, `3c9621c` |

All cards closed on 25 December 2026. The list above under "Not part of the finish line" is still open.
