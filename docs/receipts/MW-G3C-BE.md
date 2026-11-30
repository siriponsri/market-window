# MW-G3C-BE | Scientific, Patent and FTO Workspace

30 November 2026

## Decision

**OFFLINE READY FOR SHARED REGISTRATION.** Lane C implements the G3A interface `mw-g3/1.0.0`. The six pinned development fragments reproduce 17 US grant leads and six unresolved Thai patent and registration checks. The dated edition fixture changes one timeline row. The deterministic local FTO review gates verification and locking by the evidence and scope of each row. The planner deferred remaining live acquisition and BigQuery work to the evening pass.

Decision support only. Qualified counsel determines freedom to operate.

## Register offline edition mw-g3-c/2

A-BE owns the shared registrar and staging. Register `data-pack/g3/c/manifest.json` at **1,400 bytes**, SHA-256 **`89416c75e8d64ad26cbb41b82e654461cdfd4ed753c4fb67ee228d7caeedce94`**, and the six JSON members below for web and embedded/staged native reads. The web and Rust hooks accept the local record store. A-BE implemented the separate current evidence cutoff so the November 27 forecast release can select the November 30 sidecar without exposing it in the historical replay.

C-UI can use the direct development links `#/drug/U%3AU188XYD42P/scientific`, `/patent` and `/fto` under the same drug path. This key is from the development replay and is absent from the frozen Track A roster. Label any shortcuts as development examples. The shared read API can project the direct module routes using the Track A pack without changing its roster. The FTO action payload and local role labels are in [RIGHTS.md](../../data-pack/g3/c/RIGHTS.md).

## Sources

| Source and edition | Rights and disposition | Bytes, rows and digest | Coverage |
| --- | --- | --- | --- |
| EVP, 28 November 2026 | Public bibliographic and listing facts only. Publisher, source version, exact locator and capture digest retained. | 84,084 B output, 23 rows, 60 references. `ec1d34b17450e6b8585f9308597642d670a7bd0059ce2673787f0ccafa10502d`. EVP receipt pin `b2000fb76206725f1cf8807f3c39754688789d641f4618c765ccf6cc8dfc4887`. Per-fragment input bytes and digests are in `patent.json`. | 17 grant leads, six cases. Search dispositions retain blocked and unsubmitted checks. Numeric family IDs and recorded assignee organizations are unknown when absent from the pinned public evidence. |
| Orange Book keyed slice dated 13 November, captured 29 November 2026 | FDA-published structured facts. Separate from the historic listing. Exact key and source locator kept. | 1,104,034 B upstream ZIP, SHA-256 `d4dbc9d85df4fbd78c5e448f130a55b05054f529d2054a46df10735437792241`. B-BE extract 311,720 B, SHA-256 `3986ea0232e1bfdec35e8cbe81dd63410051b5706a3d9e03daa1a7b5c19b29ab`. Lane C output 840,014 B, 736 rows and references, SHA-256 `bd4b0ae3c3a4e9bf1ae35efcd5bdb592494036fd9a6fde0261b731e9e1c07bb5`. | Six public development keys from the ten-key slice. The Scientific view shows independent US references for the 400 mg oral tablet and 0.5% ophthalmic solution. |
| Patent edition comparison, 29 and 30 November 2026 | Market Window original fictional fixture, Apache-2.0. | 2,413 B, two snapshots of one row. SHA-256 `156ea1fa790e1837bae2865796de092076fb7327c780de334a99f08310fc5b86`. | One synthetic supersession with both source locators. |
| FTO workspace, 29 and 30 November 2026 | Market Window original fictional spans, Apache-2.0. Judicial and FDA comparison references are link-only. | 13,676 B, two views of five rows. SHA-256 `f300d07702aec027adb7bf6e1f2ad434310106c8843acea9ebe9dc785bcc6c8e`. | Two reviewable dependencies, missing parent lookup, route mismatch and unresolved Thai referral. |
| Scientific fixture, 30 November 2026 | Market Window original fictional illustration, Apache-2.0. | 4,750 B, five rows. SHA-256 `28cc08b5e49c604aee777d86175feb4a4d89f49d2b1732d492e63606826e11db`. | Base, salt, two routes, no-results trial and R&D action. |
| ChEMBL 37, local mirror of the official EMBL-EBI release | Separate CC BY-SA 3.0 extract with attribution. | Archive 5,764,252,857 B, SHA-256 33c203740555f96067710cdfc1c3c55d890660e5908ec5cbf5817492c290d281. Admitted 253,985 B, 192 rows, SHA-256 a11fa816436cc479e7367d8acbc0f4c28a34be1a6a71f1a8bedc750c20616ccd. | **CAPTURED-SCOPED OFFLINE**. CHEMBL32 base, 100 activities. CHEMBL1200735 hydrochloride, 90 activities. The salt record points to CHEMBL32. The initial live discovery probe returned HTTP 500. |
| ClinicalTrials.gov API 2.0.5, data timestamp 2026-11-27T10:00:05 | NLM factual registry fields and links under NLM terms. | Version endpoint responded. No raw study data retained or admitted. | **PENDING-EVENING**. Up to 25 studies. |

