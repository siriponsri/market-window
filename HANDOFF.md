# Market Window handoff

## 31 December 2026, public product source

Start with the [README](README.md) and the [release checks](docs/receipts/MW-PRODUCT-RELEASE.md). The public app, guide and tour use the existing workers.dev site. Local development starts with the five-medicine fictional pack. Review [source and asset terms](THIRD_PARTY_NOTICES.md) before redistributing data.

## 26 December 2026: completion plan closed and live

Live as site version `9763027c-5e13-4f66-9255-683a6d5b9f16`, build `build-BaKjyp`, app code at commit `2697029`, PDF set `full4`. Roll back to `45d60ab7-08b6-41a7-8676-f1875540aaed` (build `build-7MMvPW`, before the completion plan). Do not roll back to `93c7ea3d`: it prints a wrong edition name on two documents. The API Worker did not change.

All six cards of the [completion plan](docs/plan/COMPLETE-PLAN.md) are closed. What was built, every check and the known limits are in the [completion receipt](docs/receipts/MW-COMPLETE.md).

- **New for readers:** a review record with names and times on the FTO page, four working documents to print, one file to back up and move work, first FDA approvals and England dispensing. The manual has step 7 for the work file.
- **Coverage of 651 drugs:** Competitor 650, Regulatory 650, Scientific 583, Patent 391, FTO 373, Market 347.
- **PDFs:** 2,092 files rendered again for the new data, all checks passed.
- **Windows installer:** `local-data/release/Market Window_0.1.0_x64-setup.exe` (not in Git), SHA-256 `0807ad1e3b76e6d6219aa6e4a2682e24b80e21dd55d4966ec75c97735a8bfc6a`. Unsigned, tested on the build PC only.
- **C5:** loading files earlier gave no gain and was taken out. The speed budgets pass without it.

No software card is open. What remains needs the owner or other people: code signing and store accounts, macOS, a clean second PC, the demo clip, an independent Thai reader, a screen-reader test by a person, a user study, counsel and Thai officials, and e-GP award data (D53).

Regular duties:

- Check the age of the study data: `py -3.12 data-pack/g3/c/refresh_studies.py --check` fails after 30 days (extract of 22 December 2026). After a refresh, export and render the PDFs again.
- The Monitor's OpenRouter key expires on 21 January 2027. The live AI cap is USD 3 for its lifetime. To stop the spending, remove `MONITOR_PAID_RUNS_ENABLED` from `worker/wrangler.toml` and deploy the Worker.

Build and release (`MW_FULL_PACK_DIR` names the Track A pack):

```bash
node tools/public-site/build.mjs --documents local-data/documents/full4
node tools/public-site/smoke.mjs local-data/public-site/<build>
# from app/
node ../worker/node_modules/wrangler/bin/wrangler.js deploy --assets ../local-data/public-site/<build>
```

Real-pack browser suite: set `MW_E2E_FULL=1 MW_E2E_G3C=1 MW_E2E_PDF_TEXT=1`, and give each run its own `MW_E2E_PORT`, `MW_WEB_OUT_DIR` and `MW_E2E_OUTPUT_DIR`. Cargo is in `/c/Users/User/.cargo/bin`.

## 25 December 2026, night: finish line reached, PDFs live, Windows installer built

Live as site version `45d60ab7-08b6-41a7-8676-f1875540aaed`, build `build-7MMvPW`, app code at commit `dded596`. Roll back to `f1dd716b-5c5f-437b-bb26-9ab4ce1c56fe` (same content, before the colour fix) or `2eacf495-4b57-4c12-a0ca-72dd1c0a6b65` (before the PDFs). The API Worker did not change. All seven cards of the [finish plan](docs/plan/FINISH-PLAN.md) are closed.

- **PDFs:** 2,092 prepared files in Thai and English: dossier, FTO evidence pack and portfolio report. Every file passes PDF/A-2u, PDF/UA-1 and the margin check, and an independent checker found no wrong cell. [Receipt](docs/receipts/MW-F4-DOCS.md).
- **Regulatory** has data for 333 of 651 drugs (was 76). Others: Market 332, Competitor 650, Scientific 583, Patent 391, FTO 373.
- **Study refresh:** `data-pack/g3/c/refresh_studies.py`. `--check` prints the age of the data and fails after 30 days. A refresh changes nothing until `--apply`.
- **Connector:** `connect/mcp` serves the prepared evidence of each page. Checked from Claude Code and Codex CLI. [Guide](connect/mcp/README.md).
- **Windows installer:** `local-data/release/Market Window_0.1.0_x64-setup.exe` (not in Git), SHA-256 `3932038dc44e4dde5b099b5faaee06b6acb9bdaa04bfc647fe8a233a1bfaf044`. Unsigned. Tested on the build PC only. [Receipt](docs/receipts/MW-F5-WINDOWS.md).
- **Speed and accessibility:** all three speed budgets pass in both languages. Accessibility failed once, was fixed and then passed 96 of 96 runs. [Results](docs/evidence/BUDGETS-RESULTS.md).

Checks: browser suites 343 passed on the real pack and 321 on the sample (before the colour fix; one test race was fixed and run again). After the colour fix: unit tests 592 passed and 8 skipped, Monitor browser tests 5 passed, public-site smoke test passed. Live check of 100 page views in both languages at 1440 and 390 px: no error, no sideways scroll, and 36 PDF downloads equal to the checked files.

Known limits:

- Four of 40 first-dossier trials took 4 to 9 seconds. The cause was not studied.
- The PDFs hold the data of this release. After a data refresh, render them again before the next release.
- Open and not product cards: code signing, macOS, a second PC, the demo clip (needs a spend approval), an independent Thai reader, a screen-reader test by a person, a user study, e-GP award data (D53).

Build and release:

