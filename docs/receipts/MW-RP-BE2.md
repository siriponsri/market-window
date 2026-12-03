# MW-RP-BE2 research edition and workflow integration

**3 December 2026 | D74/D75 | Web and Rust core PASS | Tauri compilation BLOCKED**

## Decision

Register the seven reviewed workflow modules in the Rust core and expose the shared commands through Tauri and the typed web backend. The integration uses the verified research edition to select WF005 explicitly. It keeps the original W9 packet digest on the research trace and uses a separately generated P06 digest for local workflow actions. WF005 is a simulation. Ordinary dossier drug IDs use their existing scope. [Plan](../plan/RESEARCH-PANE-PLAN.md) · [Reader and consumer contract](../../data-pack/research/SPEC.md)

| Consumer | Integration |
|---|---|
| Dossier | `Backend.dossier({caseId: "WF005"})` returns the shared header, verified source binding, missing owners, a receipted blocker and its traces. |
| Patent and FTO Workspace | Both receive the same P05 record and P06 packet. The input admits one Thai search record with `NOT_RUN_QUERY` and null count. Two review activities have candidate and register gaps. A submission must match the independently resolved P06 binding and issue inventory before it enters local history. |
| Regulatory | The current binding gates the P11 checklist and scoped referral preview. A bound due-date plan is optional. The preview carries open questions, evidence requests, owners and lookup records. The Thai filing issue is routed alongside it. |
| Portfolio and FTO Workspace | A declared review period supplies capacity and optional pin-bound schedules. Both read the same period history. A stale or conflicting override leaves it intact. Portfolio's frozen rank follows its own G3 projection. |
| Studio and Market | P07 returns two unknown bounds with owner-specific gaps. The edition supplies no admitted milestone dates. P08 exposes the published WF005 scenarios and calculates a new five-year simulation from the admitted quantity series and explicitly supplied assumptions. |
| Studio | P09 saves local memo versions and makes prior editions retrievable by version. An accepted annual-plan edit reopens the memo and saves both in one local write. P12 uses the receipted research search gap. The view exposes the G6 document controls, payload and verified trace references for downstream rendering. |

The same case records are used by direct `Backend.workflow` calls and the existing `Backend.g3` entry points. Add the explicit case query to `ModuleQuery.workflow` when opening a lane. Native JSON parity runs through the same Rust dispatcher as the Tauri command. Local reviewers are declared by the caller. Their identity or qualification has not been independently verified. The WebView uses its local storage and a serialized write queue. The browser lock API serializes across contexts when available.

## Research edition

The source revision was `e20c7dfed9d15af15e8879b2230f47ed449c0f96`. Both exports used the reviewed allowlist and fresh output directories. All existing source and receipt content hashes matched at that revision. The 22 added fields bring the edition to **1,414 fields**. The actual reader projects **870 England forecast fields**. Their three scopes each contain both `current release` and `community dispensing`.

- S6 adds 36 synthetic arm/case/seed slots and the technical endpoint verdict `PASS`. The real opening, independent custody and human validation remain unrun. The source and receipt roles for those two facts point to the same authored record.
- S7 and S7b each report 4,234 oral presentations, 2,558 with verified unit and calendar presence, 57 technical dated-grant joins and zero lockable decisions. Both retain `NO_LOCKABLE_CASES`. S7b reports 18 bridge components, all quarantined, and zero candidate fits. Its fit capability is `NOT_RUN`. The projection admits authored counts and verdicts.
- Default web dev and build commands stage the research members automatically and keep the installed base pack. The reader resolves the optional directory by the manifest hash. It returns `unavailable` when the edition is absent and `incompatible` when verified bytes fail. Current consumers use `RESEARCH_EDITION_AS_OF` (`2026-12-03`).

| Artifact | Bytes | SHA-256 |
|---|---:|---|
| Manifest | 65,744 | `09869095379dd6b661c9f41d997fc09875d9a9af616b5f3d20635e8a273eb7ee` |
| Fields | 960,541 | `980918a838f4f53aa25529f139a83a927f08c0609446d17c1edf16080c29e0eb` |
| Sources | 12,232 | `bae80bee2a6623433760db960813f947adf21dc3f7bd5ae501eaf85cf39c174d` |
| Receipts | 7,477 | `d48fd34c9e4bb104117c4e2e02234a759bffe4895f908933b09f02f977a28951` |
| NOTICE | 776 | `81271b3c54389d9294731b440764f60c84364bd6b5c5d93c734228d3d4274c67` |
| Combined review artifact | 1,049,948 | `92a59b17e42405766cb6f07f3868ec68ccc9c9272a636093a1e25d508faf344f` |

[Manifest](../../data-pack/research/editions/research-v1/manifest.json) · [Allowlist](../../data-pack/research/allowlist.json) · [Application pins](../../app/pins.json)

## Checks

