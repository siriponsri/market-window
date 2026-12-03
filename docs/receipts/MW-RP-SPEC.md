# MW-RP-SPEC shared case spec and packet binding

**3 December 2026 | D74/D75 | Module tests PASS | App integration NOT_RUN**

## Decision

P01 uses a single locally selected spec for each case. Dossier, Studio and FTO Workspace receive the same header with the case ID, spec ID, version, spec SHA-256, packet SHA-256, presentation (ingredient, strength, dosage form and route), jurisdiction, channel, cutoff and field-specific missing owners. Missing fields are null. A missing field with no assigned owner keeps a null owner. The header preserves substantive product text and validates the cutoff as a calendar day. [Research pane plan](../plan/RESEARCH-PANE-PLAN.md)

Market Window creates a spec with SHA-256 of the compact UTF-8 JSON tuple below. The scope values and missing owners follow the order shown. Object key order in the input has no effect. The packet digest is a separate pin so a packet-only change leaves the spec digest intact.

~~~text
["mw-shared-spec/1", caseId, specId, version,
 [ingredient, strength, dosageForm, route, jurisdiction, channel, cutoff],
 [[missingField, assignedOwnerOrNull], ...]]
~~~

For an imported W5/W9 spec, project the original verified digest and its declared scope. The hash of the Market Window projection has its own domain and cannot stand in for the W5/W9 content digest. In either case, the separately verified packet reference must carry the exact case ID, spec ID, version and spec digest. A missing or incompatible packet yields no current binding.

P02 stores the five-field binding on each case artifact at creation. On read, a mismatch or absent current binding yields STALE, retains the artifact's prior state and pins in the view, and returns a null value. The stored record is unchanged. A stored STALE state stays stale even if its pins match. Evaluator returns require the five exact fields of the selected current binding and produce STALE_BINDING on mismatch or absence. This guard applies to returns independently of a stored artifact's display state.

## Evidence

| Check | Result |
| --- | --- |
| Vitest 5.1.2, `npm test -- tests/workflow/spec` | PASS, 15 tests in 1 file. The app lockfile and offline npm cache supplied dependencies in isolated scratch. |
| TypeScript 6.0.3, `tsc --project tsconfig.json` | PASS for the spec module, its app imports and tests in the same scratch app. |
| Rust 1.100.1, `cargo test --locked --offline -p mw-app-core --lib workflow::spec::tests` | PASS, 5 tests, 0 failed, 24 filtered out. Used a scratch mirror of the app workspace with its lockfile, a temporary inline module registration and an isolated cargo target. The standalone harness also passed all 5. |
| Common oracle | PASS in both runtimes on the 3 spec shapes and 8 binding scenarios in the same FIXTURE file. Checks include independent SHA-256 constants, Thai text and JSON escapes, owner gaps, strength-only and packet-only mismatch, case/spec/version isolation, stored STALE, missing and malformed pins, and the distinction between imported and local digests. |

The default shell launch failed with Windows access denied. The explicit PowerShell executable recovered it. The rustup rustfmt shim reported a missing component. The cached rustfmt initially lacked runtime DLLs and formatted the Rust file after the toolchain bin paths were added to that invocation. All checks were local and offline.

## Wiring for MW-RP-BE

1. **Register and expose the shared types.** In the Rust registrar add `pub mod spec;` inside the existing `workflow` module, or create that parent registration using `pub mod workflow { pub mod spec; }` in `lib.rs` if no parent exists. Use `mw_app_core::workflow::spec` from native commands. From `backend.ts` and the web research reader import the corresponding exports from `workflow/spec.ts`. Serialize `SpecHeader` directly. All five binding fields are top-level on the header. Stored artifacts have a nested `binding` object. Share or re-export `Binding` and `SpecHeader` in the research contract.
2. **Resolve the current case once per operation.** Use the locally selected case, spec edition and independently verified packet from the edition reader. For a local spec, call `await sealSpec(input)` or `seal_spec(input)?`. For a W5/W9 projection, call `projectSealedSpec(sourceRef, scope)` or `project_sealed_spec(source_ref, scope)?`. Map the explicitly admitted case ID and W9 identity to `caseId/specId/version`, preserve the source `spec_sha256`, and take presentation and owners only from the verified projection. Map an admitted as-of calendar day to `cutoff`. Build the packet argument from that packet's own case and spec reference plus `packet_sha256`, then call `bindSpec(spec, packet)` or `bind_spec(&spec, &packet)`. A failed or missing lookup yields a null current binding. For Rust, `header.as_ref().map(|header| &header.binding)` yields the current binding reference for checks. On the web the header itself satisfies `Binding`. Pass the same resulting header through the Dossier, Studio and FTO Workspace view adapters. Keep the selected header independent of any requested or submitted binding.
3. **Bind producers and filter readers.** Capture the binding before building a case artifact and persist `bindArtifact(binding, id, state, value)` or `bind_artifact(&binding, id, state, value)?` with the output. Keep the producer's captured pins if computation overlaps a spec or packet change. At the read boundary for Dossier evidence, Studio scenarios and FTO issues, retrieve only artifacts for the selected case, then call `projectArtifact(record, current)` or `project_artifact(&record, current)`. STALE views carry metadata and null value. Keep the original stored record for history and route a stale FTO issue to re-review. Suppress old issues and scenario values from current actions, exports and counts. For the research pane use `bindingState(request.binding, current)` or `binding_state(request_binding.as_ref(), current)` for *case-scoped* data only. General research stays general. A legacy row without verified pins has no current case binding. Never fill its missing pins from the active header.
4. **Guard return acceptance at the write boundary.** Pass the evaluator return's recorded binding to `checkEvaluatorReturn(candidate, current)` or `check_evaluator_return(candidate.as_ref(), current)` after loading the active tuple for the target case. Apply the guard within the same serialized write or compare-and-swap that stores the disposition. A false `accepted` leaves history and current case state untouched. Combine this with the existing evidence, action and reviewer validation.

## Limits and next action

The module does not select or persist a current edition, verify packet bytes, build a packet, or edit a spec. The edition reader owns verified input bytes and current-case selection. Dossier, Studio, FTO Workspace, the research readers and return persistence still need the registrar wiring above. Integrated views, native/web command parity, live data, and human review are NOT_RUN. The common test data is synthetic. Card files are local for planner review, commit and publication.

[TypeScript module](../../app/src/lib/workflow/spec.ts) | [Rust module and inline tests](../../app/crates/mw-app-core/src/workflow/spec.rs) | [Common FIXTURE](../../app/tests/workflow/spec/cases.fixture.json) | [Vitest suite](../../app/tests/workflow/spec/spec.test.ts)