```bash
node tools/public-site/build.mjs --documents local-data/documents/full3
node tools/public-site/smoke.mjs local-data/public-site/<build>
# from app/
node ../worker/node_modules/wrangler/bin/wrangler.js deploy --assets ../local-data/public-site/<build>
```

## 24 December 2026, night: US Medicaid use, mechanisms and registered studies live (D134)

Live as site version `2eacf495-4b57-4c12-a0ca-72dd1c0a6b65`, build `build-Rtl2Gv`, app code at commit `0f999cf`. Roll back to `65e90826-2d40-4a7f-8336-7fb1cb3701f0` (the Thai open data release). The API Worker did not change.

- Market shows national US Medicaid prescriptions and reimbursement by quarter, 2022-Q1 to 2026-Q1, for 322 drugs. Source: CMS State Drug Utilization Data. With the Thai rows, Market has data for 332 of 651 drugs (was 43). The message of commit `0f999cf` says "298 more drugs"; the correct number is 289.
- Scientific shows mechanisms of action from ChEMBL 37 and registered studies from ClinicalTrials.gov. It has data for 583 drugs (was 0).
- The other pages did not change: Competitor 650, Patent 391, FTO 373, Regulatory 76. Every one of the 651 drugs now has at least one prepared page.
- Rights: [lane C rights](data-pack/g3/c/RIGHTS.md) and the [lane B README](data-pack/g3/b/README.md).

Checks: the full browser suite on the real pack ended with 336 passed, 41 skipped and 8 failed. All 8 were test errors: outdated page lists in `hidden-modules.spec.ts` and a wrong table selector in `studies.spec.ts`. After the test fix, both files passed on the real pack (14 passed) and on the sample (8 passed, 6 skipped). The full suite was not repeated because no app code changed. Sample suite 321 passed, 58 skipped. Vitest 587 passed, 8 skipped; Rust G3 12 passed; data-pack Python 44 passed, 3 skipped; parity passed; svelte-check 0 errors; smoke passed. The live site was checked with semaglutide in both languages at 1440 and 390 px.

Known limits:

- Medicaid is one US payer programme. The rows are not total US sales, Thai demand or a forecast. Amounts include dispensing fees and are not reduced by rebates. CMS withholds some small values, and these are not estimated. 2026-Q2 is left out because it looks incompletely reported.
- Studies are matched by exact drug name. At most five bioequivalence or bioavailability studies and three phase 3 studies are listed per drug, with the total found.
- **Refresh duty:** the ClinicalTrials.gov terms ask users to keep the data current. The registry processed this extract on 22 December 2026. There is no automatic refresh, so rebuild `trials-pack.json` before a demo and regularly while the site is public.

## 24 December 2026, evening: Thai median prices and essential medicines live (D135)

Live as site version `65e90826-2d40-4a7f-8336-7fb1cb3701f0`, build `build-92w7kI`, app code at commit `27130ba`. Roll back to `eb3190d4-edcc-4569-87a8-001de09272d8` (the US products release). The API Worker did not change.

- Market shows the Thai median drug prices of 16 November 2026: 90 rows for 43 drugs. A median price is a procurement reference, not sales or demand, and the page says so.
- Regulatory shows entries of the National List of Essential Medicines 2569: 24 rows for 20 drugs. A listing does not prove a Thai registration, and the page says so.
- Read through the app for all 651 drugs: Competitor has data for 650, Patent 391, FTO 373, Regulatory 76 (was 59), Market 43 (was 1) and Scientific 0.
- The NHS England forecast on the Market page is about another product, so it is now folded on real drugs.
- Data and matching: `thai.py` and `thai.json` in `data-pack/g3/b/`. Licence record: `docs/data-sources/THAI-MEDIAN-DRUG-PRICES-20261116.md` in patent-to-pilot.

Checks: Playwright 334 passed and 41 skipped with the real pack, 321 passed and 48 skipped with the sample. Vitest 586 passed, 8 skipped; Rust G3 12 passed; lane B Python tests 21 passed; parity passed; svelte-check 0 errors; smoke passed. The live site was checked with dolutegravir in both languages at 1440 and 390 px.

Known limits:

- Rows are matched by medicine name. Combination products and names spelled differently are left out, so a missing row does not prove that a drug has no median price or listing.
- Thai FDA registration data are not used: the licence is not specified. There are no prepared e-GP rows.
- The Thai rows have no automatic refresh.

## 24 December 2026, after midnight: US products and Orange Book listings live (D134)

Live as site version `eb3190d4-edcc-4569-87a8-001de09272d8`, build `build-xagPRe`, app code at commit `4296bdb`. Roll back to `4d88802d-ddd8-4705-8e33-de37fcc29069` (the FTO release). The API Worker did not change.

- Competitor lists US products and applicants for 649 drugs (1,489 presentations).
- Patent lists each drug's own US patents and exclusivities for 391 drugs: 3,109 patent rows (2,399 patents) and 714 exclusivity rows. All of it is from the Orange Book edition of 11 December 2026.
- Read through the app for all 651 drugs: Competitor has data for 650, Patent 391, FTO 373, Regulatory 59, Market 1 and Scientific 0. Only `U:2PU6O23V1G` has none of the six.
- Followed links open at the top of the page. Back and Forward return to the position the reader left (`app/src/lib/scroll.ts`). Before this, Back missed the position on long pages in 20 of 20 measured runs.
- `stage-pack.mjs` no longer fails while a dev server watches `app/public`.

Checks: Playwright 331 passed and 41 skipped with the real pack, 321 passed and 45 skipped with the sample. Vitest 586 passed, 8 skipped; its limit is now 30 seconds, because tests that read the full pack sometimes passed 5 seconds on a busy machine. Rust G3 12 passed; both parity scripts passed; svelte-check 0 errors; smoke passed. The live site was checked in both languages at 1440 and 390 px.

Known limits:

- One first visit from this computer showed no table after 30 seconds. The next 50 fresh visits all loaded, on average in 2.3 seconds and at most in 17.5. A slow download is the likely cause, not a confirmed one.
- US products are matched by exact ingredient text, so few generics appear (24 generic products on 7 drugs). A missing generic does not prove that none exists.
- Do not set a long `Cache-Control` in `_headers`. Cloudflare also adds it to 404 responses. It was live for a few minutes and then reverted; repeat visits were not faster.
- The Orange Book rows have no automatic refresh.

## 23 December 2026, late night: real FTO evidence live (D133, D134)

Live as site version `4d88802d-ddd8-4705-8e33-de37fcc29069`, build `build-lysFxB`, commit `f95a5fc`. The previous version is `e0d500f8-5a1d-4f1b-b574-206030f7ed46`. The API Worker did not change.

- FTO shows unexpired US patents listed in the Orange Book (edition 11 December 2026) with the text of the first independent claim: 2,354 US rows, 2,306 patents, 373 drugs. Each drug also has one open Thai lookup row. 28 patents have no claim text and say so.
- The real pack no longer shows the fictional moxifloxacin rows on the Patent and Scientific pages (D134). Other packs keep the fixtures. The rule is the `baseDigests` list in `data-pack/g3/c/fto.json`.
- The desktop core did not embed `c/trials.json`, so it refused every lane C page. Fixed.
- Prepared evidence pages now exist for 384 of 651 drugs, up from 60. 267 have none.

Refresh: `acquire_fto.py` captures, `build_fto.py` builds, `check_fto.py` compares with the USPTO release (all in `data-pack/g3/c/`). Sources and licences are in `RIGHTS.md` there.

Checks: all 1,975 claims granted from 2006 to 2024 match the USPTO text, ignoring case, punctuation and drawing marks. Vitest 586 passed; Rust G3 12 passed; svelte-check 0 errors. Playwright with the real pack: 311 passed, 45 skipped. With the sample: 319 passed, 34 skipped. Four tests rewritten after the full real run pass with the real pack. Smoke passed. The live site was checked in both languages at 1440 and 390 px.

Known limits:

- Grants after 2024 are outside the USPTO release. Eight were compared with the patent PDFs: no conflict was found, but 12275715 is mostly formulas and is not confirmed character by character. Older grants, before 2006, were not compared with the USPTO text.
- The Orange Book leaves out process patents and most biological products. A short list does not mean there are no other patents.
- There is no automatic refresh. A new Orange Book edition reopens every verified row.

Run Playwright with `MW_E2E_FULL=1 MW_E2E_G3C=1` for the real pack and with neither flag for the sample.

## 23 December 2026, night: pages without data are hidden (D132)

The owner approved hiding each prepared page that has no data for the open drug. Live as site version `e0d500f8-5a1d-4f1b-b574-206030f7ed46`, build `build-QElHoi`. The previous version is `47856068-851c-49ff-bbde-b376e30e5491`. The API Worker did not change.

- The drug menu, the overview links and the Locator's market link show a Market, Competitor, Scientific, Regulatory, Patent or FTO page only when it has data for that drug. Overview, Research evidence, Evidence locator, Scout and Studio always show, as do the site-wide Patent and FTO links.
- An old link to a hidden page says there is no prepared data and links to the live data and the overview (`EmptyView.svelte`).
- A page that fails verification stays in the menu, so a fault is not mistaken for missing data. If the check itself fails, every page is linked.
- Read through the app for all 651 drugs: Competitor and Regulatory have data for 59, Market for 1 (alogliptin), and Patent, FTO and Scientific for none. 591 drugs have none of the six.
- The NHS England forecast panel sits on the Market page, so among the 651 drugs only alogliptin still links to it. Its 12 medicines were never chosen by drug. The live-data page is unchanged.
- The web app now reads each evidence lane once per evidence date instead of once per page.

Checks: vitest 586 passed and 8 skipped with the real pack, 567 passed and 27 skipped without it; svelte-check 0 errors. Playwright with the real pack: 288 passed, 60 skipped. Playwright with the sample: 317 passed, 29 skipped, 2 failed (the print-media research test and the Thai wrap test of the Locator at 390 px). Both then passed 6 of 6 repeats with no code change; the cause was not found. Smoke passed. The live site was checked with three drugs in both languages at 1440 and 390 px.

## 23 December 2026, evening: 651 real drugs live (D131)

The owner confirmed the deployment and asked for the real drugs (D131). The public site now serves the Track A pack: 651 real drugs, cutoff 27 November 2026. Site version `47856068-851c-49ff-bbde-b376e30e5491`, build `build-3SIcSH`. The previous version, with the sample pack, is `f14db868-fce8-4129-9cd7-ef9c099a5d09`. The API Worker did not change.

`tools/public-site/build.mjs` now refuses any pack in `app/public/pack` except `track-a-v1-names`; `--sample` allows the sample pack. Stage a pack from `app/` with `node scripts/stage-pack.mjs <pack folder or fixture> web`. Run Playwright with `MW_E2E_FULL=1` when the real pack is staged.

Fixed before release:

- Scout showed the raw M3 score under the label "Calibrated". It now shows the calibrated value, as the overview does (edoxaban: 14.2%, previously 11.7%). Ranks do not change.
- Drug pages showed codes such as `U:NDU3J18APO`. The top bar and six module pages now show the drug name.
- Edoxaban's Scout score uses invented T and F values from the lane A example. Its row now says so.
- The overview of each real drug has a button to its live data.
- The four "met" pictures in the manual were retaken. `capture-manual.mjs --search` retakes only the search pictures.

Checks: vitest 566 passed and 27 skipped; svelte-check 0 errors; Playwright 286 passed and 60 skipped with the real pack, 317 passed and 29 skipped with the sample; smoke passed. On the live site, seven pages were checked in English at 1440 px and Thai at 390 px, with no sideways scrolling or script errors. One NHS request failed there; that source is known to be unreliable.

