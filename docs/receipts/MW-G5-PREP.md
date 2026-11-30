# MW-G5-PREP | Local protocol preparation

30 November 2026 | Codex Sol xhigh | READY_FOR_REVIEW

## Decision

Prepare G5 during G3, using the app's G1/G2 verified public views. The MCP connector has exactly six reads over stdio and loopback Streamable HTTP. The A2A package contains the v1.0 Agent Card draft, versioned local schema and a reference lifecycle. G4 remains the formal gate for G5 integration and qualification. [G5 plan](../plan/G5-PLAN.md), [PRD §§5–6, 8 and 10](../prd/PRD-v2.md).

- `connect/mcp/**` contains the typed discovery, closed selection and page contracts, public pack loading, read handlers, transports and tests. The connector uses the app pins and pack reader plus the app dossier, name and replay views. Release IDs and digests bind every tool result. The required notice appears on FTO tool responses even when a tool argument is rejected.
- `connect/a2a/**` contains the draft card, generated JSON Schema, scope contract, reference handler and tests. Idempotency binds request UUIDs to the caller and initial selection. Cancel and expiry abort the local worker signal and leave a terminal record. The artifact preserves the selected manifest digest and claim IDs.
- `docs/plan/G5-PLAN.md` gives the write map, acceptance fixtures, proposed follow-on cards and client matrix. All card files were written in place on the shared `main` checkout. The planner owns integration.

## Dependencies and pack pins

Node 24.19.0. MCP used the exact pins below from its package lock. A2A reused Zod from npm's local cache and uses no A2A SDK. Runtime package licenses and integrity values come from the npm lockfiles.

| Package | Exact version | License | Integrity |
|---|---|---|---|
| `@modelcontextprotocol/server` | 2.4.0 | Apache-2.0 | `sha512-rgR9yxSaAJ+bcsi/XroT/S2AfPiIWloXAnrdfYSCms9ivVju0ishu/wW0J21Ho6+ZOR1r7RyeRbjiRuF87ix5Q==` |
| `@modelcontextprotocol/core` (transitive) | 2.4.0 | Apache-2.0 | `sha512-z8QBKqdfXLPzkLQuG4xp8hrVEMm1PZ1IgxMN2sMbJiFiAKOWXnAzogXn2W4aqIBlP1ea6U5yiqVquvUNM1Cj6Q==` |
| `zod` (both packages) | 4.6.7 | MIT | `sha512-g8W2D2kU6a8untc053fX1uVBKzM7yqAxW/3zwk83+6RyF2+SKOuV+c0wBDhUwzV1PaGapmZH+rmcUzPf+3CGwg==` |

| Staged pack | Manifest SHA-256 |
|---|---|
| G1/G2 fictional forecast fixture | `5fc86cbb59b3ad3c310ab31bba8d0979ef6bfdb9a6b8e516ddffbba7f1756ef7` |
| Track A named edition 1.1.0 | `1d805449d78fb10eef478d269bd50ec0b5f73ef38f02df88fc769b11fc1f688a` |
| Historical replay default | `78cf25b6bd2f487c0f1b2cdeb8a9c00d481106414f25ced98f7f0b18535b8646` |

## Evidence

Commands run from the Market Window repository root. Raw test captures and staged inputs live under `../_scratch/g5/`. The named pack came from the existing G2 staging output and was recopied to the card's scratch tree. Tests left `app/public` alone.

```powershell
rtk proxy npm --prefix connect/mcp install --ignore-scripts --no-audit --no-fund --fetch-retries=0 --fetch-timeout=12000
rtk proxy npm --prefix connect/a2a install --offline --ignore-scripts --no-audit --no-fund
rtk proxy npm --prefix connect/a2a run schema
rtk proxy node app/node_modules/typescript/bin/tsc -p connect/mcp/tsconfig.json
rtk proxy node app/node_modules/typescript/bin/tsc -p connect/a2a/tsconfig.json
$env:MW_G5_NAMED_PACK = (Resolve-Path -LiteralPath '../_scratch/mw-g2-be/final-named-dist/pack').Path
rtk proxy npm --prefix connect/mcp test 2>&1 | Tee-Object -FilePath '../_scratch/g5/mcp-test.log'
rtk proxy npm --prefix connect/a2a test 2>&1 | Tee-Object -FilePath '../_scratch/g5/a2a-test.log'
```

