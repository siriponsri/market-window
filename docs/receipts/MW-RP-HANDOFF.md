# MW-RP-HANDOFF evidence packets and evaluator returns

3 December 2026. D74/D75, requirement P06. [Research pane plan](../plan/RESEARCH-PANE-PLAN.md)

## Decision

Create one dated issue for each declared jurisdiction and activity. Use the stable ID `<jurisdiction>/<activity>` within a packet. Group all admitted candidates for that pair into the issue and keep an explicit gap when the group is empty. Candidate records preserve publication or application identity, original claim number, span and locator when present, parent claim number and locator, family ID, and dated register trace references or an explicit gap. Missing claim, dependency and family fields stay null. Links to spec fields carry the selected values and any assigned missing-field owner under the packet's spec digest.

The issue copies the selected case's P05 rows for the exact market, including executed zero, blocked, excluded and unrun states. An unavailable search record produces null rows and an explicit reason. A record with no rows for the market produces an empty list and a different reason. Market-level scope leaves activity coverage open for the evaluator. Apply the earlier of the issue date and selected spec cutoff to the snapshot, register and recorded search dates.

US snapshot candidate records carry `observed`. Synthetic candidates carry `scenario`. Register trace references and the status, expiry, extension and Thai counterpart checks are `UNVERIFIED`. The issue and its questions are `human-pending`. Thai counterpart questions route to DIP with the evaluator as owner. Thai filing questions route to Regulatory Affairs with Thai FDA as the next source. The packet purpose is professional review and the legacy clearance flag is always false.

The packet digest is SHA-256 over compact UTF-8 JSON of the versioned body with sorted ASCII object keys and preserved array order. The body includes the spec reference, sealed evidence manifest digest, issue date, issues, and notices. The manifest pin makes a change to resolved evidence or receipts invalidate prior returns even when the visible trace IDs stay stable. The five-field `binding` carries the packet digest alongside the case and spec pins. The return gate applies the existing P02 check to both the submitted binding and the packet binding, then rechecks the packet body hash. A dated return lists each issue once with an adequacy disposition and any of the issue's still-open question IDs. The request schema allows only the declared return fields.

## Evidence

| Check | Result |
| --- | --- |
| `npm test -- tests/workflow/handoff` | **PASS**, 9 tests in 1 file with Vitest 5.1.2. The app lockfile and cached packages supplied the offline scratch install. |
| `tsc --project tsconfig.json` | **PASS** against the scratch app configuration, including the P06 module and tests. |
| `cargo test --locked --offline -p mw-app-core --lib workflow::handoff::tests` | **PASS**, 9 passed, 0 failed, 34 filtered out. The scratch app workspace kept its lockfile, temporarily registered the workflow modules, and used `CARGO_TARGET_DIR=target-rp-handoff`. |
| Common packet bytes | **PASS**. Both implementations matched SHA-256 `a706a7d96b73954c9908149afc8854064b4ec0129b234964a6d673eb2e620818` for the four-issue FIXTURE. An independent Python serialization and hash check reproduced the digest. |

The fixture checks that the US manufacture and sale issues remain separate, Thai evidence gaps and referrals remain visible, and P05 null and zero counts retain their meaning. The suites cover cross-jurisdiction and future evidence, spec and manifest replacement, body tampering, and incomplete or invalid dated evaluator returns.

The first test run had a provisional fixture digest. The initial type check exposed a type-narrowing error and missing synthetic research files in scratch. The final runs used the locked digest, corrected field typing and copied fixture files. Some Windows process launches returned access denied. Running PowerShell with the project as the launch directory and switching to the scratch directory inside the command recovered the final runs.

## Wiring for MW-RP-BE

1. Register `pub mod handoff;` alongside `workflow::spec` and `workflow::search` in the Rust parent module. Import `buildHandoffPacket(input, spec, searchRecords)` and `validateHandoffReturn(candidate, packet, current)` from the TypeScript module. Native callers deserialize `HandoffInput` and call `build_handoff_packet(input, &spec, &search_records)` and `validate_handoff_return(&candidate, &packet, current)`. The packet serializes to the same shape on both sides.
2. Supply the locally selected `SharedSpec`, the evidence record's own `SpecRef`, and the verified, lowercase evidence manifest SHA-256 as `evidenceSha256`. Use the same admitted edition for scopes, candidate data, P05 case records, and trace resolution. Resolve each `traceId` to the verified source and receipt pins and exact locators in that edition. Pass publicly admitted original spans and locators as supplied. If a source field is inadmissible or undocumented, carry the gap. A null packet withholds invalid or mismatched input.
3. Attach the sealed binding and issues to the Patent and FTO Workspace view adapters and route the `TH_FILING` question to Regulatory. `issueId` is scoped to the packet. Render search states, register gaps, questions and the purpose next to the issue in print and both languages. Keep W9's original digest on its source trace and use this module's digest for P06 evaluator returns.
4. Resolve the active binding from the independently selected packet inside the same serialized operation as acceptance and persistence. Store the dated disposition only after validation. Keep superseded returns as historical records with their original pins. A rejected submission leaves the current case unchanged.

## Limitations

Scope, provenance, rights admission and trace resolution are responsibilities of the verified edition reader. The common fixture is entirely synthetic, including the simulated US snapshot branch and all trace IDs. Snapshot records provide retrieval evidence. Register traces leave legal interpretation to qualified review. The module validates return shape, date, issue membership and binding. Reviewer identity, qualifications and human attestation require independent verification.

Product registration and wiring, bilingual A4 print, live register lookup and human review remain **NOT_RUN**. The card ran offline. Files are local for planner integration and publication.

## Owned files

- [TypeScript module](../../app/src/lib/workflow/handoff.ts)
- [Rust module and inline tests](../../app/crates/mw-app-core/src/workflow/handoff.rs)
- [Shared synthetic fixture](../../app/tests/workflow/handoff/fixtures.json)
- [Vitest suite](../../app/tests/workflow/handoff/handoff.test.ts)