Known limits with real drugs:

- The prepared competitor, regulatory, patent, FTO and scientific pages have no data for many drugs. Corrected on 23 December: one real drug, alogliptin, has prepared market records. Pages without data are now hidden (D132, above). The live-data button is the way to current data.
- The five FTO rows and the patent cases are examples for drugs outside the 651, and are labelled as such. Business Studio opens edoxaban with labelled example scenarios.
- The research evidence page is very long on phones.

Next: decide whether to hide prepared pages that have no data for the drug, and replace the FTO examples with reviewed rows.

## 23 December 2026, morning: public site and Monitor live

The site is live at https://market-window.srihangpiboon-siri.workers.dev (`/`, `/manual/`, `/app/`) and the API at https://market-window-live-api.srihangpiboon-siri.workers.dev. The Main made this deployment on 23 December under the owner's general delegation until 17:00 (D130). The owner confirmed it that evening (D131).

Live services: `MONITOR_KV`, the `MONITOR_LEDGER` Durable Object, a daily run at 06:00 Bangkok, 10 public watch slots, and AI reports under the USD 3 lifetime cap (D128). To stop AI spending, remove `MONITOR_PAID_RUNS_ENABLED` from `worker/wrangler.toml` and redeploy the Worker. Versions before this deployment: site `8d00a959-6fd3-4bd7-9677-d8acc74c40f0`, API `8ae8dcd0-69c2-4742-9c24-3e0907e9a9e5`. A plain API rollback past the Durable Object migration was not tested and may be refused.

Fixed after the first deployment: the lane C digest that no longer matched its files (edition `mw-g3-c/5`), compare table widths blocked by the CSP, crowded chart dates on phones, the long Scout list (20 rows, then a button), long Scout decimals, English task labels on the Thai patent page, and FTO source links that did not wrap.

Checks: app vitest 566 passed and 27 skipped; app Playwright 317 passed and 29 skipped; svelte-check 0 errors; Rust lane C 4 passed and 1 ignored; public-site smoke passed in both languages at three widths. Worker 120 passed and landing Playwright 26 passed earlier the same day.

Known limits:

- The prepared file set on the live site is the sample pack: 5 fictional drugs, cutoff 1 January 2014. Live search uses real public data. FTO has no rows for the sample.
- The Track A pack (651 real drugs, cutoff 27 November 2026) builds and displays. Its public use awaits the owner. Its FTO view opens with 5 rows, but these are fixtures with fictional claim text for a drug outside the 651, so they demonstrate the workflow only. An earlier gate recorded 20 Playwright failures with this pack in tests written for the sample.
- NHS data can be slow or fail. The first live report (metformin) states that its NHS data is missing.
- The validator checks that numbers and cited URLs exist. It does not check that a citation supports its sentence; one action about the Thai FDA cites the e-GP page.
- The OpenRouter key expires on 21 January 2027.

The first two limits describe the sample pack and are superseded by the section above.

## 22 December 2026, night: redesign reviewed

The landing page and dashboard redesign (94b7868, Claude Sonnet) was reviewed by the Main. The review fixed Thai line breaks inside words, dates split across lines, uneven figure baselines, colour transitions caught in printed dossiers, and NHS chart requests that failed when a cached copy lacked the CORS header.

Checks: landing vitest 30 passed and Playwright 8 passed; app vitest 563 passed and 27 skipped; svelte-check 0 errors; app Playwright 317 passed and 29 skipped.

Known limits: the NHS chart takes 10 to 25 seconds or longer to load; e-GP was not configured in the model test; Thai official sources are mostly link only. Hy4 Flash, the approved fallback research model, has left the OpenCode Go catalog, so confirm that OpenRouter still offers it before deployment.

At that point nothing was deployed; see the section above.

## 22 December 2026, Monitor models and redesign

The [model comparison](docs/evidence/MONITOR-MODEL-EVAL-20261222.md) proposes DeepSeek V4.1 Flash 1214 for research and GPT-6 Luna for writing, at about USD 0.009 per report. The owner approved both models and a lifetime cap of USD 3 (D128); `worker/wrangler.toml` holds these settings. The comparison also exposed faults in the Worker's prompt, token limit and validator, fixed in 25d7cb4. Quotas and spending are atomic since 98fab83. Nothing from this work is deployed, by owner decision D127: the owner reviews the local copy first. The production Monitor KV, the OpenRouter key as a Worker secret and `MONITOR_PAID_RUNS_ENABLED` are still needed at deployment. The landing and dashboard redesign is in progress, followed by an interactive user manual.

## 21 December 2026, landing and monitoring

Build the combined site with `node tools/public-site/build.mjs` and review the [integration receipt](docs/receipts/LANDING-1-MONITOR-1.md). The root links directly to /app/ without login. Monitor is at /app/#/monitor. The local checks used simulated services. Keep paid runs disabled. The KV binding, concurrency controls and production checks remain open.

## Product card P-WIRE2: real evidence pack and Engine 2 results card (10 Dec 2026, branch product/two-engine, from 649483b)

Decision: replace the synthetic evidence-locator default with a small real pack from Engine 2, and show the measured results honestly. No push, no merge.

