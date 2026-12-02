# Research evidence pane and G3 backend plan

**3 December 2026 | Co-planner proposal | Implementation and acceptance NOT_RUN.** D75 places the product and its backend in Market Window. Patent-to-Pilot supplies reviewed research records. D73 assigns interface work to the OpenRouter team. D74/D51 assign all backend and test code to Codex. D70 keeps work local. Main planner and co-planner review before integration. Research takes priority if an input requires new computation or a protocol change.

## Coverage at the planning checkpoint

Market Window baseline `1fb11c3`. The requirement IDs and admission rules come from Patent-to-Pilot `docs/v2/product/PANE-REQUIREMENTS.md` at lane revision `848e8a744e3185f0b52f028ed6d8f54a12c1aeac`. BD, FTO and RD/RA role-plays are simulated design inputs. Paths in this table are relative to Market Window. Under `app/src/components/g3/`, A supplies Portfolio, Scout and Studio, B supplies Market, Competitor and Regulatory, and C supplies Scientific, Patent and FTO.

| ID | Existing implementation | Missing behavior and decision |
|---|---|---|
| P01 Shared spec | `app/src/components/Dossier.svelte` opens a drug by ID. `app/src/lib/g3/index.ts` carries release, territory and cutoff. | Now show case, spec ID/version/digest, presentation, jurisdiction, channel and cutoff, with owners for missing fields. General research has its own scope. Editing follows later. |
| P02 Superseded evidence | `app/src/lib/g3/c/index.ts` binds local review to evidence and can reopen rows. | Now compare both spec and packet digests. Preserve original STALE, suppress current use. Later reject stale returns and retain dated dispositions across edits. |
| P03 Demand | `data-pack/g3/b/source-coverage.json` and `app/src/components/g3/b/Market.svelte` describe scoped measures and gaps. | Add Thai admission, grain, linkage, missing months, unit and rights by source. Withhold Thai launch-year units. Keep annual England PCA separate from monthly EPD. |
| P04 Trace and benchmarks | `app/src/components/Drawer.svelte` and `data-pack/SPEC.md` support source and locator lookup. | Add one-action source **and** receipt trace, endpoint, exposure, comparator, counts, interval meaning and failures. Repeat scope and null reason in print. |
| P05 Search scope | `data-pack/g3/c/patent.json` and `app/src/components/g3/c/Patent.svelte` show dated leads. | Add executed query, filters, index edition, depth, dates, exclusions and gaps. A documented zero-hit search has a count of zero. Blocked, excluded and unrun searches have null counts. |
| P06 FTO handoff | `app/src/components/g3/c/Fto.svelte` and `app/src/lib/g3/b/index.ts` support local review and regulatory referral. | Print a dated issue per activity/jurisdiction, with spec field, original span/locator, parent claim, family, register date or gap, reviewer question and next source. Route Thai membership to DIP and filing to RA. |
| P07 First sale | `app/src/components/LaunchWindow.svelte` compares forecast coverage with the team's target. | Deferred. Compute conditional bounds only from dated BE, filing, supply, tender and counsel inputs. Removing an input makes the affected bound unknown and identifies its owner. |
| P08 Scenarios | `app/src/lib/g3/a/calculate.ts` and `app/src/components/g3/a/Studio.svelte` implement base, downside and delayed assumptions. | Now label WF005 rows as simulation. Later expose three five-year series, units, versioned price assumptions, formulas and annual sensitivity. Delaying launch preserves channel quantity, zeroes prelaunch firm units/revenue and leaves margin null. Changing net price preserves market price. |
| P09 Funding memo | Studio copies scenarios. `documents/render.py` builds five document types. | Deferred. Reopen a dated internal memo with its threshold, assumptions, evidence, blocker, owner, deadline and reopening trigger. |
| P10 Review capacity | `app/src/lib/g3/a/registry.ts` reads frozen queue capacity and ranks. `app/src/lib/g3/c/index.ts` tracks issue review. | Deferred. Add a reviewer worklist with deadline, ordering reason, deferred cases and reasoned manual override. Preserve frozen model order separately. |
| P11 Thai filing | `app/src/components/g3/b/Regulatory.svelte` shows guidance and referral. | Deferred. Record comparator, BE basis and governing edition. Each missing item keeps readiness open with question, evidence request, owner and due date. |
| P12 Next action | G3 `ModuleView.openTasks` and lane C review tasks already name actions. | Now show the receipted blocker, owner if known and next question. Timed human comparison with correctness against the current checklist is deferred. |

