# MW-RP-BE research evidence reader

**3 December 2026. Backend ready for planner review.** Frozen wire version `mw-research/1.0.0`, sealed edition `research-v1`, research revision `848e8a744e3185f0b52f028ed6d8f54a12c1aeac`. The Web and native readers require the active base manifest digest and the sealed research edition. Case use also requires the five-field binding. General evidence has its own date and scope. [Plan](../plan/RESEARCH-PANE-PLAN.md) · [Contract signal](MW-RP-BE-CONTRACT-READY.md) · [Pack specification](../../data-pack/research/SPEC.md)

## Checked evidence

| Check | Result |
|---|---|
| `py -3 -I data-pack/research/export.py <lane-root> --revision 848e8a744e3185f0b52f028ed6d8f54a12c1aeac --output <fresh-output>` | PASS. Two fresh exports had identical bytes across all six artifacts. An additional run with the final offline and denial checks reproduced all six. The inventory contains 1,392 fields, 15 scopes, 17 source IDs and 11 receipt IDs. |
| `py -3 -I -B app/tests/research/test_export.py` | PASS, 6 of 6. Source and receipt bytes are changed independently. The tests also exercise denied content, an invalid enum, a missing locator, a rights failure, zero and deterministic bytes. |
| `npm test -- tests/research` | PASS, 41 of 41. A wider run with `tests/backend-desktop` and `tests/contract-1-1` returned 53 passed and 13 skipped in three files. |
| `cargo test --locked --offline -p mw-app-core` | PASS, 33 passed and one existing named Track A integration test ignored. Ten tests cover the research reader. |
| `MW_STAGE_DIR=<scratch> node scripts/stage-pack.mjs fixture both` | PASS. Web and desktop staging each have five byte-identical sealed members. Repeated staging verified the already staged research edition. The Windows staging script passed PowerShell syntax parsing. |
| `node scripts/research-parity.mjs <mw-app-json> <stage-dir>` | PASS, 17 of 17 complete Web/Rust JSON comparisons. The parity fixture covers admission and label precedence, original states, zero and null, missing source locator, missing receipt and locator, source and receipt pin mismatch, unknown enum, denied synthetic content, stale binding and future evidence. The suite separately corrupts sealed members and verifies empty incompatible responses. |
| `npm run check -- --output machine` | PASS, 407 files, zero errors and zero warnings. Earlier runs reported seven and then ten errors plus one warning in the in-progress UI before the successful check. A separate strict TypeScript check of the backend and research tests also passed. |
| `cargo check --locked --offline -p market-window` | BLOCKED by the local GNU toolchain. Initial attempt lacked `dlltool.exe` on PATH. A retry using the Rust toolchain's bundled `dlltool.exe` failed to create the import library while compiling `parking_lot_core`. Installer build and WebView launch remain NOT_RUN. |

The initial parity-fixture assertions searched for a prefix that was also part of a different fixture ID. The corrected tests verify exact future field, scope and trace IDs. Both focused suites pass with the corrected assertions. The optional Rust formatting check could not start because the installed GNU toolchain lacks the rustfmt component.

| Artifact | Bytes | SHA-256 |
|---|---:|---|
| Sealed manifest | 64,671 | `bff3a8fee4b09a1e7c6b37cecd3daaa9de12f38bd038e667279c9bdfd9d06d5e` |
| Fields | 946,238 | `dfafc19f2e46b9b402615ece7841acd65b96505e03223b6f770398ddfabf5eea` |
| Sources | 10,431 | `dc1f3a3144f925e06eb756890ef5239e45a2d6d0e536610b66b8f19e022937f0` |
| Receipts | 6,292 | `04a9ce0056b286d07c7aea13249600aeeeecab2bfe5d4dcb057a1ebbbb53ef55` |
| NOTICE | 776 | `81271b3c54389d9294731b440764f60c84364bd6b5c5d93c734228d3d4274c67` |
| Combined review artifact | 1,031,392 | `521d029f73113c8b8bc02fd7aa2adbb1a1cbec7e59188cf355ceb7f3ae593d94` |

[Sealed manifest](../../data-pack/research/editions/research-v1/manifest.json) · [Reviewed allowlist](../../data-pack/research/allowlist.json) · [Combined review artifact](../../data-pack/research/research-pack-v1.json)

## Results and limits

