# MW-RP-BOUNDS conditional first sale and annual scenarios

3 December 2026 | D74/D75 | P07 and P08 | Module and fixture parity checks PASS | App integration NOT_RUN

## Decision

P07 projects two conditional first-sale dates for a complete Thai presentation and channel. Each bound lists five independently dated dependencies covering the BE study, filing and approval, supply readiness, tender opportunity and counsel's planning note. The candidate date is the supplied tender date when every prerequisite is dated on or before it. The earlier and later opportunities remain independent when one loses support. Two supported dates must be ordered. A missed tender, a tender outside the declared horizon, or a tender before readiness yields UNKNOWN with the procurement owner.

Both the request and each dated record carry their original case, spec and packet pins. The source record carries its owner, version, availability date and trace ID. BE and filing reference the current filing checklist tasks `be-schedule` and `filing-path`. Counsel references the current P06 `TH/sale` issue and supplies a separately dated counsel planning note. Missing, stale, invalidated or inadmissible inputs withhold the dependent bound and name the responsible role. Checklist due dates, patent expiry, foreign approval and P06 adequacy dispositions provide no milestone dates. The result expresses a conditional planning opportunity. Qualified people retain filing and legal decisions.

P08 projects five consecutive decision years for each of at least three uniquely named scenarios. Each year uses the same admitted channel quantity across scenarios. The selected scope supplies the prescribed unit and currency. Source labels stay `observed` or `forecast`, dated commercial inputs carry `assumption`, and derived economics carry `simulated`. The calculator retains source IDs, dates, versions and owners in each row throughout calculation.

For channel quantity Q, share s and availability a, market value is Q × market price, company quantity is Q × s × a, and demand share is s × a for Q > 0. Revenue is company quantity × firm net price. COGS is company quantity × variable unit COGS plus that year's allocated fixed COGS. The calculator rejects an allocation when the unit cost already includes fixed cost. Gross profit is revenue less COGS, and gross margin is gross profit divided by revenue. Zero revenue yields null margin with `ZERO_REVENUE`. Missing variable unit cost withholds COGS, gross profit and margin, preserving the supported quantity and revenue. Annual effective share requires a = 1. The economics matcher uses relative tolerance `1e-9` and absolute tolerance `1e-6`, with exact checks for labels, nulls and reasons.

Implementation inputs were the [P07/P08 card plan](../plan/RESEARCH-PANE-PLAN.md#dispatch-and-acceptance), [spec contract](MW-RP-SPEC.md), [handoff contract](MW-RP-HANDOFF.md), [filing contract](MW-RP-FILING.md) and the Patent-to-Pilot v2 pane and BD requirements, solo case-suite arithmetic and `pharma_workflow/scenarios.py`. The shared case, sources, price and quantity values are synthetic FIXTURE data.

## Evidence

| Check | Result |
|---|---|
| Vitest 5.1.2, `vitest run tests/workflow/bounds` | PASS, 30 tests in 1 file. |
| Vitest 5.1.2, `vitest run tests/workflow` | PASS, 74 tests in 6 files, including the 30 bounds tests. |
| TypeScript 6.0.3, `tsc --project tsconfig.json` | PASS against the app sources and tests in the scratch mirror. |
| Rust 1.100.1, `cargo test --locked --offline -p mw-app-core --lib workflow::bounds::tests` | PASS, 9 tests, 0 failures, 60 filtered out. |
| Rust 1.100.1, `cargo test --locked --offline -p mw-app-core --lib workflow::` | PASS, 35 tests, 0 failures, 34 filtered out. |
| Direct TS/Rust serialization comparison | PASS, 4 complete and perturbed bound views, 20 dependency rows and 15 annual scenario rows. Exact metadata, labels, nulls and reasons matched. Numeric economics matched within tolerance. |

Tests covered removal and invalidation of each gate, stale pins, absent context, bad dates, invalid proxies, horizon and tender feasibility, unique keys, input scope, nonfinite inputs and results, fixed cost duplication, zero demand and revenue, missing cost and both tolerance thresholds. A one-year prelaunch case set availability to zero and preserved channel quantity. A net price change preserved both the channel series and market price.

Checks used the app lockfiles and locally available dependencies in unique scratch, with `CARGO_TARGET_DIR=target-rp-bounds` and scratch-only Rust module registration. The first type check found a missing Playwright configuration file in the mirror. Copying the app's configuration into scratch resolved it. A borrowed temporary in the scratch parity driver failed to compile on the first run. Binding the map before the call resolved it. `rustfmt` was unavailable in the installed toolchain. The card ran offline.

## Wiring for MW-RP-BE

1. Register `pub mod bounds;` under `workflow` beside `spec`, `handoff` and `filing`. Use `buildFirstSaleBounds` and `calculateAnnualScenarios` from `workflow/bounds.ts`, or `build_first_sale_bounds` and `calculate_annual_scenarios` from `mw_app_core::workflow::bounds`. Serialize Rust's `AnnualScenarioResult` before dropping the input and scope it borrows.
2. Resolve the active `SpecHeader` independently and pass the original `Binding` on requests and records. Pass the current filing checklist and verified P06 packet to the bound builder. Resolve and admit schedule traces before calling it, including jurisdiction, channel, trace rights, dated release, and original source and receipt pins. Supply distinct earlier and later milestone sets and the planning horizon end. Feed filing and legal with the appropriate planning record, and route open P11 tasks and P06 questions to their owners. Keep each dependency's reason, owner and source available for display or export. Recompute and withhold on removal, invalidation or supersession.
3. Give Studio an independently prescribed `ScenarioScope` and the admitted annual quantity series. For the Thai fixture the quantity unit is `tablet` and currency is `THB`. Keep the production Market observations scoped to their source. A delayed launch should set the affected prelaunch year availability to zero, using `AVAILABLE_PERIOD` share inputs, while preserving the channel quantity. Preserve every row's formula inputs, labels and source references on display. When checking supplied economics against a recomputation, use `annualEconomicsMatch` or `annual_economics_match` after matching unique scenario/year keys, pins and inputs. Keep earlier calculations bound to their original spec and assumptions using P02 projection.

Native registration, web adapters, Studio/Market rendering, end-to-end integration, live Thai evidence and human review are NOT_RUN. The planner owns integration and publication.

[TypeScript module](../../app/src/lib/workflow/bounds.ts) | [Rust module and inline tests](../../app/crates/mw-app-core/src/workflow/bounds.rs) | [Shared FIXTURE](../../app/tests/workflow/bounds/cases.fixture.json) | [Vitest suite](../../app/tests/workflow/bounds/bounds.test.ts)
