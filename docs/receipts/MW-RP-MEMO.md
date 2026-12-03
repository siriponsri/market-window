# MW-RP-MEMO internal funding memo and blocker finder

3 December 2026 | D74/D75 | P09 and P12 | Module and FIXTURE parity checks PASS | Product integration NOT_RUN

## Decision

P09 emits a versioned, dated internal decision-support payload. The author can record GO to feasibility, HOLD or NO-GO with a bilingual rationale, threshold and reopening trigger. Each edition carries the selected spec and packet pins, P07 conditional dates and dependency traces, P08 simulated scenario and annual trace references, P06 issue links and review gaps, P11 filing tasks and lookups, and P05 query scope and original search states. P10 supplies a named assignee and deadline for an exact current issue where available, including deferred rows. Missing demand, dated support, review and schedule values retain their reasons or nulls. The payload attributes the decision to its author and carries bilingual limitations for legal, FTO, regulatory and investment review.

P09 reuses the first-sale and annual scenario calculators. To detect an edit even when a calculation stays unavailable or a resulting date is unchanged, it fingerprints the planning horizon, all ten P07 milestone slots, and the P08 scenario scope and supplied assumption rows. The fingerprint uses a versioned JSON tuple and normalized IEEE-754 hexadecimal encodings for annual numeric assumptions. Missing and null P07 slots have the same meaning. The assumption row order is part of the revision input. Changes to this fingerprint or to the selected case binding create a new edition with a null decision, a change reason and the prior version number. The prior edition remains available with its decision and evidence. A subsequent explicit decision is a new revision. Identical content against the latest version returns the saved edition. A version mismatch or a date earlier than the prior edition rejects the update.

P12 uses the first unambiguous, current, admitted blocker in the supplied decision-impact order. Its payload carries the blocker, next question, trace and receipt IDs, and nullable owner and deadline. Case, spec and packet mismatch suppress the record. Incomplete rows and duplicate current IDs are withheld. If no eligible record remains, the result is null. Queue position represents scheduling and does not determine which blocker could change the decision.

[Card and acceptance plan](../plan/RESEARCH-PANE-PLAN.md#dispatch-and-acceptance), [bounds](MW-RP-BOUNDS.md), [review queue](MW-RP-QUEUE.md), [handoff](MW-RP-HANDOFF.md), [filing](MW-RP-FILING.md), [search](MW-RP-SEARCH.md), [binding](MW-RP-SPEC.md)

## Evidence

| Check | Result |
| --- | --- |
| Vitest 5.1.2 full app suite | **PASS**. 196 passed, including all 15 memo tests, and 19 skipped. |
| TypeScript type check | **PASS**. Ran the app's `tsc --project tsconfig.json`. |
| `cargo test --locked --offline -p mw-app-core` | **PASS**. 82 passed, including all 6 memo tests, and 1 ignored. The binary and doc-test targets reported zero tests. |
| Complete shared FIXTURE projection | **PASS**. TypeScript and Rust both matched SHA-256 `97c183016dcbc35ab6c750c3063bdab8e594a44a2fe095dc87fb98c6073bde70` across the initial, reopened and re-decided edition results plus the primary blocker. Serialization sorts object keys and preserves array order. |

Checks ran in an isolated scratch copy with local npm dependencies, the workspace lockfile, a scratch-only workflow registrar and `CARGO_TARGET_DIR=target-rp-memo`. The first two focused runs in both languages failed the provisional digest assertion while the two implementations independently emitted the same digest for each payload shape. The final full suites passed with the frozen digest. Tests exercise changes to each of ten bounds inputs, an annual assumption edit masked by missing quantities, retry and date guards, packet replacement, stale context, deferred issue scheduling, search zero versus null, and missing or ambiguous blocker records. The entire oracle uses synthetic inputs.

## Wiring for MW-RP-BE

1. Register `pub mod memo;` in Rust alongside `spec`, `search`, `handoff`, `filing`, `queue` and `bounds`. Studio calls `reviseFundingMemo(input, context, previous)` on web and `revise_funding_memo(&input, &context, previous)` on native. Pass the independently resolved current SpecHeader, P06 packet, P11 view, P10 queue and admitted P12 rows in the context. Supply the selected planning inputs and scope from P07/P08. Bind the inputs to the same active spec and packet. G3 Studio's single-period figures retain their existing calculation and storage path.
2. For saves and bound assumption edits, read the latest edition and resolve the current binding in the same serialized operation. Pass the version the caller saw as `expectedVersion`, or null for the first edition. Append the candidate edition and commit the assumption edit together on CREATED or REOPENED. UNCHANGED reuses the saved edition. Refresh on a conflict. Require a fresh author action to decide a reopened draft. Keep the history and assumption fingerprint local. Serve old versions under their original pins and date.
3. The case summary can call `findCaseBlocker(caseId, current, records)` or `find_case_blocker(case_id, current, records)`. Supply records in the case owner's stated decision-impact order. Before passing each row, verify its source and receipt IDs, hashes, exact locators, dates, rights and scope in the sealed edition. Resolve the returned IDs through the existing research trace drawer. When the result is null, describe the applicable evidence gap where known.
4. Use `edition.document` for the existing G6 investment layout control fields `kind`, `issue`, `cutoff` and `key`. The adapter supplies `lang`, the admitted release and the usual route argument for `documents/content.py::Edition`. Build the local memo sections with `Edition.section`, `paragraph` and `table`. Resolve admitted trace IDs to source and receipt locators using the verified release and pass each through `Edition.source`. Show the author decision, threshold, blockers, and unresolved Thai quantity or FTO review beside the decision when applicable. Link supporting issue, filing and annual rows through the edition's bound evidence fields. Print both languages with the issue date, review limitations and reopening trigger. The existing renderer currently instantiates its own investment proposal from a pack. Accepting this memo payload requires the Studio/G6 adapter.

## Limits and next action

Registrar, Studio persistence, case-summary display, G6 rendering and bilingual one-page PDF/overflow acceptance are **NOT_RUN**. Live Thai evidence review, human committee acceptance and the P12 timed human comparison are **NOT_RUN**. The work stayed local and offline. The planner owns publication.

## Owned files

- [TypeScript module](../../app/src/lib/workflow/memo.ts)
- [Rust module with inline tests](../../app/crates/mw-app-core/src/workflow/memo.rs)
- [Shared FIXTURE](../../app/tests/workflow/memo/cases.fixture.json)
- [Vitest suite](../../app/tests/workflow/memo/memo.test.ts)
