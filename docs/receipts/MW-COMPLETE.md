# MW-COMPLETE: completion plan C1 to C6

Date: 26 December 2026. Status: PASS for the six cards. Items that need the owner or other people are open and listed at the end.

## What is live

Site version `9763027c-5e13-4f66-9255-683a6d5b9f16`, build `build-BaKjyp`, app code `2697029`, prepared evidence `28410e34…`, PDF set `full4`. Deployed on 26 December 2026, about 02:41 Bangkok time. The API Worker did not change.

| Card | What a reader can do now | Commit |
|---|---|---|
| C1 | Verify, lock, flag, reopen and sign off a patent row. The record keeps the reviewer's name, the clock time and the reason. | `4fff189` |
| C2 | Print or save an FTO review record, a hand-off letter, an investment proposal and a portfolio report. | `7060944`, `2697029` |
| C3 | Save the work to one `.mwpack` file and open it on another device, with undo. | `7bc1d3e` |
| C4 | The assistant key stays in memory only. | `f7e05e6` |
| C5 | No change. See below. | none |
| C6 | Read first FDA approvals (649 drugs) and community dispensing in England (97 drugs). | `e8676c8` |

Drugs with data, of 651: Competitor 650, Regulatory 650 (was 333), Scientific 583, Patent 391, FTO 373, Market 347 (was 332).

**C5 gave no gain.** Fifteen interleaved trials each: committed code had a median of 2,008 ms, and loading the pack files earlier had 2,004 ms. The change was taken out.

## Checks

| Check | Code | Result |
|---|---|---|
| Browser suite, real pack | `f36a1b6` | 373 passed, 41 skipped, 0 failed |
| Browser tests of the market packs, modules and FTO review, real pack | `2937b8a` | 15 passed |
| Browser suite, sample pack | `f36a1b6` | 325 passed, 74 skipped, 9 failed. All nine tests use a drug that the sample does not hold. They now skip on the sample and pass on the real pack. The full sample suite was not repeated. |
| Working documents and work file, real pack | `2697029` | 12 passed |
| App unit tests, svelte-check | `2697029` | 610 passed, 8 skipped; 0 errors |
| Rust, parity, data Python, connector, Worker, landing, manual | `7cd1ff7` | 84 passed; lanes b and c equal; 62 passed and 3 skipped; 7 passed and 1 skipped; 120 passed; 30 passed; 18 of 18 |
| Public-site smoke test | `2697029` | passed |
| Live site, 100 page views, both languages, 1440 and 390 px | `2697029` | no error, no sideways scroll, 36 PDF downloads equal to the checked files |
| axe on the six working-document and work-file pages, live | `2697029` | 72 views, no violation |

PDFs: [MW-F4-DOCS](MW-F4-DOCS.md). Windows: [MW-F5-WINDOWS](MW-F5-WINDOWS.md). Speed and accessibility: [results](../evidence/BUDGETS-RESULTS.md).

## Faults found late

- Letters and backup files used the UTC date, so a file made before 07:00 in Thailand carried the day before. Fixed in `f36a1b6`.
- The first release of 26 December (`93c7ea3d`, 02:13 to 02:41) printed the edition of the fictional examples, `mw-g3-a-fixture/1`, on investment proposals and portfolio reports. They rest on the drug release, and now print `track-a-20261127`. Fixed in `2697029`, with a browser test. The numbers in the documents were not affected.

## Known limits

- An occasional first load is slow: 1 of 40 trials took longer than 3 s. The cause was not studied.
- In the live axe run one page had not finished loading after 2.5 s. The same page passed three times with a longer wait.
- The unit "tablet" is not translated in the Thai investment proposal.
- The quarterly chart scrolls sideways inside its frame and opens at the oldest quarter.
- A single table row can move to the next page of a PDF.
- The prepared PDFs hold the data of this release. Render them again after a data refresh.
- The study data must be refreshed regularly. `data-pack/g3/c/refresh_studies.py --check` fails after 30 days.
- CMS Part B and Part D refused access and were dropped.

## Needs the owner or other people

Code signing and store accounts, macOS build and test, a clean second PC, the demo clip (spend approval), an independent Thai reader, a screen-reader test by a person, a user study, review by counsel and Thai officials, e-GP award data until the terms are confirmed, and any new forecast model or paid route.