| Verification | Status | Actual result |
|---|---|---|
| Dependency installs and schema generation | PASS | MCP installed 3 packages, raw exit 0. A2A installed 1 package offline, raw exit 0. Schema generation raw exit 0. |
| Static TypeScript | PASS | Both connector type checks returned raw exit 0. |
| MCP suite | PASS | **6 passed, 0 failed, 0 skipped**, raw exit 0. Verified 2025-11-25 stdio and legacy loopback HTTP parity across all six tools. HTTP 2026-07-28 discovery, list and replay dossier matched the same tool contract. |
| Forecast parity | PASS | Five fictional drugs and three named Track A drugs (Ozempic/Semaglutide, Xalkori/Crizotinib and Ruxolitinib), both horizons. Compared app search, dossier fields, exact citation number and source provenance. Compared full ordered queues via bounded pages, and method card scope, capacity, M3 source and freeze metadata. The connector calls the app's review allocation field `selection_weight`. |
| Replay safety | PASS | Compared all three historical cases with the app's default views. Each source list had its two visible citations. Worked through all six reads and refused reveal-shaped arguments or a hidden citation number. Captured replies contained zero tested later approval dates, reveal digests, source IDs, source hashes, URLs, locators or outcome fields. Queue and method returned explicit unavailable states for replay. |
| MCP privacy and input boundaries | PASS | Seven synthetic portfolio, sales, unit price, cost, filename, scenario and notes sentinels were absent from stdio and HTTP replies and captured stdio diagnostics. Tool schemas rejected private fields, unsupported selections and unknown visible citations. Staging rejected changed bytes, unexpected entries and an unpinned recognized member. HTTP refused invalid Origin, a mismatched modern method header, a reveal path and an oversized frame. |
| A2A suite | PASS | **6 passed, 0 failed, 0 skipped**, raw exit 0. Verified draft card and schema drift, pinned artifacts, both skill scopes, caller ownership, idempotency, progress, resume, cancellation, expiry, late completion refusal, private-field rejection and inert instruction-bearing fixture text. |

### Failed attempts and limits

The first `npm --prefix connect/mcp test` exited 1 before the suite because Node required an import attribute on the app's existing JSON import. The parity harness now supplies that attribute narrowly. A second run exited 1 with 4 passed and 2 failed. The named list included a replay-only selection, and the HTTP wrapper used the wrong SDK handler shape. The fixed test list reuses known named cases from App G2. The wrapper now calls the pinned SDK fetch adapter with its exact body-limit option. The first MCP type check returned 2 before the SDK typing corrections. The first A2A schema and test attempts ran before the offline install finished and returned 1 due to missing package files. The finished install and reruns are recorded above. The modern header mismatch deliberately produced one generic transport diagnostic in the MCP capture.

A supplemental Python Draft 2020-12 meta-schema check returned 1 because the local Python installation lacked `jsonschema`. The A2A suite compares the checked-in schema with runtime generation and validates the draft card and task/artifact fixtures at runtime. An independent JSON Schema validator was **NOT_RUN**.

## NOT_RUN and interface requests

- G3 public sidecar reads and G3 checklist parity. The G2 checklist contains deterministic verification questions and visible references. MW-G3A-BE should publish the stable public-only module reader and digest contract through `app/src/lib/g3/index.ts`, exposing dated projections without a local-records or local-action dependency.
- G4-backed A2A skills, semantic support validation, authenticated transport, persistent storage and billing/uncertain-dispatch recovery. The reference handler receives an in-process principal and an admitted fixture catalog. G4 should supply the authenticated subject/scope boundary, public case admission and a durable idempotency and cancellation binding for the same release, date and claim identifiers.
- A2A TCK, independent A2A and named MCP clients, modern stdio, remote MCP, REST/function adapter, tool-disabled UI and saved PDF, scoped .mwpack import, production deployment and Cloudflare. The client matrix remains unqualified. No calls were made to provider, paid or private data services.

**Next action.** The planner reruns the two connector suites on the integration candidate and reviews this card's owned paths before integration.