## ChEMBL 37 extraction and query ledger

The archive digest matched the official checksum entry. The extractor stream-wrote only the 30,480,314,368 B SQLite member and opened it read-only. Free space immediately before extraction was 46,770,667,520 B against the 37,580,963,840 B minimum. The extractor deleted the database on close. A separate path check confirmed its absence. Free space after deletion was 53,089,075,200 B. The bounded extract preserves assay, target and document identifiers, measurement types, values, relations and units. An assay alone supplies no formulation or clinical result.

| SQLite query | SQL SHA-256 | Parameter SHA-256 | Rows |
| --- | --- | --- | --- |
| Base identity and hierarchy | 1c3773557f899a43621f7e0c69f6d427734cabd7c104c60b059f38eb5f099a73 | 92afa22fee570a64ceb508cc2cf2b1b700ab402fedfbd4daba1d3ff75db02763 | 1 |
| Salt identity and hierarchy | 1c3773557f899a43621f7e0c69f6d427734cabd7c104c60b059f38eb5f099a73 | e0c38bfe1cba74c71554163a57de34fa86f2a09f2fce6d0cc92dbe11cf21b2db | 1 |
| Base activities in activity ID order | 663ba8c4e1f1771f296e7628cd5b142d5b20a4f823cc36a62f02a07e2823ab67 | 9a3e626214bf7267a976e0b9bef9a393ffc3d280fcaa9860b3b3564ff57ec8eb | 100 |
| Salt activities in activity ID order | 663ba8c4e1f1771f296e7628cd5b142d5b20a4f823cc36a62f02a07e2823ab67 | 7fdf958617d68bdc60fcf436724e419a1145d1090ab4a1c6bb4c30d1387e2cd2 | 90 |

## BigQuery ledger

No `tables.get`, dry run or live execution for this card. **0 live jobs, 0 billed bytes, 25,000,000,000 bytes of the card envelope unused.** Shared free allowance is unverified. The spend ledger has no C rows. The earlier provider smoke used a different statement outside this card.

| Statement | Binding and projection | SQL hash, parameter hash, estimate, live job |
| --- | --- | --- |
| Q0 | US shape sample, 0.01% sampled blocks, 8 rows maximum. | **PENDING-EVENING**. Final hashes, estimate and job ID absent. |
| Q1 | All 17 exact public development grant identifiers bound as `@us_grants`. | **PENDING-EVENING**. Final hashes, estimate and job ID absent. |
| Q2 | US/WO/TH follow-up bound as `@families`. Typed empty initial dry-run binding until exact Q1 family matches exist. | **PENDING-EVENING**. Final hashes, estimate and job ID absent. |

## Commands and verification

