# MW-G3A-BE | Portfolio, Scout and Business Studio

30 November 2026

## Decision

Use the verified G2 pack for frozen order and permit a separately pinned fictional G3 lane A sidecar. Keep company imports, review inputs and scenarios on the local device. G3 comparisons are untested.

## Interface v1 published

Version `mw-g3/1.0.0`.

- `app/src/lib/g3/index.ts`: read and action contract, stable module and Portfolio routes.
- `data-pack/g3/a/{portfolio,scout,studio,manifest}.json`: hand-checkable examples and member pins.
- `data-pack/g3/{SPEC.md,manifest.json}`: sibling adapter interfaces and lane registration.
- `app/crates/mw-app-core/src/g3/{mod,b,c}.rs`: Rust registration scaffold. Lane owners take over their stubs from this checkpoint.

Next action: wire local portfolio matching, frozen Scout computation and decimal Studio calculations to the shared command contract.


## Implementation and registration

- `app/src/lib/g3/a/{portfolio,calculate,index,registry}.ts` supplies UTF-8 CSV preview and resolution, frozen Scout rankings, bounded preferences, decimal Studio arithmetic and storage scoped by lane.
- `app/src/lib/{backend,contract,commandViews}.ts` and `app/src/lib/g3/index.ts` expose `Backend.g3` on both clients. The existing pack reader still opens G2 v1 and the separate replay.
- `app/crates/mw-app-core/src/{lib,main}.rs`, `app/crates/mw-app-core/src/g3/{mod,a}.rs` and `app/src-tauri/src/lib.rs` wire Rust calculation, projection and command dispatch. The lane owners took over their B/C stubs after the first checkpoint.
- `app/pins.json`, `app/scripts/{stage-pack,parity}.mjs` and `data-pack/g3/manifest.json` register all three offline sidecars. Lane A manifest SHA-256 is `ecbc55567308b7bc383fe0b5970b55c44de4827d568b2fe06c621763ab512e88`. B is `71c8fc026baba106a020ed153745ca1e7ffb26cd606ace538ef90e0c7e5f2c66`. C is `f0be83f3e5884076633653d80f1c5e3577ccdfc4879963479493d501feae81fb`. Registrar SHA-256 is `5b8b6d324d81c23323f010cb0b0bb64d880d28da0c7929e3f40a7bc0c69eccf4`.
- `data-pack/g3/a/test_seed.py`, `app/tests/g3/a/workflows.test.ts`, `app/e2e/g3/a/{journeys.spec,playwright.config}.ts` and the unit tests in `g3/a.rs` exercise the acceptance values and privacy boundary.

Web assets live under `g3/<registrar digest>/`. Staging checks the complete manifest inventory before publishing the new digest directory by rename. Existing editions remain mounted at their original digest. For a distribution that carries one edition, build from a fresh stage. Desktop ships the same pinned bytes embedded in the Rust command crate. Its local WebView store holds lane records. Native FTO reads receive the record map, so opening a row again can recover earlier scoped locks.

The forecast cutoff selects the frozen roster. Current Track A module evidence defaults to the verified sidecar date. `evidenceCutoff` optionally opens an earlier current-dossier view. B accepts `ALL` and the current-evidence rule for the explicitly fictional dossier IDs. C receives the scoped cutoff and local records. G2 historical replay keeps the existing decide-first API and separate reveal pins.

## Acceptance observations

| Case | Expected | Observed |
| --- | --- | --- |
| Portfolio CSV and reopen | Known, duplicate, ambiguous, unmatched and invalid rows with Thai text and physical line numbers | PASS. Production UI showed all five states after upload and refresh. Removal cleared the sentinel from storage. Requests and default referral projection excluded private sentinels. |
| Scout confirmed | 50/25/25, W = 0.8, T = 1, F = 0 gives 65/100 | PASS in Rust, TypeScript, JSON parity and the production UI. The fictional reviewer input uses the released finafloxacin rank 131, with W = 1040/1300 on the complete 24-month Track A roster. |
| Scout incomplete | With T unknown, 40 to 65 and needs evidence | PASS in the same layers and on the production dossier in a distinct labelled fictional case. The two cases stay outside the global candidate roster. |
| Scout native order | Both horizons retain rank, tie membership and queue; weights and target affect only preference | PASS in the complete 651-row parity checks for each horizon and the 24-month browser action. The API supports 12 and 24 months. The G3A screen uses 24 months. |
| Studio base | THB 100,000 revenue, 40,000 contribution, 15,000 net, 75% ROI, 625 units | PASS in fixture arithmetic, Rust, TypeScript, parity and the production screen. |
| Studio variants, edge cases and copy | Separate base/downside/delayed IDs, missing units block, zero investment undefined, nonpositive margin unreachable, dated FX validates, source survives copy | PASS. Browser copied base version 1, changed the new copy to THB 105/unit and reopened revenue 105,000 beside original price 100. Downside computed 962 break-even units and delayed computed 625. |
| Shared registration | B returns US/SG/TH in the fictional ALL query, C current FTO opens and older cutoff hides future rows | PASS in the shared reader and Rust JSON comparison. B preview returned allowlisted data and excluded a private sentinel. G2 replay excluded later-module fields. |