## Public evidence pack

Proposed `data-pack/research/` contains `SPEC.md`, `export.py`, `allowlist.json`, synthetic `fixtures/` and `editions/<edition>/{manifest.json,fields.json,sources.json,receipts.json,NOTICE}`. Stage only the sealed edition. Its manifest records schema, edition, research commit, as-of date, compatible base digests, byte length and SHA-256 per member. Source and receipt entries each have a stable ID, issuer, edition, SHA-256 of original Git blob bytes, exact locator and public-safe summary. Record licence, terms URL, attribution, transformations, redistribution and commercial-use decision per admitted asset.

| Family | Allowlisted public projection |
|---|---|
| S1 | From `solo/data/{SOURCE-MATRIX.csv,THAI-ADMISSION.json}`, show project-authored admission decisions. Separate access, integrity, rights and fitness. NHSO selected UCS QTY has unverified physical units. March 2023 and all 2024 are missing. DDC denominators count persons. HDC is prefix-only. Publish zero raw Thai rows with unresolved rights. Credit NHSBSA for admitted England PCA aggregates under [OGL v3](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). |
| S2 and S2b | Keep the schema stop and zero admissions under v1 beside the train-only v1.1 engineering smoke. S2b admitted 1,250 documents and 160,567 passages. Five queries returned ranks, three recovered their own citation in the top ten. Held-out overlap unverified, independent evaluation NOT_RUN. Ship counts only. FiNE text would require separate field admission and attribution to Knappich, Hätty, Razniewski and Friedrich, source, licence link and changes under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). |
| S3 and W14 | Copy approved leaves of `forecast/{AUDIT-S3,DIAGNOSTIC-RESULTS,results}.json`. Keep CURRENT_RELEASE, REVISED_HISTORY_DIAGNOSTIC, England community-dispensed December tablets, development exposure and simulated cutoff adjacent. Show eligible/predicted/failed/matched, MAE, MASE, WQL and interval measures with denominators where reported. Distinguish TimesFM's CPU addendum. Withhold the historical primary estimate. |
| S4, S6 and protocol | Project approved context from `solo/{IS1-REUSE,EXPOSURE-LEDGER}.csv` keyed by exact component/item. Carry allowed and prohibited uses. S4 is historical method reuse. S6 rehearsed scoring on synthetic controls. AMEND-SOLO-01 defines prospective rules. Real opening, independent custody and human validation remain untested. |
| S5 | From `solo/pv/summary.json`, copy dated US query counts, decade bins, grant date range and evaluator questions. Government public-domain treatment requires asset-specific evidence, as in the CMS factual-field precedent in [G3B](../receipts/MW-G3B-BE.md). Publish authored census summaries only. Exclude sample abstracts, private restoration material and register conclusions. |
| W5/W9 | Allowlisted synthetic WF005 identity, spec and packet hashes, scenario fields and issue questions with SIMULATION visible. Preserve legal_clearance_issued=false. Product linkage requires exact identity and both pins. |

**Export procedure.** From the research checkout, invoke Market Window's exporter with explicit research revision, reviewed allowlist and disposable output directory. Read only named tracked blobs using Git object access. Verify both source and receipt hashes before parsing. Each rule names a JSON pointer, CSV key and column, or receipt span, its rights decision, type, label and allowed public output. Never traverse directories, follow input links, read protected/held-out data, open anything under `_private_artifacts/` or copy whole receipts. Keep private paths, secrets, personal data, model inputs, evaluator labels and unapproved free text out of every member, diagnostic and printout. Give external UI workers synthetic examples or the approved public projection only.