- Real pack: `tools/locator-pack/build_fine_pack.py` (inputs by command-line path, no private path in the repo) writes `app/src/lib/locator/real/fine-train-pack.json`: 10 claims in `mw-locator/0.1.0`, FiNE-Patents TRAIN only (boschresearch/fine-patents at 33b4fc8a, CC BY 4.0, Bosch Research, attribution shown in the view and in the file). Predictions are the R-EXP-6 arm "P + all examiners" on D3 TRAIN claims. Limitations are the FiNE semicolon/line-feed split. A passage is listed for a limitation only if Engine 2 returned it for the claim and the limitation's own dense retrieval ranked it in its top five; otherwise UNRESOLVED_LIMITATION. Claims were chosen without gold: 3 to 7 limitations, at least two resolved and one unresolved, ordered by SHA-256 of the claim id. Quotes are exact prefixes of the source text (sentence or word boundary). No TEST, validation or DAPFAM data was read.
- Locator view: the real sample is the default, with a claim selector, source buttons and the attribution. The synthetic example stays one click away because it is the one bound to the synthetic dossier edition; the forecast panel link selects it. The real pack carries no edition binding (it is a research sample, not a dossier case).
- Research pane: `EngineResultsCard` shows FiNE official TEST (932 claims, scored once 10 Dec 2026): reproduced baseline 17.46, Engine 2 with examiner features 20.54, +3.08 (95% CI 2.38 to 3.77), published Qwen3-Embedding-8B 17.4 and 397B system 27.4 labelled as external references on one 0 to 30 axis. Thai-first plain explanation and the limit: decision support, no FTO opinion, the 397B system is still higher.
- Tests: vitest 284 passed, 19 skipped (7 new real-pack contract tests). Playwright, one preview server, full suite: 194 passed, 0 failed, 6 skipped (the same 6 named-pack skips as before); 18 new (real pack render, attribution, unresolved, selector, Thai, 390 px overflow and short lines in EN and TH, axe in four modes; results card EN and TH, 390 px, axe in four modes). After a final CSS weight change the 8 card tests were rerun alone and passed. `npm run check`: 0 errors, 0 warnings.

Real versus synthetic: REAL are the 10 locator claims, their passages and the Engine 2 numbers on the card. SYNTHETIC remain the dossier edition, the forecast fixture behind the edition and the synthetic locator example. The Thai year in the card date follows the app date formatter.

Limitations: the first limitation of most claims is the preamble ("1. A ... comprising:") and is usually unresolved, a faithful result of the splitter. Within-limitation ranking is dense retrieval, not a separate trained ranker, and passage quality is modest (F1 about 21 on the scored set); the view says candidates are for reading. Paragraph numbers follow dataset order. Published 8B and 397B figures are as supplied by the planner for this card; verify against the FiNE paper before outward use. Tests were written by the Product Owner on the planner's card, which departs from D51; Codex should review. Tauri WebView is still NOT_RUN.

Next action: planner review; a reader that emits real dossier editions; Thai copy review by a Thai reader.

## Product card P-ENGINE: two engines in one dossier (6 Dec 2026, branch product/two-engine, cut from product/evidence-locator 71189e9)

Decision: apply RS-ARCH-RESEARCH section 3 (flows 4 and 5, integration contract, rights, acceptance) to the product. No push, no merge.

- `mw-forecast/0.1.0` (`app/src/lib/forecast/contract.ts`): optional commercial forecast record, separate from mw-research. Issue date, planned and modelled (simulated) launch periods, observed entry date, channel, unit, price basis, currency and vintage, supplier definition, baseline IDs, validated horizon, five annual 80% intervals for market units, entrant share, entrant units, unit price and gross value. Kind per value: measured, calibrated distribution, scenario, unavailable. `checkForecast` rejects a value without a source plus receipt or a scenario id, mixed units or currencies, a simulated date in the observed-entry field, a calibrated distribution outside the validated horizon, an unavailable value without a reason, and intervals out of order.
- `mw-edition/0.1.0` (`app/src/lib/edition/contract.ts`): dossier edition binding one case and as-of date to sources, model manifest, forecasts, scenarios, locator sets, unresolved rows and verifier actions. `legal_clearance_issued` is always false, noncommercial model licences are refused, and `bindEdition` returns current, STALE or INVALID. Anything but current withholds every value in both views.
- UI: Market view panel "Demand and share at launch" (`components/forecast/ForecastPanel.svelte`) with the five-year ranges, scenario versus measured labelling (text, icon, dashed card and hatched bar), a Thai-first explanation (market units x entrant share x unit price), the edition strip and a link to the evidence locator of the same edition. The locator view reads the same edition and withholds when stale. Fixes: Thai "แล้ว" orphan in the locator metadata (label now "การออกหนังสือรับรอง FTO", value "ไม่ได้ออก", grid columns widen). The Market lede was reworded so it no longer says nothing is estimated on a page that now has a labelled scenario panel.
- Evidence: all fixtures are SYNTHETIC (currency XTS, the ISO test code). Screenshots in `docs/design/forecast/`. Results are in the commit message and the final report of the card.

Limitations: no reader is wired, so the panel loads the synthetic fixtures; a visible button previews a stale binding (session only). The page never multiplies medians (the median of a product is not the product of medians), so the coherence of entrant units and gross value belongs to the numerical service. Tests were written by the Product Owner on the planner's card, which departs from D51; Codex should review them. Reason strings in a record are shown as written (English). Tauri WebView execution is still NOT_RUN.

Next action: when the commercial CPU card and Study R report, add readers that validate with `checkForecast`, `checkEdition` and `checkLocatorPack`, drop the fixtures, and let the research view issue the edition. Thai copy review by a Thai reader; planner review.

## Product card P-LOC: evidence locator (6 Dec 2026, branch product/evidence-locator)

Decision: add an evidence locator view for question 2 of the dossier (what evidence might block entry). Route `#/drug/<id>/locator`, rail entry "Evidence locator". Contract `mw-locator/0.1.0` in `app/src/lib/locator/contract.ts` (types plus `checkLocatorPack`). Study R emits one pack per patent claim: claim text, limitations, ranked candidate passages (doc id, locator kind and id, short quote, rank, source dataset, licence), status RESOLVED_CANDIDATE or UNRESOLVED_LIMITATION, and pack metadata (method version, run date, `legal_clearance_issued: false`). The checker rejects `legal_clearance_issued` other than false, a status that disagrees with the passages, ranks that are not 1..n, unknown locator kinds and missing licence or dataset.