## Verification

Run the Python commands at repository root. Run the app commands from `app/`. On Windows, invoke cargo at `$env:USERPROFILE/.cargo/bin/cargo.exe`. Run with `MW_FULL_PACK_DIR` set to the named Track A 1.1.0 pack. This run used base digest `1d805449d78fb10eef478d269bd50ec0b5f73ef38f02df88fc769b11fc1f688a`. Cargo target, staging, web build and Playwright paths were outside the repository. Playwright used headless Chromium on 5181.

| Command | Status and raw exit |
| --- | --- |
| `rtk proxy py -3 -I data-pack/g3/a/test_seed.py` and `rtk proxy py -3 -I data-pack/thai/test_thai_pack.py` | PASS, 4/4 and 5/5, exit 0 each. An initial pytest call exited 1 because the interpreter lacked that module. |
| `rtk proxy npm test` with `MW_FULL_PACK_DIR` and `MW_APP_JSON` | PASS, 83/83 across eight files in final named-pack run, exit 0. This supersedes both concurrent digest/copy failures in the B receipt. |
| `rtk proxy npm run check` | PASS, zero errors and warnings in the integrated check. Early checks hit the C syntax edit while that file was being written. |
| `rtk proxy cargo test --locked --offline -p mw-app-core` and `rtk proxy cargo build --locked --offline -p mw-app-core` | PASS, 22/22 Rust tests and compiled CLI, exit 0 each. An early dispatch tuple inference failure exited 101 and was fixed. |
| `rtk proxy node scripts/parity.mjs fixture <mw-app-json>` and `rtk proxy node scripts/parity.mjs $env:MW_FULL_PACK_DIR <mw-app-json>` | PASS, 32/32 and 34/34, both exit 0. |
| `rtk proxy node scripts/stage-pack.mjs $env:MW_FULL_PACK_DIR both` | PASS, exit 0. Both targets received the pinned assets, base 1,715,960 B, replay default 16,306 B and separate reveals 5,390 B. A tampered staged Studio member in an isolated fixture target gave the expected raw exit 1. The base manifest and prior directory stayed byte-identical. |
| `rtk proxy node node_modules/@playwright/test/cli.js test --config e2e/g3/a/playwright.config.ts --workers=2` with `MW_E2E_FULL=1` | FAIL, 63 passed, 3 failed, 5 skipped, exit 1 on the production preview. All four G3A functional journeys passed. Two 390 px audits failed axe on the same Studio scroll container. The pre-G3 Market stub assertion also failed after the real Market view took its route. The earlier dev run had the same blockers. |
| `rtk proxy cargo check --locked --offline -p market-window` | PASS, exit 0. The first attempt exited 101 because GNU `dlltool.exe` was absent from PATH. The successful retry prepended the installed WinLibs `mingw64/bin` and set `TAURI_CONFIG` to the scratch frontend and staged base/replay resources. The WebView was not launched. |

## Requests and open items

- **A-UI** owns `Studio.svelte`. Make the comparison table wrapper `.cmp > .twrap` keyboard-focusable with an accessible name, then rerun the two 390 px axe cases. Verify scroll interaction with keyboard in both languages.
- **Planner or assigned test owner** owns the legacy test at `app/e2e/journey.spec.ts:97`. Update it for the real Market route and keep the back-navigation assertion. It currently requires the retired heading “Market is not built yet.”
- **B-UI / dispatch owner** can request `ALL` where the Market or Regulatory view needs a cross-country projection. The shared A host requests TH. The G3B isolated acceptance routes need their owned integration run. **C-UI** can use the optional evidence cutoff and FTO record hooks with the pinned fixture. B and C full route suites were gated and skipped in this run.
- **NOT_RUN** for desktop WebView launch, clean install, macOS, evening external source refresh and outbound sharing. No provider call, paid usage or external release occurred on this card.

