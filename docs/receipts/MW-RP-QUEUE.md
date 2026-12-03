# MW-RP-QUEUE evaluator review scheduling

3 December 2026. D74/D75, requirement P10 and simulated role-play FTO-01. [Research pane plan](../plan/RESEARCH-PANE-PLAN.md)

## Decision

Each current P06 jurisdiction and activity issue uses one review slot. The queue sorts by earliest declared decision deadline, then highest declared integer priority, then the stable `<caseId>/<issueId>` in locale-independent order. Unknown deadlines sort after known deadlines. Issues without scheduling metadata use a null deadline and assignee and priority `0`. The period identifies the planning window and its capacity. A deadline can fall outside that window because the backlog includes overdue and future decisions. The queue shows the jurisdiction, activity, assignee, register gap, and the criterion that distinguishes each row from the preceding row. The first row uses the next row for this comparison. A single eligible row has its own ordering reason.

Rows beyond capacity remain visible with `PERIOD_CAPACITY_REACHED`. An issue marked `STALE`, or a packet whose case, spec or packet binding is superseded or missing, contributes only stale identity and reason. Stale issues consume zero slots. Positions show review scheduling only. Qualified counsel determines freedom to operate. The released M3 order remains available independently. [P06 handoff contract](MW-RP-HANDOFF.md), [P02 binding contract](MW-RP-SPEC.md)

An override moves one current issue before or after another current issue. Both references include their original bindings. The event records the period, actor, UTC time, reason, and the moved issue's 1-based positions before and after the operation across the eligible queue. The move may cross the capacity boundary. Every shifted row shows `MANUAL_OVERRIDE` and retains its default position. Replay uses append order. A missing or superseded subject or anchor suppresses the event's effect while its audit record remains available. Overrides apply to their recorded period.

## Evidence

| Check | Result |
| --- | --- |
| `npm test` | **PASS**. Vitest 5.1.2 reported 181 passed and 19 skipped across the app, including all 8 queue tests. |
| `tsc --project tsconfig.json` | **PASS** for the app TypeScript configuration. |
| `cargo test --locked --offline -p mw-app-core` | **PASS**. 67 passed, 0 failed and 1 ignored, including all 8 queue tests. Rust used a scratch mirror with `CARGO_TARGET_DIR=target-rp-queue`, the app lockfile, and a temporary parent module registration. |
| Shared `FIXTURE` parity | **PASS**. Both implementations matched the complete baseline and post-override JSON digests in the fixture. Object keys are sorted and array order is preserved for the check. |

The fixture starts with five eligible issues and two stale issues. Two slots admit two issues and defer three. The tests verify ordering and reasons, an unknown deadline and assignee, zero capacity, a Thai register gap, moves in both directions across capacity, immutable audit history, stale subjects and anchors after a strength change, and rejection of invalid or conflicting requests. The baseline digest is `857071fad971e8acd342d34c3c4e6eeee35517fffc71e7e92b810ada68657738`. The final digest is `0831c27cc5e342345b51fa2b007c6a07c3e994c50380ec67897613d03fcc6dbd`. [Fixture and expected ordering](../../app/tests/workflow/queue/cases.fixture.json)

The first Vitest run failed two digest assertions while fixture pins were provisional. The first two full Rust runs failed 14 and then 9 tests because the scratch mirror omitted existing research release or replay fixture files. The final run included the required assets and passed all runnable tests.

## Wiring for MW-RP-BE

1. Register `pub mod queue;` alongside `workflow::handoff` and `workflow::spec`. Use `buildReviewQueue(period, cases, history)` and `reorderReviewQueue(period, cases, history, request)` in TypeScript. Use `build_review_queue(&period, &cases, &history)` and `reorder_review_queue(&period, &cases, &history, request)` in Rust. The view serializes to the same shape. TypeScript reports validation codes on `TypeError` and Rust returns `QueueError`.
2. Supply one admitted P06 packet per case and load its selected current binding independently. Attach local scheduling data by packet-scoped `issueId`. Call the same queue projection for Portfolio and FTO Workspace. Use `active` for scheduled reviews, `deferred` for capacity overflow and `stale` for superseded metadata. Link current rows to the issue via case, issue and binding. Carry the fixture provenance and queue notice into the display. Keep the released rank fields on the existing Portfolio path.
3. Use a unique period ID for the local history stream. Pass the selected issue and anchor with their displayed bindings, `before` or `after`, and the observed `expectedHistoryLength`. Populate `actor` from the local reviewer identity and `at` from the application clock in UTC `YYYY-MM-DDTHH:mm:ss.sssZ`. Collect the reviewer's reason. Reload the current bindings and history, validate and append just the new event in one serialized write. Recompute the view from the committed history. A stale reference, no-op or history conflict leaves the persisted log intact.

## Limitations

Product registration, Portfolio and FTO Workspace integration, persistence, actor authentication, and human evaluator acceptance are **NOT_RUN**. The card ran offline. The planner owns integration and publication.

## Owned files

- [TypeScript module](../../app/src/lib/workflow/queue.ts)
- [Rust module and inline tests](../../app/crates/mw-app-core/src/workflow/queue.rs)
- [Shared fixture](../../app/tests/workflow/queue/cases.fixture.json)
- [Vitest suite](../../app/tests/workflow/queue/queue.test.ts)