Evidence: synthetic fixture `app/src/lib/locator/fixture.synthetic.json` (invented text, labelled SYNTHETIC, no DAPFAM or NC data, no real patents). Vitest 210 passed, 19 skipped (10 new). Playwright 151 passed, 0 failed, 6 skipped (16 new: render, unresolved state and filter, counsel notice in EN and TH, keyboard, no horizontal scroll at 390 px, axe WCAG 2.2 AA in four modes, short heading lines). `npm run check` 0 errors, 0 warnings. Screenshots of the synthetic example at 390 px: `docs/design/locator/`.

Limitations: no reader is wired, so the view always loads the synthetic fixture under a visible notice. The checklist is not saved. Jump buttons move focus instead of using hash links because hash links change the route. Tests were written by the Product Owner on the planner's card, which departs from D51 (Codex owns tests); Codex should review them. Tauri WebView execution is still NOT_RUN.

Next action: when Study R reports, add a `Backend.locator` reader that validates with `checkLocatorPack` and drops the fixture path; Thai copy review by a Thai reader; planner review and merge.

## Resume on 10 December 2026 (research pane and three-question dossier)

Last update: 4 Dec 2026, about 02:00 Bangkok. Local commits on `main` are not pushed.

What is done:
- The research pane and its integration are complete. MW-RP-UI-FIX (a6ffd67), MW-RP-PERF (51a3155) and MW-RP-PERF-TEST (db659ce) are in.
- Test results: Playwright 135 passed, 0 failed, 6 skipped. vitest 200 passed, 19 skipped. `npm run check` reports 0 errors and 0 warnings.
- The Windows installer builds with the MSVC toolchain using `app/scripts/build-windows.ps1`. The installer and exe are archived outside the repo.

Next:
- Implement `docs/plan/THREE-QUESTION-DOSSIER-PLAN.md` (contract `mw-research/1.1.0`).
- Wire in the research results when Study R (patent evidence locators) and Study F (descriptive for now) report.
- Tauri WebView execution and G6 PDF conformance are still NOT_RUN.
- Frontend falls back to Claude Sonnet 5.5 if the OpenRouter envelope runs out (D84).


Owner of this file: the main planner. Last update: 29 Nov 2026, 21:09 Bangkok time.

## Decisions so far

- **D45 (29 Nov 2026).** Product moves out of patent-to-pilot into this public repository. Public bring-your-own-key use, or use through MCP or A2A. Two AI pillars: Launch Scenario Assistant and FTO Prep Agent. Full scope, goal-based rather than date-based.
- **D46 (29 Nov 2026).** Name **Market Window**, taglines "Pharmaceutical Opportunity Intelligence" and "From market signals to confident product decisions." Accepted all UXREV-P1 ideas plus the planner's live-agent moment. Demo becomes a 90-second presentation clip with Gemini TTS, made after the product is done. The product centres on a **Digital Product Dossier** per drug instead of a chatbot. Owner proposed eight modules (Market, Product Scout, Competitor, Scientific, Regulatory, Patent, FTO Workspace, Business Decision Studio). Screens must look formal, modern and impressive. Studies first; the owner and planner draft the PRD together after the studies.

- **D47 (29 Nov 2026).** Tauri v2 + TypeScript/Svelte; Rust only for shell and backend. Unsigned installers first. Landing page in the spirit of t3.codes and traycer.ai: motion-led, minimal, formal. Visual: neither concept A nor B; refine the existing product look with less detail using the impeccable skill. Company sales data stays local. PRD after detailed visual and document studies.

## Detailed study cards (all merged by the planner, 29 Nov: MW-DOCS2 56f0d54, MW-VISUAL2 08bff8c, MW-LANDING this commit)

| Card | Owner model | Output |
|---|---|---|
| MW-VISUAL2 | Claude Sonnet 5.5 medium (Product Owner) | PRODUCT.md, DESIGN.md, docs/design/VISUAL-STUDY-2.md, prototypes (dossier, portfolio, FTO review) |
| MW-LANDING | Claude Sonnet 5.5 medium (Product Owner) | docs/design/LANDING-STUDY.md and a motion prototype in docs/design/landing/ |
| MW-DOCS2 | GPT-6.2 Sol high | docs/design/DOCUMENT-SYSTEM.md, ten rendered TH/EN templates, lint script |

## Inputs carried over from patent-to-pilot (read-only there)

- UX study and co-planner review: `docs/product/prd/UX-STUDY-20261129.md`, `docs/product/prd/reviews/UXREV-P1.md`.
- PRD v1 and the AI platform memo: `docs/product/prd/`.
- Existing product code: `product/` (demo, desktop, mwd, gateway, mcp, site, evp). It moves here in a later card.
- Research results: LOE-Bench (H1 PASS +20.37 pp, H2 FAIL, H3 descriptive; Track A frozen 27 Nov 2026).

## Study cards (all five merged by the planner, 29 Nov)

| Card | Owner model | Output |
|---|---|---|
| MW-FEAT | GPT-6.2 Astra high (co-planner) | `docs/research/FEATURE-FEASIBILITY.md`: eight modules on open data, dossier architecture, Product Scout scoring, goal list |
| MW-DOCS | GPT-6.2 Sol high | `docs/research/FORMAL-DOCUMENTS.md`: Thai and English formal export documents, lint rules, PDF engine with measured samples |
| MW-STACK | GPT-6.2 Sol xhigh | `docs/research/TECH-STACK.md`: stack comparison incl. Rust, measured spikes, distribution for macOS and Windows |
| MW-UXAUDIT | GPT-6.2 Sol high | `docs/research/UX-AUDIT.md`: audit of the existing front end and back end, keep, fix or rebuild |
| MW-VISUAL | Claude Sonnet 5.5 medium (Product Owner) | `docs/design/VISUAL-DIRECTION.md` and two hi-fi dossier concepts |