- S3 preserves the December +1 AutoETS minus seasonal-naive contrast on the revised-history England EPD panel. It shows 304 pairs, eight origins, 38 ingredient clusters and −1,252,967 tablets. The 95% ingredient-cluster interval runs from −2,113,051 to −660,704 tablets. It measures the error difference on this panel. The TimesFM CPU addendum retains its own scope.
- W14 has zero admitted pairs and a null estimate with `NOT_ESTIMABLE` and `NO_ADMITTED_MATURE_ARM_PAIRS`. S5 has 83 amlodipine, 70 atorvastatin and 172 metformin US grant hits through 2025-12-30. Claim, term and status checks remain `NOT_RUN`.
- S1 projects Thai audit decisions and known gaps. Thai raw rows and launch-year unit estimates remain withheld. S2 records the initial stop. S2b projects 1,250 train-only documents, 160,567 passages, five ranked development queries and three own-citation hits in the top ten. Independent evaluation is `NOT_RUN`. S4 and S6 carry selected historical context and synthetic rehearsal boundaries.
- S7 is absent from the reviewed revision. A later census would require reviewed allowlist pins and a new edition. The current edition carries the S5 grant census and the prospective census rules from AMEND-SOLO-01. PatentsView's restored archive terms remain unverified. The pack carries official grant facts as aggregate authored summaries and leaves the raw records and abstract samples outside the pack.
- Bilingual rendering, accessibility, keyboard flow, print, installer and connector acceptance belong to later checks. Costs for this card were zero. Release publication is pending planner review.

## Integration hooks and next action

The planner can review the six artifacts and the matrix above together. The UI should use `RESEARCH_EDITION_AS_OF` for current research and the active `summary.manifest_sha256`. The G2 forecast cutoff predates the research evidence and currently yields `unavailable` when passed by the in-progress research route. A historical query may supply its earlier date explicitly. For a dated WF005 projection, use the selected case binding from `/header/binding` in the sealed fields member. Scope and trace IDs are stable. Chips with a required status use `NonNullable<Status>` after checking that a status exists. The UI card owns the current date and case-binding wiring.

| Card | Registrar or hook |
|---|---|
| MW-RP-UI | `Backend.research.read`, exported contract and `RESEARCH_EDITION_AS_OF` in `app/src/lib/research/index.ts`, Tauri `research_read`, and the two pane examples in `data-pack/research/fixtures`. |
| MW-RP-SPEC | TypeScript `Binding` and `sameBinding`, Rust `research::Binding` equality, the sealed WF005 tuple and both payload digests. G3 `LaneContext` continues to supply the installed base. |
| MW-RP-SEARCH | `s5.census` and `wf005.search.live_count` provide read-only evidence. Integrate the new search module through G3 lane C Patent, with `readModule` and native `read_lane` as entry points. |
| MW-RP-HANDOFF | `wf005.issue.*`, `Scope`, `Trace` and the spec/packet binding. Integrate through lane C FTO/Patent and lane B Regulatory. Use G3's scoped action entry points for returns. |
| MW-RP-FILING | The spec missing-owner map and `wf005.spec.*`. Integrate through the existing G3 lane B Regulatory projection and referral action. |
| MW-RP-QUEUE | G3 lane A Portfolio registry and lane C scoped review actions. Preserve the pinned review order separately from workflow overrides. |
| MW-RP-BOUNDS | G3 lane A Studio calculation entry points and lane B Market, with `wf005.forecast.*` and `wf005.scenario.*` as simulation context. |
| MW-RP-MEMO | G3 lane A Studio action/export entry points, the shared binding and scoped blocker trace. Register memo data only after the bounds and queue contracts are available. |

Follow-on cards use their exclusive `app/src/lib/workflow/<key>.ts` and `app/crates/mw-app-core/src/workflow/<key>.rs` paths and tests. BE retains ownership of shared backend registration, staging and pins. G3's shared entry points remain `Backend.g3.readModule`, `Backend.g3.runLocalAction`, `g3::read_lane` and `g3::run_local_action`. The pane is read-only.

## Files

- `data-pack/research/` contains the exporter, allowlist, specification, three labelled fixtures, six generated artifacts and asset attribution.
- `app/src/lib/research/{contract,index,reader}.ts` and `app/src/lib/backend.ts` provide the typed Web and Desktop API.
- `app/crates/mw-app-core/src/{research,lib,main}.rs` provide the native reader, tests and parity command. Tauri registers `research_read` in `app/src-tauri/src/lib.rs` and maps resources in `tauri.conf.json`.
- `app/{pins.json,.gitignore}` and `app/scripts/{stage-pack.mjs,build-windows.ps1,research-parity.mjs}` configure verified local staging and test access.
- `app/tests/research/{fixtures.ts,reader.test.ts,test_export.py}`, this receipt and the contract signal record the acceptance evidence.