| Command | Result |
| --- | --- |
| `rtk proxy py -3.12 -B data-pack/g3/c/build_replay.py C:/Users/User/Desktop/myProject/_worktrees/ptp-loe-bench` | PASS, exit 0. First attempt exited 1 while selecting the listing source instead of the explicit family reference. Corrected and reran. |
| `rtk proxy py -3.12 -B data-pack/g3/c/import_orange_book.py data-pack/g3/b/orange-book.json --sha256 3986ea0232e1bfdec35e8cbe81dd63410051b5706a3d9e03daa1a7b5c19b29ab` | PASS, 736 rows, exit 0. |
| `rtk proxy py -3.12 -B data-pack/g3/c/extract_chembl37.py <owner-provided local mirror>` | PASS, 192 rows, database removed, exit 0. |
| `rtk proxy py -3.12 -B data-pack/g3/c/build_fixtures.py --revision 2` | PASS, exit 0. |
| `rtk proxy ../_scratch/mw-provider-venv/Scripts/python.exe -B -m unittest discover -s data-pack/g3/c -p test_adapters.py -v` | PASS, 8/8, exit 0. |
| From `app`, `rtk proxy npm.cmd test -- tests/g3/c/lane.test.ts` | PASS, 9/9 on revision 2 input, exit 0. Initial run exited 1 with a TypeScript parse error. Corrected and reran. |
| From `app`, `rtk proxy C:/Users/User/.cargo/bin/cargo.exe test --locked -p mw-app-core g3::c::tests` with the assigned `CARGO_TARGET_DIR` | PASS, four tests, one explicit integration test ignored, exit 0. Initial build exited 101 during a concurrent registrar cutover. A-BE corrected the shared dispatch. |
| From `app`, `rtk proxy npm.cmd run check` | PASS, zero errors and warnings, exit 0. |
| From `app`, `rtk proxy C:/Users/User/.cargo/bin/cargo.exe test --locked -p mw-app-core g3::c::tests::registered_native_command_uses_the_projected_review_scope -- --ignored` | PASS, 1/1, exit 0, with the verified Track A base and a scratch-only registry pin for lane C revision 2. |
| From `app`, Playwright `test --config e2e/g3/c/playwright.config.ts --list` | PASS, two tests discovered, exit 0. Browser route and accessibility execution **NOT_RUN** while the shared revision 2 pin and FTO view are pending. |

The registered web reader passed 10/10 and the registered Rust action test passed 1/1 with the named full Track A pack on lane C revision 1. Both exited 0. The revision 2 native command path exercised the actual ChEMBL and FDA observations, scoped FTO actions and the earlier evidence date using the isolated registry. The revision 2 shared embedded registration and production web read remain **NOT_RUN** until A-BE switches the pins.

The isolated native test used the named Track A directory as MW_FULL_PACK_DIR, its assigned CARGO_TARGET_DIR, and MW_G3C_TEST_DIR and MW_G3C_TEST_PINS under ../_scratch/g3c/native-pin-check. The temporary registry root SHA-256 was ba042d51bc0e5c14739a6c889f78895d619c5ccf01227d0ef17f8dfd2b369882.

## Acceptance

| Expected | Actual |
| --- | --- |
| Separate salt and base, two routes, strength, target and unit, trial design/population/endpoint/results, R&D referral | **PASS**, offline data and fixture. The ChEMBL extract preserves the two related molecules and FDA distinguishes the two presentations. The trial shows no results and no efficacy estimate. Plant capability remains a local input. |
| 17 US grants, six Thai case gaps | **PASS**, pinned replay. 17 unique grant publications, national patent and registration statuses unresolved, Thai publication number unset in all six. |
| A changed timeline, with the prior edition recoverable | **PASS**, fixture. `2030-01-15` is reproduced by the original snapshot. The superseding snapshot reads `2030-03-15` and links both editions. |
| Reject ophthalmic scope, retain both sources, export the owned unresolved Thai referral | **PASS**, fixture. Both source locators remain reachable, verification is blocked for the mismatch and missing parent, and the scoped export preserves the assigned owner. The synthetic private sentinel is absent from the export. |
| Verify before lock and reopen only dependent rows | **PASS**, fixture in TypeScript and Rust. Both original rows lock after verification. The later snapshot reopens the changed dependency and retains the unrelated lock. The old version still reads its scoped lock. |

## Files

- `data-pack/g3/c/` contains the pinned replay, Orange Book import, edition and scientific fixtures, candidate acquisition scripts, notices and Python tests.
- `app/src/lib/g3/c/index.ts` and `app/crates/mw-app-core/src/g3/c.rs` implement the lane hooks.
- `app/tests/g3/c/` and `app/e2e/g3/c/` contain offline unit checks and gated browser tests.
- This receipt is the card checkpoint. Shared files, protected TEST material and Git history were outside the card writes.

## PENDING-EVENING commands

From the repository root. The conditional partition window is 1980-01-01 inclusive to 2026-12-01 exclusive. Keep successful captures in the same ignored capture directory on a bounded retry.

```powershell
rtk proxy py -3.12 -B data-pack/g3/c/acquire_science.py --capture g3c-evening
rtk proxy ../_scratch/mw-provider-venv/Scripts/python.exe -B data-pack/g3/c/bigquery_patents.py
```

