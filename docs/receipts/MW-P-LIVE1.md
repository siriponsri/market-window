# MW-P-LIVE1 | Deferred live acquisitions for lanes B and C

20 December 2026. Executor: DeepSeek V4.1 Flash (OpenCode Go, low) on branch `product/p-live1` from `a870312`. No Git commit, push or branch command was run. Raw downloads and derived tables stayed under ignored `local-data/`. D53 A06 local-review limits and D54 apply. No secret or `.env` content was printed or written.

## Outcome

**PASS for the keyless captures and pack rebuild; PASS for BigQuery metadata and dry-run; live BigQuery jobs NOT_RUN by card.** New real-drug coverage is 58 additional Track A drugs (59 total including the prior Norfloxacin sample) in Competitor and Regulatory, plus 14 ClinicalTrials.gov trial rows for the existing real drug `U:U188XYD42P` in Scientific. Thailand e-GP FY2568 was captured completely into ignored local storage; it remains outside the sidecar pending confirmed project-to-dossier linkage and the exact licence version.

## Sources, rights and captures

| Source, edition and capture (UTC 2026-12-20) | License and attribution | Result, rows and SHA-256 | Coverage change |
| --- | --- | --- | --- |
| ClinicalTrials.gov API v2 version endpoint and `studies` query (`query.intr=moxifloxacin`, 25-study page). API data timestamp `2026-12-18T10:00:05`; captured 01:58:31 and 02:00:32. | NLM Terms and Conditions. ClinicalTrials.gov, US National Library of Medicine; registry factual fields only, original NCT links retained, narrative and personal fields excluded. | Version raw 71 B `2c684dfa58d5e76eca1fc9a4123dcad634b0fa866715a99382aabfd56944838a`. Studies raw 56,785 B `6662b272d586d60ad7659db84ab6901e1b8fe7caec59d97fb391eba6c8f55b72`. Page returned 25 studies of 706 total (`nextPage=true`); 14 admitted trial rows for `U:U188XYD42P` (11 `hasResults=false`, 3 `hasResults=true`; efficacy estimate always null). `trials.json` 47,998 B, sha256 `ea87466edbd6a9853f6b49cafea77edbcf45748fdf317db8e85e7dd474566c6c`. | `memberCoverage["trials.json"]`: `PENDING-EVENING` -> `CAPTURED-SCOPED` as of `2026-12-20`. |
| HSA Singapore registered therapeutic products catalogue, dated 7 August 2026. Six datastore pages (limit 1000, offsets 0..5000), captured 02:02:14 to 02:02:27. | Singapore Open Data Licence 1.0 (`https://data.gov.sg/open-data-licence`). Credit: Singapore Health Sciences Authority via data.gov.sg, accessed 20 December 2026; field selection to exact single-moiety Track A ingredient matches and date normalization from `d/m/Y` to ISO. Organisation names, registration keys, strength, form, route and manufacturer country kept. | 5,511 records returned and verified. Page raw SHA-256: 0 `2bbc7e441aa577bc216db869690d7a38c0d9073ebe312fa8b8fec1f1f869ddb0` (444,955 B), 1000 `c17ff7764acc60feaf56f5b0d6fc278e21689dcfb7038551728a57aabb71bde7` (461,406 B), 2000 `a04f48ad7a9c08bf3c16a8dcad6fe1f298c6faa841deb65144b7929b8610ce8a` (477,204 B), 3000 `bb9d51f3a14e3beb556b83ab397f07415fceea74df67cf9bb3b3a5f74df290a8` (481,927 B), 4000 `624f87db893ee908f7e34a9d514d09ac51277470a7d3d0c39ae53b6543af0218` (487,588 B), 5000 `68aca69e114b42002ec2303fca93dacc2d6aa250ad1f269ea0fece3eca1f8831` (255,542 B). Admitted 123 exact-ingredient registrations = 492 projected records (123 presentations + 123 holder roles + 123 manufacturer roles + 123 regulatory registrations), mapping to 59 real Track A drugs. | `hsa-catalogue-coverage`: `PENDING-EVENING` -> `CAPTURED-SCOPED`, ledger edition `mw-g3-b-coverage/2` as of `2026-12-20`. |
| FDA product-specific guidance index, active-ingredient filter `metformin`. POST search captured 02:02:29. | FDA website policies; FDA-authored government facts only, third-party content excluded. Attribute US Food and Drug Administration. No PDF body fetched. | Raw HTML 82,893 B `dc8754024aec4647e59cb78c14135240b7a22342f81958fc0a81e17c8ee33519`. Index 54 table rows; 3 matching `Metformin Hydrochloride` rows; 2 distinct links retained (cap, `truncated=true`): `PSG_020357.pdf` Tablet Draft (10/30/2024) and `PSG_020357-TabC.pdf` Tablet, Chewable Draft (02/26/2026). Admitted 2 regulatory rows under source-specific key `B:FDA:METFORMIN`, with recommendation-locator verification tasks; dossier linkage unset. | Capture succeeded; rows carry `CAPTURED-SCOPED`. |
| Thailand e-GP FY2568, ten CSV parts (catalogue `egp-contact-2568`), captured 02:11:51 to 02:20 UTC via streamed projection. | DGA / Thailand Government Spending / CGD. Catalogue displays **Creative Commons Attributions**, version unspecified; `license_url` null. Attribution text retained as shown. D120 owner approval recorded for this capture; changes: streamed bounded projection retaining only drug-scope project/contract facts, personal names and identifiers dropped. [Catalogue](https://data.go.th/en/dataset/egp-contact-2568). | All 10 parts acquired; 4,687,437 source rows read; 103,347 retained drug-scope rows (part 1: 41,032; part 2: 62,315; parts 3-10: 0 retained rows after the existing signature-date/schema rules). Local run `local-data/thai-e044e0cbfd3b/`, manifest sha256 `5550cddc8ecf28770f3e2a0917829856e18f55538e4e12edfacfee4d7000a88d`. Source-byte SHA-256: part1 `b07f7b14935338e64233f078f5f0a8971f91740f8598e74f553d1e005466e16b`, part2 `ce9291edc6433411db8630135b6f71ef0fbaa421eae3d9f61de2d589b583ffb0`, part3 `c5ef01a7e0dac724bb0121638322460353bdfa72694409d5ba8f8e2ebcd200cc`, part4 `858d46a698b88c5d8d85f40ce55ee6936ed23c8b4b744df97a54711e74d8f3f7`, part5 `d8d267955a4feb4e43fa127c44c6a67b92e164d04af92e23657f7fbfc10d80f1`, part6 `64509ef2791a8c93cce63c3e5c903b799039a90b311b7bec70e2a9752a4febf6`, part7 `c94e35dacea7d779846b9bbe90f5ddf1ab78782b91770d91310423d3b60cdfa4`, part8 `7d21c63aa540a5558d2597f6593f4faef39379d0218b0afdf19ee8e9d6d520f3`, part9 `05b10417e5d84f43ffe3024324746f60a4d458ee9a72f768cdddf26f12757163`, part10 `6c5d5fdf0cb7ab40723bd26928ec64d40f1cbe11d383f4b03b3cefb823c27999`. Local projection has 3,519 candidate project rows (3,509 projects) across 68 Track A drugs, 17 ambiguous and 99,811 unknown; concerns allocation are unconfirmed and stay local. | Not added to lane B sidecar; `modules.json` and Market fixture logic unchanged. |
| ASEAN BE guideline | Link metadata only; reuse and commercial redistribution terms unresolved. Attribute ASEAN. | No PDF bytes fetched or shipped. Official January 2021 upload URL confirmed by `asean-link`. | Remains metadata-only. |

## BigQuery Q0-Q2 (dry-run only)

Provider venv `../_scratch/mw-provider-venv/Scripts/python.exe -B data-pack/g3/c/bigquery_patents.py` ran with default mode. No live job submitted; 0 billed bytes. Table metadata and statements stored under ignored `local-data/g3c/bigquery/`.

| Statement | Status | Estimated bytes | SQL SHA-256 | Parameter SHA-256 |
| --- | --- | ---: | --- | --- |
| Q0 | PASS, live NOT_RUN | 356,652 | `2c223906b90696745bc96cdde52e00c19860e4b701b55317f0c508926ce3f018` | `4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945` |
| Q1 | PASS, live NOT_RUN | 4,446,371,897 | `bfae18b9643be66a297da68ed9a4caee515985b865f4f32251a82013d5d64d50` | `d392180510df91395b471b292361fcd3bfb396bf90d88a75f2d1645b9ebe8fa9` |
| Q2 | PASS, live NOT_RUN | 7,115,598,797 | `58e43a938fcd8cd3200a4e74d9df5a3bf0e802c538841994d340fb9d16fe9475` | `00f8921564c5d1cbb83d645decdfb624c4554a67f9c29a869911e10d8216fd81` |

All three estimates are below the 10 GB per-job rejection boundary and 25 GB aggregate envelope. No `--verified-free-bytes` or live invocation was used.

## Pack rebuild and real-drug coverage

Schemas stayed `mw-g3b/1` and shared `mw-g3/1.0.0`. Lane editions advanced per protocol because members changed: B `mw-g3-b/2` -> `mw-g3-b/3` (asOf `2026-12-20`, manifest 1,199 B sha256 `be84fe3420b913d42f0a9bfaf76b7f764f5f0f6d1f6b0f606f998db863f7b741`) and C `mw-g3-c/3` -> `mw-g3-c/4` (asOf `2026-12-20`, manifest 1,538 B sha256 `7fb96233dacc2e856aaa39a87b8641e1d6c6cf528db0b0b6954a99bd3c86f630`). Shared registrar `data-pack/g3/manifest.json` sha256 `8f8be71a4ea16cf9b86d5f134af15f13ca8866fb4df810d3057848ce0c80d477`; `app/pins.json` `g3` repinned. No reader required a schema bump.

Lane B `captured-observations.json` now has 544 entries: cms 40, shortage 4, wdi 6, hsa 492, psg 2. Member sha256 `c6ab73d725d37c9630e0f3f55a7b66ab521cfec1ba81196dcd9c617dfa8d0f20` (710,969 B). `modules.json` unchanged `4a2c4bbe415234e5483dfb6e4af130a238ee9be34a2d3d400eb163db844bf6b0`; `orange-book.json` unchanged `865f5c85f9d6f433d2f8c9f410cf0c40259073341b07af88408a1a0b796433a2`.

- **Competitor: 59 real Track A drugs** (58 new beyond the Norfloxacin sample), 369 rows (123 presentations + 246 holder/manufacturer roles), all Singapore HSA.
- **Regulatory: 59 real Track A drugs** (58 new beyond Norfloxacin), 123 HSA registration rows; plus 2 FDA PSG index rows under unmapped key `B:FDA:METFORMIN`.
- **Market live rows unchanged**: 50 rows across 3 source keys (CMS, shortage, WDI), of which `U:JHC049LO86` is the only roster-keyed real drug; e-GP candidate awards remain local.
- **Scientific: 1 real drug (`U:U188XYD42P`) gains 14 ClinicalTrials.gov rows** (total real trial rows 14). ChEMBL 190 assay rows, 2 molecules and 2 FDA Orange Book presentation references remain; `trials.json` added to lane C members. Scientific fixture sha256 `3b7ff7d805d2e34737165de28ec69050c0e0eb8f8848117851bcd064cbebf7ac`.

## Failures, fixes and limitations

- First ClinicalTrials capture returned `HTTPError 400`: API rejected field name `Allocation` (and related flat design names). Corrected `TRIAL_FIELDS` to `DesignAllocation`, `DesignInterventionModel`, `DesignMasking`, `DesignPrimaryPurpose` and fixed a walrus-shadowing bug in `clinical_trials`. Re-ran capture successfully; recorded raw captures reused only after digest verification.
- HSA full enumeration initially loaded from the old single-page sample path; admission now verifies all six pages and maps only exact Track A single-moiety preferred names (123/5,511 rows). Candidate organisation names passed through unchanged under the Open Data Licence.
- FDA PSG index has 3 distinct matching links; the existing recipe cap keeps 2 and records `truncated=true`. Both are Draft; no recommendation text or PDF verified.
- e-GP parts 3-10 yielded zero retained rows under the existing award projection rules (same expected CSV schema; part 10's known schema/date difference); full raw source sizes and hashes are in the local manifest. No real e-GP facts were placed in the public sidecar; exact CC BY version and project-to-dossier confirmation remain open, and only local review is authorized.
- ASEAN remains link-only. No paid API, GPU or live BigQuery job ran.

## Commands and exit codes

All commands from `C:/Users/User/Desktop/myProject/market-window` unless noted.

| Command | Exit | Result |
| --- | ---: | --- |
| `py -3.12 -B data-pack/g3/c/acquire_science.py --capture g3c-evening` (first run) | 1 | BLOCKED HTTP 400 invalid `fields` name |
| `py -3.12 -B data-pack/g3/c/acquire_science.py --capture g3c-evening` (after fix) | 0 | `trials PASS 14 candidate rows` |
| `py -3.12 -B data-pack/g3/b/acquire.py hsa psg` | 0 | HSA 5,511 rows across six pages; PSG filtered captured |
| `py -3.12 -B data-pack/g3/b/psg_links.py` | 0 | Two draft links saved locally, no PDF fetch |
| `py -3.12 -B data-pack/g3/b/acquire.py egp-recipe asean-link` | 0 | Recipe metadata and official ASEAN URL printed, zero network calls |
| `py -3.12 -B data-pack/thai/recipes/fetch.py --include egp-2568-part-1 ... egp-2568-part-10` | 0 | All ten parts acquired under `local-data/thai-e044e0cbfd3b/` |
| `../_scratch/mw-provider-venv/Scripts/python.exe -B data-pack/g3/c/bigquery_patents.py` | 0 | Q0/Q1/Q2 PASS estimates; all live NOT_RUN |
| `py -3.12 -B data-pack/g3/b/admit.py` | 0 | HSA admitted 123 registrations of 5,511; 544 projected records |
| `py -3.12 -B data-pack/g3/b/build_g3b.py` | 0 | Lane B `mw-g3-b/3` manifest rebuilt |
| `py -3.12 -B data-pack/g3/c/import_trials.py --capture g3c-evening` | 0 | Admitted 14 trial rows |
| `py -3.12 -B data-pack/g3/c/build_fixtures.py --revision 4 --as-of 2026-12-20` | 0 | Lane C `mw-g3-c/4` manifest rebuilt |
| `py -3.12 -B -m pytest -q -p no:cacheprovider data-pack/g3/b data-pack/g3/c` | 0 | 20 passed, 3 skipped |
| `npm run check` (in `app/`) | 0 | Svelte-check 0 errors, 0 warnings |
| `npm test` (in `app/`) | 0 | 315 passed, 19 skipped |
| Playwright g3/a config on staged fixture (`g3/a`, 1 worker) | 0 | 29 passed, 1 skipped |
| Playwright g3/b config on staged fixture (`MW_E2E_G3B=1`, 1 worker) | 0 | 3 passed |
| Playwright g3/c config on staged fixture (`MW_E2E_G3C=1`, 1 worker) | 1 | 2 failed: fixture replay pack lacks Track A/C development cases; expected named Track A base |
| Playwright g3/a config on named Track A pack (`MW_E2E_FULL=1`, `MW_E2E_G3C=1`, 1 worker) | 1 | 248 passed, 20 failed, 41 skipped; **all 19 lane C specs passed**, including `lane.spec.ts`, Scientific/Patent/FTO owner rules. 20 failures are fixture-oriented Portfolio/Overview/print tests against the named roster (3 g3/a Portfolio + 17 pre-existing Overview/print fixture tests), not lane B/C readers. |

No test was weakened; expectations were updated only for the new capture date, edition IDs, full-catalogue HSA locator and captured coverage states. No G3 preview listener remained after the runs.

## Files changed (tracked)

- `data-pack/g3/c/acquire_science.py`, `data-pack/g3/c/import_trials.py`, `data-pack/g3/c/trials.json`, `data-pack/g3/c/scientific-fixture.json`, `data-pack/g3/c/manifest.json`
- `data-pack/g3/b/admit.py`, `data-pack/g3/b/build_g3b.py`, `data-pack/g3/b/README.md`, `data-pack/g3/b/captured-observations.json`, `data-pack/g3/b/source-coverage.json`, `data-pack/g3/b/manifest.json`, `data-pack/g3/b/test_g3b.py`
- `data-pack/g3/manifest.json`, `app/pins.json`
- `app/tests/g3/b/modules.test.ts`, `app/tests/g3/c/lane.test.ts`, `app/tests/g3/c/registered-route.test.ts`
- `app/crates/mw-app-core/src/g3/b.rs`, `app/crates/mw-app-core/src/g3/c.rs`
- `data-pack/thai/recipes/sources.json` (added FY2568 parts 2-9 resource metadata)
- `docs/receipts/MW-P-LIVE1.md`

## Local-data paths written (git-ignored)

`local-data/g3c/science/g3c-evening/trials/` (version, studies, candidate), `local-data/g3c/bigquery/` (metadata and Q0-Q2 dry-run records), `local-data/g3b/` (HSA pages, PSG filtered response and links), `local-data/thai-e044e0cbfd3b/` (FY2568 streamed projections and manifest). Scratch staging and Playwright outputs went to `../_scratch/p-live1/`.

## Follow-up: staging repair and merge gates (20 December 2026)

The first full-run staging was incomplete for the new lane editions. The canonical Playwright staging trees still contained only the old G3 registrar `220857d1...` (`mw-g3-b/2`, `mw-g3-c/3`), while `app/pins.json` and the built bundle referenced registrar `8f8be71a...` (`mw-g3-b/3`, `mw-g3-c/4`). Rebuilt all staging read by the web gates from the updated `data-pack/g3/b` and `data-pack/g3/c` with `node scripts/stage-pack.mjs` (cmd.exe only):

- `local-data/ui-audit/mw-b1/int2-stage/web`: fixture pack (`5fc86cbb...`) + new registrar `8f8be71a...` lanes B `mw-g3-b/3` and C `mw-g3-c/4`.
- `local-data/ui-audit/mw-b1/int2-c-stage/web`: named Track A pack `track-a-20261127` v1.1.0 (`1d805449...`, 1,715,960 B) + new registrar `8f8be71a...` lanes B `mw-g3-b/3` and C `mw-g3-c/4`.
- `app/public`: fixture pack + new registrar `8f8be71a...` lanes B and C. Stale old-registrar directories were removed from these three staging trees.

No test expectation was changed in this follow-up.

| Gate command (from `app/` unless noted; Chromium 1 worker) | Raw exit | Pass | Fail | Skip |
| --- | ---: | ---: | ---: | ---: |
| `npm run check` | 0 | 0 errors, 0 warnings | 0 | 0 |
| `npm test` | 0 | 315 | 0 | 19 |
| (a) `node local-data/ui-audit/p-live1/run_gate.cjs a ...` with `int2-stage` staging, `MW_E2E_FULL=0 MW_E2E_G3B=1 MW_E2E_G3C=0`, `npx playwright test --project=chromium --workers=1` | 0 | **286** | **0** | **23** |
| (a) MW-PW01 `local-data/ui-audit/mw-pw01/probe.cjs` on the same build | 0 | **48/48** (focus 18, wraps 24, studio 6) | 0 | 0 |
| (b) `node local-data/ui-audit/p-live1/run_gate.cjs b ...` with `int2-c-stage` staging, `MW_E2E_FULL=1 MW_E2E_G3B=0 MW_E2E_G3C=1`, `npx playwright test --project=chromium --workers=1` | 1 | **248** | **20** | **41** |

Gate (b) matches main `a870312` (248 passed / 20 failed / 41 skipped). All 19 lane C specs passed, including `lane.spec.ts` (2), Scientific synthetic (4), Patent owner rules (4), FTO owner rules (9), and all lane A/B/G3 integration routes. The remaining 20 failures are the pre-existing fixture-oriented tests on the named roster, unchanged from main:

- `e2e/g3/a/journeys.spec.ts`: Portfolio paste ambiguous/valid (en, th) and Portfolio localized file input (3).
- `e2e/overview-drilldown.spec.ts`: next action/focus (1), links ordered (1), click/Enter/Forward (2), modified click (1), different dossier/history (1), language/theme switch (1), market inline/back (2), patent inline/back (2), FTO inline/back (2) — 13.
- `e2e/print-dossier.spec.ts`: Overview print record en/th light/dark (4).

Gate logs and JSON outputs are retained locally under `local-data/ui-audit/p-live1/a-gate/` and `local-data/ui-audit/p-live1/b-gate/`. No G3 preview listener remained after either gate. No tracked application source changed in this follow-up; only this receipt was updated.