Next action: rerun the production Playwright suite after the Studio keyboard fix and the legacy Market assertion update.

## Round 2

Host props bump from `mw-g3/view-props/1.0.0` to `mw-g3/view-props/1.1.0`. The dossier host and all registered G3 views consume the props. Regulatory can use `evidenceCutoff`, `release` and `territory` for its local preview. The wire envelope and sidecar pins retain `mw-g3/1.0.0`.

The shared default selects `ALL` for Market, Competitor and Regulatory so the verified fixture can show each jurisdiction in its own row. Competitor's fixture roles are under Singapore. The shared default selects `TH` for other lanes. The UI owner applies the defaults and props in the production host. The integration pass covers the planner's Studio focus fix and the Market route with its back link.

The reader contract and helpers are published in `app/src/lib/g3/{index.ts,a/registry.ts}`. The UI host may import `ModuleViewScope`, call `defaultModuleTerritory(slug)` for the request and spread `moduleViewScope(summary.kind, query, view)` into the loaded view. For cross-case Patent, wire `PATENT_REPLAY_ROUTE` (`#/patent`) to `module: "patent"` and omit `drugId`. A current Track A read gives the scoped 17 grants and six Thai lookups. The shell route and Regulatory button are UI-owned.

Alias confirmation is **DEFERRED**. Lane B currently exposes an alias proposal and a reviewer task. Its web and Rust readers do not project persisted adjudication, and its action hook has no confirmation contract. Adding the action in the shared layer would require a second implementation of Lane B review rules and could diverge between web and Tauri. A subsequent Lane B contract needs a verified row revision, scoped persistence, a read projection and an approved UI action.

### Registration and verification

Verified every member from the B and C handoff manifests. Registered `mw-g3-b/2` (1,165 bytes, `420c7f8fc499295eb47937b5466946ff7df88724f3fba6d443a0b7690ab14df5`) and `mw-g3-c/2` (1,400 bytes, `89416c75e8d64ad26cbb41b82e654461cdfd4ed753c4fb67ee228d7caeedce94`) under the shared registrar `bfb442c929793061e868aa4086a77cc536214d5a9cf2ef3d5d5bfee91ed65980`. `c/chembl.json` is now included in the verified native inventory. The manifest-driven web stage copies the same member. The first staging attempt rejected the earlier registrar's mismatched lane manifests (exit 1). Staging both fixture and named bases passed after changing the registrar (exit 0 each).

The web and native Regulatory action check the supplied release against the active query and verified edition. A stale release is refused. The TypeScript test sends the intended host props into the actual preview action and checks the return cutoff and a private sentinel. A scoped `ALL` query produced US, Singapore, TH and ASEAN rows, and a non-B `ALL` query failed validation. Current Track A cross-case Patent returned 17 US grant rows over six cases and six Thai lookups with JSON equality in the web and Rust command. The same query at an earlier replay date returned no rows or source references.

| Command and scope | Result |
| --- | --- |
| `rtk proxy py -3 -I data-pack/g3/a/test_seed.py` | 4 passed, exit 0. |
| `rtk proxy npm test` with named base and `MW_APP_JSON` | 85 passed, 0 failed, 0 skipped, exit 0 on the B2/C2 registrar. Before repinning, 80 passed and four shared-path checks failed with incompatible editions, exit 1. |
| `rtk proxy npm run check` | 0 errors, 0 warnings, exit 0. |
| `rtk proxy cargo test --locked --offline -p mw-app-core` and the separate `g3::c::tests::registered_native_command_uses_the_projected_review_scope -- --ignored` check | Main 23 passed, 0 failed, 1 ignored, exit 0. The explicit registered C check passed 1/1, exit 0. `cargo build --locked --offline -p mw-app-core` exited 0. |
| `rtk proxy node scripts/parity.mjs fixture <mw-app-json>` and the same command with the named pack | 32/32 and 34/34, exit 0 each. |
| `rtk proxy node node_modules/@playwright/test/cli.js test --config e2e/g3/a/playwright.config.ts --workers=2` on named Track A, C enabled | **68 passed, 0 failed, 12 skipped, exit 0**. Scientific-to-Patent navigation and the FTO narrow audit passed. Fixture-only B tests account for the skips. The legacy Market navigation and Studio keyboard fixes passed. |
| Same Playwright suite on the five-drug fixture with B enabled | Initial production run **75 passed, 2 failed, 3 skipped, exit 1**. The new Market test had an ambiguous period locator and the Regulatory test used a case-sensitive substring. Both were corrected. Rerunning the prior production build with the cross-territory host on the same B2/C2 data using the scratch `playwright-fixture-snapshot.config.cjs` gave **77 passed, 0 failed, 3 skipped, exit 0**. A scratch .ts wrapper hit a Playwright module-loader error (exit 1 before tests), so the rerun used a CJS wrapper. |