Emit deterministic UTF-8, check schema, field inventory, path leakage, rights and member hashes, then promote only checked bytes. Unknown enums, unsupported fields, absent locators or altered dependencies withhold the affected value with a public reason. A bad manifest rejects the edition. Never auto-repin, substitute a prior estimate, recompute statistics or aggregate chips. Store safe receipt summaries offline so tracing works without access to the research repository.

## Reader and display contract

Add a sibling to `Backend.g3` in `app/src/lib/backend.ts`. Keep G3's `mw-g3/1.0.0`, ModuleHost view props 1.1.0, G2 packs and historical replay independently readable. Proposed wire types (both readers emit identical JSON):

```ts
type Binding = {caseId: string, specId: string, version: string,
  specSha256: string, packetSha256: string}
type ResearchQuery = {baseDigest: string, asOf: string, binding: Binding | null}
type Label = "observed" | "forecast" | "scenario" | "human-pending" | "UNVERIFIED"
type Status = "BLOCKED" | "NOT_RUN" | "EXCLUDED" | null
type Field = {id: string, value: string | number | boolean | null,
  label: Label, status: Status, originalState: string | null, reason: string | null,
  unit: string | null, scopeId: string, traceId: string, owner: string | null}
type Pane = {version: "mw-research/1.0.0", edition: string | null,
  state: "available" | "partial" | "unavailable" | "incompatible",
  header: SpecHeader | null, bindingState: "general" | "current" | "STALE", fields: Field[],
  scopes: Scope[], traces: Trace[]}
interface ResearchApi { read(query: ResearchQuery): Promise<Pane> }
```

`SpecHeader` carries the sealed binding plus presentation, jurisdiction, channel, cutoff and field-specific missing owners. Every field declares general or case scope through `scopeId`. On mismatch, retain general rows and expose only stale metadata for case rows. `Scope` resolves endpoint, geography, presentation, exposure, event period, availability, cutoff, retrieval and limitation. `Trace` resolves both locators and pins, rights and snapshot, or an explicit missing-support record. Validate requested binding against the locally selected current spec and sealed packet. General studies remain general even when opened from a dossier. Enforce evidence cutoff before returning rows. The web reader checks bounded bytes against `app/pins.json`; Tauri command `research_read` delegates to `mw-app-core` for the same checks on bundled resources. An absent optional pack returns unavailable. Incompatible bytes return no values. No arbitrary file paths, writes, connector calls or replay reveals.

Display one evidence label per field. Preserve original codes including NOT_ESTIMABLE, NOT_REVIEWED and NOT_MEASURED. Admission precedes fixture inheritance. Explicit assigned reviews take human-pending. Other synthetic values take scenario. S3 audit metadata is observed, performance is forecast diagnostic. Missing support yields UNVERIFIED and null. For spec fields follow PANE-REQUIREMENTS' provenance rules, including documented issuance, target, cutoff and horizon for official projections.

| Key | EN | TH |
|---|---|---|
| observed | Observed | ข้อมูลที่ตรวจพบ |
| forecast | Forecast | ผลพยากรณ์ |
| scenario | Scenario | กรณีสมมติ |
| human-pending | Awaiting review | รอผู้รับผิดชอบตรวจ |
| UNVERIFIED | Unverified | ยังไม่ยืนยัน |
| BLOCKED | Blocked | ติดข้อจำกัด |
| NOT_RUN | Not run | ยังไม่ได้ดำเนินการ |
| EXCLUDED | Excluded | ไม่นำมาประเมิน |

## Dispatch and acceptance

One working tree, no executor Git writes, unique scratch directories, ports and Cargo targets. Each card owns its named receipt under `docs/receipts/`. Freeze signatures and fixtures first. BE is the only integrator for shared backend files, registration, pins and staging throughout. Each subsequent backend card owns only its named submodules and unit fixtures. Main and co-planner review evidence and integration. No push.