The BigQuery command defaults to metadata and dry runs. A later live invocation adds the independently verified free allowance using `--verified-free-bytes`. If dispatch is uncertain, use `--reconcile` and do not submit again. After exact jobs settle, run `rtk proxy py -3.12 -B data-pack/g3/c/project_bigquery.py` to produce a local, allowlisted candidate. D53 A06 governs local review.

## Next action

A-BE repins and embeds lane C revision 2, including the new ChEMBL member, then reruns the registered commands for this edition. C-UI uses the published row contract and direct development links for the pending route checks.

## Round 2

Lane C edition `mw-g3-c/3` keeps the shared wire version `mw-g3/1.0.0` and the same six filenames. The lane manifest is **1,400 bytes**, SHA-256 **`cd209735c0223f618a9118c795a4796a28dd5ede95e6424291083f5ba76feefd`**. A-BE should repin this descriptor and all six members listed in it. Only lane C evidence metadata and reader/test paths changed.

| Field | Behavior |
| --- | --- |
| `sources[].license` and `sources[].termsUrl` | Names and links for the admitted FDA, ChEMBL and fixture evidence. Null where rights or terms are unverified. Reachable references carry the fields into FTO referral exports. |
| `sources[].coverageState` | Same vocabulary as B. `CAPTURED-SCOPED` for admitted data and dated replay facts, `NOT_RUN` for synthetic evidence, `SOURCE-UNAVAILABLE` for blocked registry sources. |
| `memberCoverage["trials.json"]` | ClinicalTrials.gov reports `PENDING-EVENING` as of 2026-11-30, independently of whether a target has a trial row. The record includes issuer and terms URL. An earlier cutoff omits the coverage entry. |
| `openTasks[].id` and `openTasks[].labelKey` | `review/<rowId>` remains stable across verification and reopening. A language-independent `fto.<reviewStatus>` key accompanies the existing English label. The referral task returns the same ID and key. |

Existing source IDs, content digests, locators and FTO revision tokens remain valid. The dates and family IDs missing from the admitted patent source remain unresolved. Global routing and the production FTO cutoff control belong to the shared host.

ClinicalTrials.gov acquisition and BigQuery Q0–Q2 remain **PENDING-EVENING**. BigQuery ran zero jobs and billed zero bytes in Round 2.

### Round 2 verification

Run the Python commands from the repository root and the app commands from `app/`.

| Command | Observed |
| --- | --- |
| `py -3.12 -B data-pack/g3/c/build_fixtures.py --revision 3` | PASS, exit 0. Repeated rebuild reproduced the manifest digest and all six member pins. |
| `py -3.12 -B -m pytest -q -rs -p no:cacheprovider data-pack/g3/c` | PASS, 6 passed, 3 skipped, exit 0. Each BigQuery recipe test reported that google-cloud-bigquery is not installed and named the provider venv. |
| `../_scratch/mw-provider-venv/Scripts/python.exe -B -m unittest discover -s data-pack/g3/c -p test_adapters.py -v` | PASS, 9 passed, exit 0. All three BigQuery recipe tests ran. |
| `npm test -- tests/g3/c` | PASS, 9 passed, 2 shared-route tests skipped without a configured Track A pack, exit 0. |
| `npm run check` | PASS, zero errors and warnings, exit 0. |
| `cargo test --locked -p mw-app-core --lib g3::c::tests` | PASS, 4 passed and 1 staged-route test ignored, exit 0. Used the assigned scratch cargo target. |
| `cargo build --locked -p mw-app-core --bin mw-app-json` | PASS, exit 0, in the assigned scratch cargo target. |
| `node tests/g3/c/parity.mjs CORE_BINARY SCRATCH_DIR TRACK_A_PACK` | PASS, all 6 full TypeScript and Rust projections equal, exit 0. Compared current and earlier Scientific and FTO views plus Patent in TH and US. Used the named Track A fixture and an isolated lane C registry under `../_scratch/g3c/round-2-parity`. |
| `cargo test --locked -p mw-app-core --lib g3::c::tests::registered_native_command_uses_the_projected_review_scope -- --ignored` | PASS, 1 passed, exit 0. Used the same Track A pack, staged C registry and test pins from the parity command. |

The isolated registry verified the final descriptor and all member bytes. Production web route tests and Playwright remain **NOT_RUN** for this edition pending the A-BE shared repin. The application test above used the same library entry point as native reads and actions.