Cards write files directly into this working tree without git; the planner reviews and commits each one (delegated tasks cannot run in a separate checkout of this repository).

## Next action

- **D48 and D49 recorded.** PRD v2 draft merged (083af00); owner accepted all six recommendations. LLM route proposal: anthropic/claude-haiku-5.5 via OpenRouter, fallback deepseek/deepseek-v4-flash; **D50: USD 10 hard cap approved; first model deepseek/deepseek-v4.1-flash via OpenRouter (USD 0.051 / 0.567 per million tokens). Key requested via the secret card at G4. G0 closed.**
- **G1 closed (497c14d).** Public data pack v1: rosters 651 per horizon and 130 slots each reproduced from the Zenodo ZIP (acb533af..., pinned in loe-bench-readout); planner reran Python 3/3 and Rust 8/8.
- **Merged:** MW-LANDING2 6a1209a (minimal landing), MW-G2-DATA c4e8a91 (replay miss/catch/false alarm, GSRS names; planner reran Python 5/5, Rust 10 plus 1 ignored full-pack test), MW-G2-UI bfbe83e (Tauri v2 + Svelte 5 scaffold; planner reran vitest 32 plus 2 skipped, Rust 10/10).
- **Planner decision:** the M3 value is labelled "Model estimate (M3)", not "chance" (claim register: no single-drug probability claim).
- **G2 CLOSED (7bb8d8f).** Names for all 651 drugs, historical replay (miss, catch, false alarm) with decide-first and explicit Reveal, "Model estimate (M3)" wording, NSIS manifest warning fixed (installer 1.5 MB with pack). Planner reran vitest 44 plus 15 full-pack skips, Rust 12/12, svelte-check clean, Playwright 56/56 after staging the fixture with replay. NOT_RUN: desktop WebView launch, clean-machine install, macOS.
- **MW-LANDING3 merged (ab0ccd4):** sketch-style pen-and-ink graphics; rendered HyperFrames loop removed from the page (source kept for the demo clip).
- **Running:** MW-LANDING4 (Sonnet, UI only): align landing with the app (DESIGN.md tokens, app fonts, same components, real app screens with sketch annotations). Planner decision on owner request.
- **To fix later:** receipts link to patent-to-pilot on GitHub; those links break when patent-to-pilot goes private. Repoint to loe-bench-readout or public copies.
- **PAUSED by the owner after G2 (29 Nov, 19:49).** Planner sent a detailed report of the remaining goals G3 to G8; no new cards until the owner resumes. MW-LANDING4 was already running when the pause was requested.
- **Merged:** MW-G3-PREP ca309cc (G3 plan, 6 approvals A01 to A06, 16 executor answers), MW-KEYCHECK 400fa78 (OpenRouter and Gemini PASS, spend USD 0.0000105; Typhoon needs TYPHOON_MODEL=typhoon-v2.5-30b-a3b-instruct; BigQuery credentials path not found), MW-LANDING4 ea085a4 (landing aligned with the app; serif dropped; words 432 EN; disclaimer static). **D53 recorded and provider rerun all PASS** (OpenRouter, Typhoon typhoon-v2.5-30b-a3b-instruct, BigQuery dry-run 3.42 GB on patents.publications and SELECT 1 billed 0, Gemini). G3 starts 30 Nov on the owner's go: dispatch MW-G3A-BE and MW-G3A-UI first per docs/plan/G3-PLAN.md.
- **D54 (29 Nov): no real company data exists. Thai open data first; otherwise realistic mock data focused on Thai pharma companies, clearly labelled synthetic.** Merged MW-G3-DATA-TH (planner checked: tests 5/5, local-data/ 233 MB git-ignored, fixtures 93 KB, fictional names): Thai FDA licensees 751 (160 manufacturers, 591 importers), e-GP FY2567-68 partial 40,276 projects, 1,741 single-substance matches to Track A (unconfirmed), 6 reference prices, 12 HS 3003/3004 yearly values, 3 fictional makers. Gaps: e-GP CC BY version unconfirmed (so not shippable yet), DBD 403, NCI PDF not directly reachable. Card was (Codex Sol high): Thai open-data survey, local acquisition into git-ignored local-data/, Thai reference tables mapped to the 651 roster, 3 to 5 fictional Thai generic makers with calibrated mock values, recipes and tests under data-pack/thai/. Planner reviews it before G3 starts.