The fixture run exercised the normal dossier rail. Market kept suppressed, missing, reported-zero and after-observation states separate, counted FIC-001 once and left FIC-002's THB 9,000 at tender level. Competitor displayed 2/1/2/1. Regulatory showed four jurisdictions and two unresolved Thai fields. In English and Thai, all three routes passed axe, viewport and element bounds at 390, 1280 and 1440 px. The drawer opened from the source button with Enter, showed the pinned locator and returned focus on Escape. The fixture does not hold Track A calibration or development C cases, which accounts for its three skips.

Per the planner's ownership correction, A-BE removed its prototype edits to `ModuleHost.svelte` after the fixture production build. Its recorded green fixture rerun used that build. The current source checkout needs the UI-owned adoption before treating the same fixture result as integrated. The proposed global `#/patent` route also awaits UI ownership. The Regulatory preview is exercised at the reader contract; the button remains a UI deliverable.

### Final pins and production reruns

The final shared registrar is `220857d13939fd3baf719ed0d0994dd3d7c14474228d1956caab92afc4e8c26e`. B remains `mw-g3-b/2`. C advances to `mw-g3-c/3` at 1,400 bytes and SHA-256 `cd209735c0223f618a9118c795a4796a28dd5ede95e6424291083f5ba76feefd`. All six C members match their descriptor and native include list. This includes the scoped ChEMBL projection with the landed C provenance fields.

| Final B2/C3 rerun | Pass / fail / skip | Raw exit |
| --- | --- | --- |
| `node scripts/stage-pack.mjs <named pack> both` and `node scripts/stage-pack.mjs fixture web` | Both stages verified and copied the pinned members | 0 each |
| `py -3 -I data-pack/g3/a/test_seed.py` | 4 / 0 / 0 | 0 |
| `npm test` with named pack and current native CLI | 85 / 0 / 0, including both C registered routes and the cross-case Patent reader | 0 |
| `npm run check` | Zero errors and warnings | 0 |
| `cargo test --locked --offline -p mw-app-core` | 23 / 0 / 1 ignored | 0 |
| `cargo test --locked --offline -p mw-app-core g3::c::tests::registered_native_command_uses_the_projected_review_scope -- --ignored` | 1 / 0 / 0 for the separately selected check | 0 |
| `cargo build --locked --offline -p mw-app-core` | Native command binary compiled | 0 |
| `node scripts/parity.mjs fixture <mw-app-json>` and `node scripts/parity.mjs <named pack> <mw-app-json>` | 32 / 0 / 0 and 34 / 0 / 0 | 0 each |
| `cargo check --locked --offline -p market-window` with the staged frontend and desktop resources | Tauri compile passed | 0 |
| Full production Playwright, named Track A, C enabled | 68 / 0 / 12 | 0 |
| Full production Playwright, five-drug fixture, B enabled, current checkout | 65 / 12 / 3 | 1 |

The final named run includes Scientific, Patent and FTO, plus all A functional and bilingual accessibility checks. The final fixture failures are the twelve B-dependent journeys. Production ModuleHost still sends `TH`. It therefore omits the US Market series, Singapore Competitor rows, and US, Singapore and ASEAN Regulatory rows. The saved cross-territory build passed those same journeys on B2. This identifies the remaining integration dependency in the host. The other fixture checks passed. Full-run logs are in `../_scratch/g3a/round2/` as `named-c3-playwright.log`, `fixture-c3-playwright.log` and `fixture-snapshot-playwright.log`.

Both production browser commands were `node node_modules/@playwright/test/cli.js test --config e2e/g3/a/playwright.config.ts --workers=2`. Use `MW_E2E_FULL=1, MW_E2E_G3B=0, MW_E2E_G3C=1` on the named pack and `MW_E2E_FULL=0, MW_E2E_G3B=1, MW_E2E_G3C=0` on the five-drug fixture. Staging, build and test outputs stayed in scratch.

Next action: rerun the fixture suite after the UI-owned host applies `defaultModuleTerritory(slug)` and the published view scope. Validate `#/patent` separately after the UI route is connected.
