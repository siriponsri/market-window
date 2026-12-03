# MW-RP-SEARCH | P05 executed search records

3 December 2026. **PASS at the module and synthetic fixture boundary.** Runtime integration **NOT_RUN**.

## Decision

Read a case's recorded search scope from admitted evidence. Select the exact `caseId` and preserve row order, source ID, market, state, snapshot, coverage end, execution date, terms, filters, index edition, depth, count unit, reason and trace IDs. Undocumented metadata is explicit null. One source and market may have multiple recorded queries, each with a distinct row ID.

| Recorded state | Count | Required evidence |
|---|---:|---|
| `EXECUTED_ZERO_HITS` | 0 | Completed query with a documented zero and unit |
| `EXECUTED_WITH_HITS` | Positive integer | Completed query with a documented count and unit |
| `BLOCKED_SOURCE` | null | Recorded source blocker and reason |
| `EXCLUDED_MARKET` | null | Recorded market exclusion |
| `NOT_RUN_QUERY` | null | Recorded unrun query |

Missing or invalid case records produce no projection. Ambiguous identifiers, unsupported or contradictory rows and missing trace IDs withhold the selected case. An explicit empty record stays empty. Counts describe the recorded source, market and query. A zero-hit search does not establish that no patents exist.

## Evidence checked

The Patent-to-Pilot paths below are relative to its research lane. This card read the listed records locally. The BE exporter owns canonical blob and receipt hash verification, rights admission and the sealed public projection.

| Source locator | P05 interpretation |
|---|---|
| `docs/v2/product/PANE-REQUIREMENTS.md`, P05 | Copy recorded scope and retain executed and gap states. Search execution is deferred. |
| `docs/v2/solo/PV-SEARCH-SPEC.md`, Selection and projection and Executable lock. `docs/v2/solo/pv/summary.json`, `/snapshot_coverage_end` and `/molecules/{amlodipine,atorvastatin,metformin}/grant_count`. `docs/v2/receipts/S5-pv-evidence.md`, Results and Scope and limits. | S5 reports 83, 70 and 172 US grants under the locked ingredient title or abstract and IPC filters. Coverage ends 2025-12-30. Acquisition was 16–18 November 2026. The census scanned the snapshot. The 15-record sample cap describes the sample projection. Preserve the ingredient-level US scope and the unrun legal-status, term and claim checks. |
| `docs/v2/receipts/S2b-fine-import.md`, Persisted CPU BM25 and ENGINEERING_SMOKE | The train-only v1.1 index contains 160,567 passages. The five locked queries searched the permitted index at top-ten reporting depth. Coverage end is undocumented because the schema omits publication dates. Passage results describe development engineering smoke. Independent evaluation remains NOT_RUN. |
| `docs/v2/receipts/W23-index.md`, Development split and field admission | Corpus admission was blocked because the mixed archive lacked a separately deliverable development corpus or label-free assignment. Zero eligible passages describes admission. Query hit count stays null. S2b's separate smoke does not replace the W23 disposition. |

The fixture cases, traces and counts are synthetic. No raw patent records, claim text, protected data or live lookup results were copied. The module makes no case association for general S5, S2b or W23 evidence.

## Verification

| Check | Result |
|---|---|
| Vitest 5.1.2 | **PASS**, 5 tests in one file. Ran `vitest run tests/workflow/search` in a scratch copy of the app's package and Vite config, using `npm ci --offline --ignore-scripts --no-audit --no-fund` with cached packages. |
| TypeScript | **PASS**, `tsc -p tsconfig.json` in the same scratch copy using the app configuration. |
| Rust | **PASS**, 5 tests. Ran `cargo test --offline --target-dir <unique-scratch-target> search::tests` in a scratch crate using the app's serde_json version and features and importing the actual `search.rs` by path. The module's inline tests read the same fixture file as Vitest. |
| Direct JSON parity | **PASS**, 17 of 17 inputs matched after decoding JSON. Covered populated, other, empty and absent cases, duplicate records and rows, and all malformed row variants in the fixture. |
| Publication and product runtime | **NOT_RUN**. No Git commands, network or paid compute. Repository registrars and product runtime were outside the card paths. |

The first PowerShell runner returned no Cargo test output. Re-running the resolved Cargo executable directly with an explicit unique target directory produced the counts above. The local toolchain did not have rustfmt installed.

## MW-RP-BE wiring

- Import `readSearchRecord(records, caseId)` from `app/src/lib/workflow/search.ts`. Register `workflow::search` in mw-app-core and invoke `read_search_record(&records, case_id)`. The same JSON input is an array of `{caseId, rows}`. The output is `{caseId, rows, notice}` or null.
- Build rows from the sealed, allowlisted projection and pass them only after verifying the active case binding, evidence cutoff, source and receipt pins, and trace resolution. Carry a row's `traceIds` through the same trace lookup used by the pane. Keep unbound research general. Pass explicit reviewed states through unchanged.
- Surface the selected case's audit trail through the Patent adapter and make the same scoped rows available to FTO Workspace. Preserve an absent or unavailable projection as a gap. Keep the notice adjacent to the results in both languages and print.
- After registration, run `cargo test --offline -p mw-app-core workflow::search::tests` with an isolated target. Exercise the sealed web and Tauri paths, including stale binding, absent edition and failed trace resolution.

## Owned files

- [TypeScript projection](../../app/src/lib/workflow/search.ts)
- [Rust projection and inline tests](../../app/crates/mw-app-core/src/workflow/search.rs)
- [Shared synthetic fixtures](../../app/tests/workflow/search/fixtures.json)
- [Vitest coverage](../../app/tests/workflow/search/search.test.ts)