- **G3 STARTED (30 Nov, 06:00 Bangkok, owner go).** Running in parallel, all writing in place without git: MW-G3A-BE (Codex Sol xhigh; interface v1, Portfolio, Scout, Business, shared integration), MW-G3B-BE (Codex Sol high; Market, Competitor, Regulatory sources and readers), MW-G3C-BE (Codex Sol xhigh; Scientific, Patent, FTO Workspace; BigQuery under D53 caps), MW-G3A-UI (Sonnet medium, account 2; shell, Portfolio, Scout, Studio views). Separate cargo targets and ports 5181 to 5184. Next: review each receipt, rerun tests, commit with explicit paths; then MW-G3B-UI, then MW-G3C-UI (one Claude UI card at a time). If account 2 hits its limit, resume MW-G3A-UI from its receipt checkpoint.
- **Owner, 30 Nov morning: internet unstable; focus on G3 only (no G5/G6 pre-work). Live acquisition (B and C sources, live BigQuery jobs) is deferred to an evening pass when the network improves.** B-BE and C-BE finish offline fixtures, readers and tests now and list each live source as PENDING-EVENING with its recipe command. G3 exit needs that evening pass for real coverage rows.
- **30 Nov, 06:50.** Network checks scheduled in this session at 09:02, 12:02 and 15:02 (stop after the first GOOD; criteria in the planner's netcheck script: download >= 5 MB/s, ping loss <= 1/20, avg < 300 ms, max < 1000 ms, all seven G3 endpoints answer). Checks at 06:32 and 06:47 were POOR. MW-G3A-UI delivered (views wait for A-BE's Backend.g3 member; commit together with A-BE). MW-G3B-UI running (Sonnet, the only UI card). **Owner approved G5 and G6 preparation in parallel:** MW-G5-PREP (Codex Sol xhigh; connect/**, MCP six public reads over stdio and 127.0.0.1 HTTP, reveal and privacy negative tests, A2A contract and local reference handler, docs/plan/G5-PLAN.md) and MW-G6-PREP (Codex Sol high; documents/**, ten TH/EN editions, PDF/A and PDF/UA-1 via veraPDF, docs/plan/G6-PLAN.md). Owner checks back at 18:00.
- **30 Nov, 07:40.** Delivered: MW-G3A-BE round 1 (Backend.g3 wired web and Tauri, sidecars A/B/C registered, interface mw-g3/1.0.0; planner reran Python 17/17, Vitest 65 + 18 full-pack skips, svelte-check 0, Rust 22/22; card's Playwright 63 pass, 3 fail, 5 skip), MW-G3B-UI (Market, Competitor, Regulatory views), MW-G3B-BE (data lane committed 8972bd9), MW-G5-PREP (committed 45c6a95; MCP 5 pass + 1 named-pack skip, A2A 6/6). Planner fixed the Studio table focus (axe at 390 px). G3 app code (A, B readers, UI) is uncommitted on purpose: mod.rs embeds C data files, so it commits in one integration pass after MW-G3C-BE. Running: MW-G3C-BE (now using the offline ChEMBL 37 release from curaloop-rl, read only, extract then delete), MW-G3C-UI, MW-G3A-BE round 2 (territory ALL, ViewProps cutoff, legacy Market e2e, B journeys, full Playwright), MW-G3B-BE round 2 (counts, coverageState, licence fields), MW-G6-PREP. .gitattributes keeps data-pack bytes exact (7243b24).
- **30 Nov, 08:20. G3 integrated and committed (0b3c47e).** All six G3 cards plus round 2 for A-BE, B-BE and C-BE reviewed. Interface mw-g3/1.0.0, view props 1.1.0, sidecars mw-g3-b/2 and mw-g3-c/3. Planner rerun: Python 29 + 3 SDK skips, Vitest 66 + 19 full-pack skips, svelte-check 0, build ok, Rust 23/23, Playwright 65 pass, 9 fail (lane-B tests need ModuleHost to send territory ALL), 6 skip. Also committed: MW-G5-PREP (45c6a95) and MW-G6-PREP (f448a5d; planner re-render byte-identical, veraPDF 2u and ua1 pass). Running: MW-G3-UI2 (Sonnet; ModuleHost territory/cutoff/release, #/patent route, B and C views consume new reader fields, Regulatory export button). Open for G3 exit: UI2 review and full Playwright rerun; evening live acquisition (B: HSA catalogue, PSG, ASEAN link; C: ClinicalTrials.gov, BigQuery Q0 to Q2 under D53); alias confirmation deferred; G6 toolchain must move from _scratch to pinned installs before G6 closes.
- **MW-G3-UI2 merged (0d58870).** Planner rerun: Playwright fixture 74 pass, 0 fail, 6 skip; named Track A with lane C 68 pass, 0 fail, 12 skip. All G3 code paths now pass on fixtures. G3 stays open only for: evening live acquisition (B and C PENDING-EVENING sources, BigQuery Q0 to Q2), screenshots of the new B/C elements at 390/1280/1440, and the planner's exit checklist on one pinned staging edition.

- **30 Nov evening: Product PAUSED by the owner** after G3 integration (last product commit a3bc831). Research pivot to a two-track plan (forecast engine + FTO evidence agent) is design-locked in the planner scratch (lock v1.1, not executed). Owner decision D55: fix the Thai fixture line-ending defect and push the local commits now; Product stays paused until the G3 research track shows a development signal. Thai fixtures: committed blobs had LF where the manifest hashes CRLF final newlines (0/6 in Git, 6/6 in working tree); renormalized under .gitattributes -text so Git stores exact bytes (6/6 staged blobs match; Thai tests 5/5).

## Resume runbook for 30 Nov (any account)

1. Read this file, docs/plan/G3-PLAN.md, G3-APPROVALS.md (answered in D53), G3-QUESTIONS.md and docs/receipts/MW-G3-DATA-TH.md.
2. Review and commit MW-G3-DATA-TH (local-data/ never committed).
3. Dispatch MW-G3A-BE (Codex Sol high or xhigh for ranking and arithmetic) and MW-G3A-UI (Claude Sonnet medium, UI only) with the file ownership in G3-PLAN.md; cards write without git; planner commits after review and reruns tests.
4. Then G3B and G3C pairs; at most one Claude UI card at a time; on a Claude session-limit stop, resend the card's thread a short resume message after the reset.
5. BigQuery: at most 3 live jobs, each under 10 GB billed, 25 GB total, dry-run first (D53 A02). Results stay local (A06).
- **Owner filled .env (D52) and asked to prepare G3 for a long run on 30 Nov.** Running: MW-KEYCHECK (Codex: tools/providers/check.py, redacted smoke test of OpenRouter, Typhoon, BigQuery dry-run, Gemini model list; spend ledger) and MW-G3-PREP (Astra: docs/plan/G3-PLAN.md, G3-APPROVALS.md, G3-QUESTIONS.md with a session-limit-aware schedule). After both: planner reviews, owner answers approvals, then Codex tooling for G3 data.
- **Next on resume:** G3 (modules) as paired cards (Claude UI, Codex back end and tests); then G4 (AI pillars; request the OpenRouter key then).

See [D106 pilot 01b](docs/receipts/D106-PILOT-01B.md) for the scoped visual pass and outstanding keyboard and Scout checks.
