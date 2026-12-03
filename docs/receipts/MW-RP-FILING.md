# MW-RP-FILING: Thai generic filing verification checklist

**3 December 2026 | D74/D75 | Module tests PASS | App integration NOT_RUN**

## Decision

P11 emits a bilingual internal review checklist for the current, packet-bound shared spec. It generates 10 filing checks covering pathway, governing edition, comparator identity and source market, BE study or waiver basis, BE design and test batch, BE schedule, formulation and process, pack and unit codes, labelling, and establishment scope. Each check carries a stable ID, Thai and English questions, a responsible role, a nullable due date, an evidence request and the affected output. A valid ISO calendar day enters the checklist only when supplied by the caller for that task ID. Missing and invalid dates stay null.

The checklist also generates a distinct task for each missing shared-spec field, preserving the assigned owner when available and otherwise using a default responsible role. The bound header retains its original scope and missing-owner fields. An unspecified jurisdiction yields a Thai review checklist with a jurisdiction question and a null header jurisdiction. A known non-Thai jurisdiction yields `OUT_OF_SCOPE`. Missing, malformed or mismatched case pins yield `STALE` and a null checklist.

The overall status and all generated tasks stay `OPEN` with `HUMAN_PENDING` on every task. The 10 filing checks carry `ruleState: "UNVERIFIED"`. Shared-spec gaps are questions about case inputs and carry a null rule state.

## Source limits

- The NDI registry link is a product-record lookup lead. The Thai G3 receipt records product-level registration and BE waiver as unresolved. G3's fictional Thai candidate does not set either outcome. [Thai survey](../research/THAI-OPEN-DATA-G3.md#source-survey) [Thai data receipt](MW-G3-DATA-TH.md) [G3 fixture](../../data-pack/g3/b/modules.json)
- The ASEAN BE guideline is a regional lookup lead. Its exact edition and Thai adoption are pending in the G3 receipt. The checklist asks for a dated Thai adoption record and exact applicable clauses if regional guidance is used. [G3 Regulatory receipt](MW-G3B-BE.md)
- The cited Thai FDA manufacturing and importing catalogues are establishment lookup leads. Their sampled site listings do not establish product status, scope for a particular case, or a national filing requirement. [Thai source recipes](../../data-pack/thai/recipes/sources.json) [Thai data receipt](MW-G3-DATA-TH.md)
- Pack codes, TMT level where applicable, and the labelling edition remain evidence requests. They have no admitted Thai rule text in this card. The other questions are derived from P11/RDRA-05 and the role-play, not presented as national requirements.

## Evidence

| Check | Result |
| --- | --- |
| Vitest 5.1.2 | PASS, 7 tests in 1 file. Ran `vitest run tests/workflow/filing` in isolated scratch with the local installed dependencies. |
| TypeScript 6.0.3 | PASS, `tsc --project tsconfig.json` for the card and its imports and spec tests in the same scratch copy. |
| Rust 1.100.1 | PASS, 7 tests, 0 failures, 29 filtered out. Ran `cargo test --locked --offline -p mw-app-core --lib workflow::filing::tests` in an isolated app workspace mirror with temporary spec and filing registration and `CARGO_TARGET_DIR=target-rp-filing`. |
| TypeScript and Rust parity | PASS on the shared FIXTURE oracle. Compared complete task payloads and lookup links on the complete and all-missing headers. Also checked missing dates, non-Thai jurisdiction, changed strength, changed packet digest, and absent or malformed binding. |

The initial native scratch copy omitted the Tauri member's library source required for manifest parsing. Copying the member's source into scratch fixed that error. The stable compiler rejected the initial `gnu-lld` linker flavor. The `ld.lld` flavor with the toolchain's `rust-lld.exe` passed offline. The scratch registrar was the only temporary registration. No app-level checkout registration or network operation was used.

## Wiring for MW-RP-BE

1. Register `pub mod filing;` alongside `pub mod spec;` in the Rust `workflow` registrar. In the Regulatory adapter import `buildFilingChecklist` from `workflow/filing.ts` or `build_filing_checklist` from `mw_app_core::workflow::filing`.
2. Pass the requested binding and the independently resolved, verified current `SpecHeader` from MW-RP-SPEC. Use the request's matching case scope for scheduling data. Pass a task-ID-to-ISO-day map only when that map has the same case/spec/packet pins. Omit it in TypeScript or pass an empty `BTreeMap` in Rust when no such plan exists. Withhold the checklist and its tasks for `STALE` and `OUT_OF_SCOPE`. Keep general G3 Regulatory rows available according to their own scope.
3. Read `checklist.tasks` as internal RD/RA work. Resolve each `lookupIds` entry against `checklist.lookups` as a source to consult. Use the display label `human-pending` and retain the original review and rule states as separate metadata. The lookup objects carry repository citations and URLs. They do not substitute for a sealed evidence trace with the source bytes, exact edition and clause.
4. The bound checklist payload can feed a local referral preview. Preserve the case pins, task question, owner, due date, evidence request, affected output and review state on display or export. P07 consumers can refer to `be-schedule` and the pathway tasks as open dependencies. A review due date is a task deadline and supplies no technical milestone.

## Limits and next action

MW-RP-BE owns registrar and adapter wiring. Native/web app integration, referral rendering, live Thai evidence verification and human RA review are NOT_RUN. This module generates questions. It takes no decision or evidence submission and emits no regulatory approval or filing-readiness state. Card files remain local for planner review and commit.

[TypeScript module](../../app/src/lib/workflow/filing.ts) | [Rust module and inline tests](../../app/crates/mw-app-core/src/workflow/filing.rs) | [Common FIXTURE](../../app/tests/workflow/filing/cases.fixture.json) | [Vitest suite](../../app/tests/workflow/filing/filing.test.ts)