| Card / model | Exclusive paths and handoff |
|---|---|
| MW-RP-BE / Codex GPT-6.2 Sol xhigh | Own `data-pack/research/**`, `app/src/lib/research/**`, `app/src/lib/backend.ts`, `app/crates/mw-app-core/src/{research.rs,lib.rs,main.rs,g3/mod.rs}`, Tauri registration/resources config, pins, staging/parity scripts and `app/tests/research/**`. Publish fixture JSON first, then exporter, web/native readers and unit tests. |
| MW-RP-UI / OpenRouter, USD 10 total | After types/examples, own `app/src/{App.svelte,app.css,lib/state.svelte.ts,lib/i18n.ts,components/Rail.svelte,components/research/**}`. Gemini 4 Neon directs, GLM 5.4 leads, DeepSeek V4.1 Flash builds, MiMo V2.6 Flash polishes sequentially on shared files. Add dossier research route before G3 ModuleHost dispatch. Use Market Window tokens, light/dark, 390 px stacking, one-action traces, bilingual A4 and a plain-language trust summary of scope, limitation and next question. |
| MW-RP-TEST / Codex GPT-6.2 Sol high | After fixture freeze, own `app/e2e/research/**` including accessibility, overflow, parity and print fixtures. Run against integrated BE/UI and retain evidence. UI authors write no tests. |

Follow-on cards below use Codex GPT-6.2 Sol **xhigh** for binding, ordering and calculations, **high** otherwise. For each unique key below, own only `app/src/lib/workflow/<key>.ts`, `app/crates/mw-app-core/src/workflow/<key>.rs` and `app/tests/workflow/<key>/**`, with Rust unit tests inline. BE owns the parent registrars and wiring to existing lane adapters. Minimal read-only fields in the pane ship first; mutable workflows follow review.

| Card (key), dependency | Backend acceptance |
|---|---|
| MW-RP-SPEC (spec), BE, xhigh | Dossier/Studio/FTO share P01/P02 identity. Changed strength or packet digest reopens the issue and rejects stale returns. |
| MW-RP-SEARCH (search), BE, high | Patent records P05 executed scope and all three gap states. |
| MW-RP-HANDOFF (handoff), SPEC + SEARCH, high | Patent/FTO/Regulatory emit P06 jurisdiction/activity packets and dated returns. |
| MW-RP-FILING (filing), SPEC, high | Regulatory emits P11 open questions for RD/RA. |
| MW-RP-QUEUE (queue), HANDOFF, xhigh | Portfolio/FTO reproduce P10 capacity and override history. |
| MW-RP-BOUNDS (bounds), HANDOFF + FILING, xhigh | Studio/Market reproduce P07 conditional bounds and P08 annual scenario invariants. |
| MW-RP-MEMO (memo), BOUNDS + QUEUE, high | Studio supplies versioned P09 memo payload for document rendering and P12 blockers. Reopen prior edition after edits. |

**Release fixtures.** Verify deterministic export twice. Compare web and Rust on every label/precedence rule, null versus zero, missing locator, tampered source and receipt separately, unknown enum, denied synthetic raw row, stale binding and future evidence. S3 December +1 AutoETS minus seasonal naive must show 304 pairs, eight origins, 38 ingredient clusters and a rounded MAE difference of −1,252,967 tablets (95% cluster interval −2,113,051 to −660,704). The interval describes the error difference on this panel. W14 shows zero admitted pairs and null estimate. S5 shows 83/70/172 US grants for amlodipine/atorvastatin/metformin through 2025-12-30, with claim, term and status checks NOT_RUN.

On the same row switch TH/EN, navigate with keyboard, inspect light/dark at 390 px and desktop, then print both A4 editions. Compare IDs, quantities, units, original states, caveats, full pins, locators and counsel notice. Check focus return, screen-reader labels, Thai glyphs, heading breaks and clipped rows. Record fixture IDs, screenshots and print results. MCP/A2A access and formal G6 PDF conformance require separate integration tests.

**Interpretation.** A hash verifies bytes. Counsel determines FTO. Neither grant hits nor expiry establishes first sale. Thai filing and BE decisions require qualified review. Rank, accuracy, calibration, trust and time-saving claims need their own evidence. Showing limitations beside values applies Amershi et al.'s capability guidance. Harvey provides a comparator for tracing reviewed cells. Pane comprehension and speed remain unmeasured. [Primary study](https://www.microsoft.com/en-us/research/publication/guidelines-for-human-ai-interaction/), [Harvey Review Tables](https://www.harvey.ai/platform/review-tables)