| Check | Result |
|---|---|
| Two exporter runs at the named revision | **PASS**. Six artifacts compared byte for byte by SHA-256 and size, with zero withheld projection failures. |
| `py -3 -I -m unittest discover -s tests/research -p test_export.py` | **PASS**. 6 passed, 0 failed. |
| `npm test` | **PASS**. 200 passed, 19 skipped, 0 failed. 16 files passed and one skipped. |
| `cargo test --locked --offline -p mw-app-core` | **PASS**. 82 passed, one ignored, 0 failed. The ignored test requires the named Track A and lane C packs. CLI unit tests and doctests each ran zero tests. Target directory `target-rp-be2`. |
| `npm run check -- --output machine` | **PASS**. 417 files, 0 errors, 0 warnings. |
| `npm run build` | **PASS**. 197 modules transformed. The five research members in the default dev staging directory and final web build matched the sealed edition. |
| `node scripts/stage-pack.mjs fixture both` | **PASS**. Two isolated staging runs. The five sealed members in the web and desktop trees matched the edition. |
| `node scripts/research-parity.mjs <mw-app-json> <stage-dir>` | **PASS**. 17 complete research projections and 9 complete workflow projections and actions. Includes current, absent, historical and stale states, adverse trace and sealed-member cases, accepted and rejected returns, reorder, referral, annual calculation and memo creation. |
| `cargo check --locked --offline -p market-window` | **BLOCKED**. The only installed Rust target was `x86_64-pc-windows-gnu`. No MSVC target or VC tools installation was found. The initial compile could not find `dlltool.exe`. Adding Rust's self-contained GNU bin directory found GNU Binutils 2.44, but import-library generation failed with `dlltool.exe: CreateProcess` in `parking_lot_core` and `windows-sys` for `kernel32.dll` and in `getrandom` for `bcryptprimitives.dll`. The bundled GCC reported an assembler program name of `as`. Neither `as.exe` nor `x86_64-w64-mingw32-as.exe` resolved on PATH. No system installation or project target override was applied. |

The first export refused promotion because the S6 slot count selected a line in the lock procedure. The final allowlist selects the line in the S6 result receipt. Initial Rust integration compilation caught an owned-string mismatch and a borrowed temporary. Both were fixed. A regression test caught a missing workflow extension when a legacy G3 sidecar could not load. The extension now keeps its independently verified scope. An intermediate type check found that the shared binding type introduced read-only fields into the research query. The final contract retains a mutable wire binding with the same fields.

## Handoff

- **UI Developer.** Import `RESEARCH_EDITION_AS_OF` from `app/src/lib/backend.ts` and use it with the installed base `manifest_sha256`. The current research component still passes the G2 cutoff. Keep its absent-reader fallback. For a deliberate WF005 selection, request the verified case and pass `sourceBinding` to the pane. Keep the P06 action binding on the workflow forms. Use `binding: null` for general research. Keep S3's current-release England community-dispensing scope and the S7/S7b admission limits beside the results.
- **MW-RP-TEST.** Exercise the final UI with the staged real edition and the existing absent, tampered and stale controls. Check the six workflow lane projections and Dossier, then exercise return rejection, queue conflicts, annual delay and memo reopening. Complete bilingual overflow, keyboard, accessibility, drawer and A4 checks under the plan. The current memo payload is available for G6. Connecting that payload to the G6 renderer remains open. PDF conformance, Tauri shell compilation on a provisioned target, installer, WebView launch and human acceptance are **NOT_RUN**.
- **Planner.** Review the 26 files below, update the shared handoff and publish from the planner checkout. Work stayed local and offline. No public-repository Git commands, external network requests or paid services were used. The exporter used its existing read-only local object lookup for approved research inputs.

## Files changed

### Web and staging

- `app/.gitignore`
- `app/package.json`
- `app/pins.json`
- `app/scripts/stage-pack.mjs`
- `app/scripts/stage-research.mjs`
- `app/scripts/research-parity.mjs`
- `app/src/lib/backend.ts`
- `app/src/lib/g3/index.ts`
- `app/src/lib/research/contract.ts`
- `app/src/lib/research/reader.ts`
- `app/src/lib/workflow/integration.ts`

### Native and tests

- `app/crates/mw-app-core/src/lib.rs`
- `app/crates/mw-app-core/src/main.rs`
- `app/crates/mw-app-core/src/research.rs`
- `app/crates/mw-app-core/src/workflow/mod.rs`
- `app/crates/mw-app-core/src/workflow/integration.rs`
- `app/src-tauri/src/lib.rs`
- `app/tests/research/workflow.integration.test.ts`

### Research pack and receipt

- `data-pack/research/SPEC.md`
- `data-pack/research/allowlist.json`
- `data-pack/research/editions/research-v1/manifest.json`
- `data-pack/research/editions/research-v1/fields.json`
- `data-pack/research/editions/research-v1/sources.json`
- `data-pack/research/editions/research-v1/receipts.json`
- `data-pack/research/research-pack-v1.json`
- `docs/receipts/MW-RP-BE2.md`

