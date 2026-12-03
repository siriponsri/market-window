# Three-question dossier plan

**3 December 2026 | Product Owner (Claude Sonnet 5.5) proposal for planner and co-planner review | Plan only: no code, no data and no result in this file has been produced.** It turns the approved research story of the [D81 re-plan](https://github.com/siriponsri/patent-to-pilot/blob/main/docs/v2/replan/REPLAN-D81.md) (lane copy `docs/v2/replan/REPLAN-D81.md`) into screens, data contracts and acceptance tests. Governing product documents: [PRODUCT](../../PRODUCT.md), [DESIGN](../../DESIGN.md), [research pane plan](RESEARCH-PANE-PLAN.md), [reader contract](../../data-pack/research/SPEC.md). Under D51 the Product Owner designs screens, copy and styling. Codex owns readers, exporters and every test.

## 1. Decision requested

Present one dossier that answers three questions in this order, each with its own evidence state:

| # | Question the reader asks | Source study | State on 3 Dec 2026 | Evidence label on screen |
|---|---|---|---|---|
| 1 | When could the market open? | LOE-Bench US entry queue (registered, complete) | **Measured** for the retrospective benchmark. Track A forecasts are prospective, outcomes pending. | The benchmark result is `observed`. Each drug's rank and M3 estimate are `forecast`. |
| 2 | What evidence might block entry? | Study R, claim limitation to cited-passage locators | **Pending.** Protocol not frozen, nothing run. `legal_clearance_issued=false` throughout. | `UNVERIFIED` with status `NOT_RUN` until a frozen run exists. Then `forecast` for model output and `human-pending` for each row until a named person verifies it. |
| 3 | Will demand still be there? | Study F, demand range around dated generic entry | **Pending.** Kill rule may reduce it to descriptive evidence. | `UNVERIFIED` with status `NOT_RUN` until a frozen run exists. Then `forecast` for the range, `scenario` for any user-set overlay, `observed` for history. |

The three states must never share one colour, one headline number or one chip. A reader sees at a glance which answers exist today and which wait for a study.

## 2. Evidence for the design (planner evidence rule)

| Claim in this plan | Primary paper | Benchmark or named competitor | Status |
|---|---|---|---|
| Q1: the model ranks, the age clock is the comparator, and the incremental gain over M1 is a null | [LOE-Bench readout and benchmark card](https://github.com/siriponsri/loe-bench-readout/blob/b78c774/docs/loe-bench/BENCHMARK-CARD.md), [release](https://doi.org/10.5281/zenodo.24629100) | M1 and B1 baselines inside LOE-Bench. Registered values: M3 recall 66.85%, precision 26.62% at one review in five, H1 +20.37 points (95% CI +14.37 to +26.16), +1.36 over M1 (CI −2.20 to +3.01) | **Measured** for the retrospective registered test. Prospective Track A is unscored. |
| Q2: limitation-level evidence retrieval beats whole-claim retrieval | FiNE-Patents ([arXiv 2605.02392](https://arxiv.org/html/2605.02392v1), CC BY 4.0) | The paper's baselines: ROUGE-L 13.6, Qwen3-Embedding-8B 17.4, Qwen3.5-397B hierarchical 27.4 passage F1 | **Untested hypothesis** for our models. The published numbers are an external reference. |
| Q2: the second benchmark is hard and nearly saturated near 0.06 | DAPFAM ([doi](https://doi.org/10.1016/j.array.2026.100720)), PatenTEB ([arXiv 2510.22264](https://arxiv.org/html/2510.22264v1)) | patembed-large 0.069 OUT nDCG@100; hybrid RRF 0.0625 | External reference. DAPFAM is research-only (CC BY-NC-SA 4.0) and never ships. |
| Q3: foundation models may beat AutoARIMA around entry events | Chronos ([arXiv 2403.07815](https://arxiv.org/abs/2403.07815)), TiRex ([arXiv 2505.23719](https://arxiv.org/abs/2505.23719)). The planner confirms the Chronos-2 link before publication. | AutoETS and AutoARIMA, which already win on steady-state series (S3, in the sealed edition: 304 pairs, MAE difference −1,252,967 tablets, interval −2,113,051 to −660,704, for the England December panel) | **Untested hypothesis.** S3 is a measured result on a different task. |
| Showing limits beside every value, and tracing a cell to its source | Amershi et al., [Guidelines for Human-AI Interaction](https://www.microsoft.com/en-us/research/publication/guidelines-for-human-ai-interaction/) | [Harvey Review Tables](https://www.harvey.ai/platform/review-tables) | External references. Our comprehension and speed are unmeasured, so the plan makes no user-benefit claim. |

### 2.1 Track A provenance (what Question 1 must say)

Source: the [public readout repository](https://github.com/siriponsri/loe-bench-readout) (README and benchmark card), the [Zenodo release](https://doi.org/10.5281/zenodo.24629100) that holds the frozen forecast bytes, and the [OSF registration](https://doi.org/10.17605/OSF.IO/P2SMD). Competitor and external reference for the same claim: none exists for prospective abstention-aware entry queues, so the in-benchmark M1 age-clock baseline is the only comparator, and it is a measured result on the registered retrospective test only.

| Fact | Value shown | Evidence state |
|---|---|---|
| Forecasts frozen prospectively | 28 November 2026, reference date 27 November 2026, 651 drugs, 130-slot review queue per horizon | `observed` as a dated record, with the Zenodo and OSF links in the drawer |
| 12-month readout | On or after 27 November 2027 (descriptive, first panel for H3) | `UNVERIFIED`, `NOT_RUN`, `OUTCOME_PENDING` |
| 24-month readout | On or after 27 November 2028 (H1, H2, H3 in the registered order) | `UNVERIFIED`, `NOT_RUN`, `OUTCOME_PENDING` |
| What the forecast is not | A statement about one drug, a launch date or a legal position | Copy rule in section 5 |

The Q1 row therefore carries three separate statements that never merge into one number: the retrospective result (measured), the frozen forecast (a timestamped claim awaiting outcomes) and the outcome (pending until the readout dates above). Each readout opens as a new sealed edition from the public tooling's `PENDING` or verified result. The product never contacts outcome sources itself and never writes an outcome earlier than the tooling reports it.

## 3. Reading flow and screens

Principles from DESIGN stay in force: one question per screen, answer first, evidence behind a drawer, no new top-level navigation, at most three next actions, at most four facts rows. Counsel sentence in the bottom bar on every screen. No word that states a legal conclusion.

### 3.1 Screen map (all reuse existing components)

| Screen | Route | Reuses | New |
|---|---|---|---|
| **Overview, "Three questions" strip** | `#/drug/<id>` (existing Dossier) | `Facts.svelte` (ruled rows, role tag, citation), `LaunchWindow.svelte` for question 1, the research `LabelTag` and `StatusTag` | One strip of three facts rows above the existing cards. Each row names the question, the answer state and a link to its screen. No new colour. |
| **Q1 When could the market open?** | existing Overview and `#/drug/<id>/market` | `LaunchWindow` (two dates and hatched uncovered interval), `Facts`, existing `Drawer` for registered values, `#/replay` for historical cases | A "Review queue position" row: released rank, review budget flag, M3 estimate wording "Model estimate (M3)", Track A outcome state "Pending". The registered benchmark values appear once, with cohort context. |
| **Q2 What evidence might block entry?** | `#/drug/<id>/fto` and `#/drug/<id>/patent`, audit under `#/drug/<id>/research` | Review table of `Fto.svelte` (original text beside our product, state tags, Verify, Flag, Lock), `Patent.svelte` search-scope panel, research `TraceDrawer`, `AuditTable` with the windowing of [MW-RP-PERF](../receipts/MW-RP-PERF.md) | A **Limitation evidence** panel: one row per claim limitation with original text in its source language, up to three candidate passages with locator, score kind, source link, and one state. Gap rows are first-class (see 3.3). |
| **Q3 Will demand still be there?** | `#/drug/<id>/market` and Studio | `Market.svelte` measure panels, `LaunchWindow` hatching idiom, `Studio.svelte` scenario inputs, `Facts` | A **Demand range around entry** panel: observed history, dated entry marker, forecast median with an 80% interval, the two baselines beside it. A table equivalent is always present. |
| **Audit and print** | `#/drug/<id>/research`, A4 print | The shipped research pane | Three new groups appear in the pane when an edition carries them. Print opens every group (shipped in MW-RP-PERF). |
| **Dossier PDF** | G6 document system | `documents/render.py` five document types | Later: a three-question summary page. Not in this plan's first build. |

### 3.2 The strip, in words

Each row reads as one sentence plus a state, in Thai first (draft copy for review by the planner and the Thai writing skill):

| # | Thai (draft) | English (draft) | State words |
|---|---|---|---|
| 1 | ตลาดอาจเปิดเมื่อไร | When could the market open? | Model estimate (M3), Track A outcome pending |
| 2 | มีหลักฐานอะไรที่อาจขวางการเข้าตลาด | What evidence might block entry? | Not run, or Awaiting review once rows exist |
| 3 | ความต้องการจะยังอยู่หรือไม่ | Will demand still be there? | Not run, or Forecast range with its interval |

Each heading needs a render check for orphan lines at 390 px in both languages. If the Thai wraps to a two-word last line, shorten the sentence rather than force a break.

### 3.3 Evidence locator rows and `UNRESOLVED_LIMITATION`

A claim is split into limitations. For each limitation the screen shows exactly one of these row states, always with an icon and a word:

| Row state (original code) | Label and status | What the screen shows |
|---|---|---|
| Candidate passages found | `forecast`, status null, until a person acts | "Candidate passages" (never "Matched" or "evidence found"), up to three, each with locator and a trace button, and the line "Model output, not reviewed". Reviewer actions follow the FTO review table: Verify, Flag, Lock. After a person verifies, the row becomes `human-pending` cleared for that scope and shows the named reviewer and date. |
| `UNRESOLVED_LIMITATION` | `UNVERIFIED`, status `BLOCKED` | An amber gap row: the limitation text, the reason the model returned none (for example below the frozen score floor or no passage in the pool) and the next question for the evaluator. It is a gap, never a "no match" conclusion. It carries an owner or "Owner not recorded". |
| Not run | `UNVERIFIED`, status `NOT_RUN` | The limitation text and "Not run". |

The words "clear", "safe", "infringes", "valid", "no risk" and any traffic light never appear. The reading words Matched, Partial and No match found stay reserved for the human review table (DESIGN). A retrieval score is shown with its kind (for example "reranker score, not a probability") and is never calibrated into a percentage unless the frozen protocol calibrated it.

## 4. Data contracts (extend `mw-research/1.0.0` compatibly)

Today the reader checks closed key sets and the exact version string, so a naive extension breaks readers. The proposal is an **additive minor version** with these rules, all for the Codex back-end card:

1. Version becomes `mw-research/1.1.0`. Readers accept `1.0.0` and `1.1.0` from a closed list. A `1.0.0` edition renders exactly as today, byte for byte, with no new group. A `1.1.0` edition may carry the optional members below.
2. Every addition is an optional member. The closed sets of `Label` (five) and `Status` (three) **do not change**. Pending studies use `UNVERIFIED` plus `NOT_RUN` with a reason, not a new label. A new closed word would break the shipped parity tests and the Thai and English label table.
3. Every number or locator that the UI shows still flows through `Field` with its `scopeId` and `traceId` (source and receipt). The new structures hold tables, and each cell references a `Field` ID or a `traceId`. A cell without support is withheld by the existing rules (null, missing trace, unknown enum).
4. The edition manifest lists the new members in `files` with byte length and SHA-256, and records `weightsLicence` and `dataLicence` per study (see 4.4).
5. A pane that fails any check yields `incompatible` with no values, as today.

### 4.1 Question 1: queue position (no new wire type)

Reuse the pack readers (`forecast-24.json`, `queue-24.json`, `roster.jsonl`) and the registered constants in `registered.ts`. The only addition is one `Field` family in the research edition for the **Track A outcome state** per drug, so the screen can say "Pending" with a source: `q1.outcome.<drugId>` (value null, status `NOT_RUN`, `originalState: "OUTCOME_PENDING"`, scope endpoint "first final US generic approval", availability and horizon dates from `pack.json`). When outcomes are scored after the 27 November 2027 and 2028 horizons, a new edition fills them. No outcome is inferred earlier.

### 4.2 Question 2: limitation evidence (new optional `locatorSets`)

```ts
type LimitationState = "CANDIDATES" | "UNRESOLVED_LIMITATION" | "NOT_RUN";

type Candidate = {
  rank: number;                 // 1-based, as returned by the frozen run
  passageId: string;            // stable ID in the cited source document
  locator: string;              // exact span, same grammar as EvidenceRef.locator
  traceId: string;              // joins source + receipt, as for any Field
  scoreKind: string;            // for example "reranker-logit"; never relabelled as probability
  score: number | null;
};

type LimitationRow = {
  limitationId: string;         // stable within the claim
  textLang: "en" | string;      // language of the original claim text
  text: string;                 // original claim wording, shown as supplied
  state: LimitationState;
  candidates: Candidate[];      // empty unless state is CANDIDATES
  reason: string | null;        // required when state is UNRESOLVED_LIMITATION
  owner: string | null;
  reviewFieldId: string | null; // the Field that carries human-pending and the reviewer once assigned
};

type LocatorSet = {
  id: string;
  claimRef: string;             // patent number, claim number and parent claim
  scopeId: string;              // Scope with endpoint, jurisdiction, as-of and the frozen protocol ID
  protocolId: string;           // dated frozen protocol, same ID as the Study R commit
  modelCard: { name: string; weightsLicence: string; dataLicence: string };
  legalClearanceIssued: false;  // literal type: the reader rejects any other value
  rows: LimitationRow[];
};
// Pane gains: locatorSets?: LocatorSet[]
```

Rules: the reader rejects a set whose `legalClearanceIssued` is not literally `false`, whose `modelCard.weightsLicence` is not on the commercial allowlist (4.4), or whose candidate lacks a source and receipt. `rows` keep the claim's own limitation order. Candidate text is never copied into the edition beyond the licensed summary that sources.json already allows. The locator and a short summary reach the screen, and the full passage opens from the source link.

### 4.3 Question 3: demand range (new optional `demandRanges`)

```ts
type DemandPoint = { period: string; value: number | null; fieldId: string };   // observed history

type DemandRange = {
  id: string;
  eventId: string;              // dated generic-entry event, aligned to the LOE-Bench approval date
  entryDate: string;            // observed, with its own trace
  entryTraceId: string;
  ingredient: string;
  unit: string;                 // tablets, items or dollars, never mixed in one range
  geography: string;            // US Medicaid SDUD or UK EPD, never merged
  horizonMonths: 12;
  history: DemandPoint[];
  forecast: {
    model: string;              // for example a foundation model or AutoARIMA, whichever the frozen protocol names
    median: DemandPoint[];
    lower80: DemandPoint[];
    upper80: DemandPoint[];
    intervalMeaning: string;    // what the 80% interval covers and the measured coverage, as written in the protocol
  } | null;                     // null when the kill rule applied, with a reason
  baselines: { autoets: DemandPoint[]; autoarima: DemandPoint[] };
  protocolId: string;
  mode: "predictive" | "descriptive";   // descriptive when the study kill rule fired
  scopeId: string;
};
// Pane gains: demandRanges?: DemandRange[]
```

Rules: every `DemandPoint` is a `Field` reference so source, receipt, null reasons and the England guard apply. Future entry is never a predictor, so `entryDate` may only appear after the history it explains. A `descriptive` range draws history and the entry marker only and says "No forecast is shown" with the protocol's reason. A scenario overlay (Studio) is a separate series labelled `scenario` and is never merged into the forecast or its interval. No Thai demand range appears: Thai launch-year units stay withheld (S1 admission) until an admitted source exists.

### 4.4 Rights gate (hard rule)

A `weightsLicence` or `dataLicence` outside this closed allowlist withholds the whole set with the reason "Licence does not allow product use": Apache-2.0, MIT, CC BY 4.0, OGL v3, public domain with asset evidence. DAPFAM (CC BY-NC-SA 4.0) and any weights or embeddings trained on it never enter an edition, and the exporter refuses them. The model card is shown in the drawer so a reader can see which model produced a locator. This implements the D81 product-link rule (Qwen3 Apache 2.0, BGE MIT, anticipate Apache 2.0).

### 4.5 Header and scope additions

`Scope.endpoint` and `limitation` carry the study ID and protocol ID. No change to `Binding`. A case binding (for example WF005) stays separate: locator sets and demand ranges are general research unless a verified case binding supplies the claim reference, and a STALE binding withholds case-bound rows as today.

## 5. Evidence label behaviour per question

| Item | Label | Status and original state | Copy rule |
|---|---|---|---|
| Registered benchmark numbers (Q1) | `observed` | null | Quote exactly with cohort, one review in five, 24 months. Never "chance for one drug". |
| Drug rank, M3 estimate (Q1) | `forecast` | null | "Model estimate (M3)". The queue shows review order, not a probability for one drug. |
| Track A outcome (Q1) | `UNVERIFIED` | `NOT_RUN`, `OUTCOME_PENDING` | "Outcome pending. Scored after the horizon date." |
| Candidate passage (Q2) | `forecast` | null | "Model output, not reviewed". |
| Reviewer verdict on a row (Q2) | `human-pending` until a named person verifies | null | Shows reviewer and date after Verify. Lock requires Verify. |
| Unresolved limitation (Q2) | `UNVERIFIED` | `BLOCKED`, `UNRESOLVED_LIMITATION` | Gap row in amber with icon, word and next question. |
| Study not frozen or not run (Q2, Q3) | `UNVERIFIED` | `NOT_RUN` | "Not run" with owner and the protocol milestone. No placeholder number. |
| Observed demand history (Q3) | `observed` | null | Dated source and unit beside every point. |
| Forecast range (Q3) | `forecast` | null | Median with 80% interval, interval meaning and baseline beside it. |
| User overlay (Q3 and Studio) | `scenario` | null | Own series, hatched legend text "Scenario", no merge with forecast. |
| Kill-rule outcome (Q2, Q3) | `UNVERIFIED` | `EXCLUDED`, protocol reason | "Descriptive only: the registered condition for a forecast was not met." |

All five labels and three statuses keep their shipped Thai and English words. No sixth label is added.

## 6. Thai-first UX

1. Default language follows the system when it is Thai. Thai copy is written first and English follows. Each new string is reviewed with the project Thai writing skills, then measured by bounding box with the real fonts (DESIGN: leave 10 to 25 percent extra width).
2. Source text stays in its original language with a language label. Claim limitation text is almost always English and sits in a quoted block with "ภาษาต้นฉบับ: อังกฤษ" style labelling, even on a Thai screen.
3. Dates use the Buddhist year in Thai mode. Digits stay Arabic and tabular. Units stay in English where the source names them (`tablets`).
4. No uppercase transform, no letter-spacing, no italics on Thai. Emphasis by weight.
5. Question headings and group headings use `text-wrap: balance`. No line of one or two words in titles, body, captions or figure labels (owner rule). The existing `shortHeadingLines` helper extends to the three new panels.
6. A gap is said in plain words: "ยังไม่พบข้อความที่ตรงกับข้อกำหนดนี้ ผู้ตรวจต้องค้นต่อ" style, never "ไม่มีความเสี่ยง". The Thai counsel sentence stays in the bottom bar.
7. Typography, colour and component tokens do not change. A hatched interval uses the existing amber hatching and means "not supported or not covered" only. The 80% forecast interval uses a navy tint band with a direct label, not amber, so that "uncovered" and "uncertain" cannot be confused.

## 7. Acceptance tests (Codex writes and runs; UI authors write none)

**Contract and reader (unit, web and Rust parity)**

1. A `1.0.0` edition renders byte-identically to the shipped `research-v1` pane. A `1.1.0` fixture carrying `locatorSets` and `demandRanges` renders. An unknown extra key, an unknown label or status, or a bad version yields `incompatible` with no values.
2. `legalClearanceIssued: true` is rejected. A `weightsLicence` such as `CC-BY-NC-SA-4.0` withholds the set, and the exporter refuses to emit it.
3. Every candidate and every demand point without both a source and a receipt is withheld with a reason. A `UNRESOLVED_LIMITATION` row without a reason is rejected.
4. Null stays null: a documented zero is zero, a missing demand point is a gap. A `descriptive` range shows no forecast series.
5. Future entry as predictor: a range whose `entryDate` precedes the forecast origin is shown, and a range that uses an entry date after the cutoff is rejected.
6. STALE binding withholds case-bound locator rows and keeps general rows.
7. Deterministic export twice, with hashes recorded for the new members.

**Browser (Playwright, EN and TH, light and dark, 390, 1280 and 1440 px)**

8. Strip: three rows, each with an icon, word and link, no value for a pending study, no red-line phrase (`legal clearance`, `FTO cleared`, `validated`, `Thai national demand`, `clear`, `safe`, `infringes`, `no risk`).
9. Q1 reproduces the registered values exactly (66.85%, 26.62%, +20.37, +14.37 to +26.16, and the M1 null +1.36 with its interval) beside cohort context, and shows "Pending" for every Track A outcome.
10. Q2 fixture: a candidates row with a working source and receipt drawer (Esc returns focus), an `UNRESOLVED_LIMITATION` row visible in the table and in print, and Verify, Flag and Lock in the FTO tab order. A verified row shows the reviewer and date.
11. Q3 fixture: median, 80% band, baselines and the table equivalent. Table values equal the chart's `aria-label` values. A descriptive range shows "No forecast is shown" with the reason.
12. Keyboard order is strip, question content, audit, next actions. Every control has label-in-name. Axe reports zero violations, and each scan finishes inside the 120 s budget without raised timeouts.
13. No horizontal overflow, no clipped audit cell and no one- or two-word heading line, measured with the existing overflow and heading helpers.
14. A4 print in both languages carries the limitation, each locator and SHA-256, every gap row and the counsel sentence, and opens every windowed group.
15. Thai and English parity: every new key exists in both languages, and parity of values between the two renderings is asserted.

**Product-level checks**

16. Pack lint: no restricted or non-commercial data or weights in any shipped member. A recipe, not a copy, for restricted data.
17. DOM budget: the pane on the largest edition stays near the post-PERF figure (about 10,000 nodes, windowed groups over 60 fields), so axe stays inside budget.
18. One-click trace works from every new number and locator, and the drawer names the model card and licence.

## 8. What can be built now, and what waits

| Work | Now, with fixtures (no study result needed) | After results |
|---|---|---|
| Overview strip with three states | **Yes.** Q1 live from the pack, Q2 and Q3 show "Not run" from the sealed `NOT_RUN` pattern. | Rows switch automatically when an edition carries the fields. No code change. |
| Q1 queue position, registered context | **Yes.** All inputs exist (pack, queue, `registered.ts`). Add the `OUTCOME_PENDING` field family. | Outcome rows fill after the 27 Nov 2027 horizon scoring. |
| Contract `1.1.0` readers, rights gate, lint | **Yes (Codex).** Types and fixtures can be frozen first. | Real edition export after the frozen runs. |
| Q2 Limitation evidence panel, gap rows, review wiring to the FTO table | **Yes** with fictional claims and passages under the FIXTURE notice. | Real locators after the frozen FiNE run (planned 14 to 17 Dec) and the planner's licence check. Real rows stay `human-pending`. |
| Q3 Demand range panel, band, baselines, table equivalent | **Yes** with a fictional series. | Real ranges only if the Study F kill rule does not fire (100 or more usable US events). Otherwise the panel ships in descriptive mode. |
| Thai copy and render checks | **Yes** for headings, gap wording and labels. | Final claim wording after the results fix what can be said. |
| Study result claims (rank, accuracy, calibration, trust, time saved) | **No.** Nothing to claim yet. | Only as the frozen results allow, each with its own evidence. |
| Dossier PDF three-question page | No. Waits for G6 and results. | After integration, as a separate card. |
| Tauri WebView run, G6 PDF conformance | No. Remain NOT_RUN. | Separate integration tests. |

## 9. Proposed cards

| Card | Owner and model | Depends on | Output |
|---|---|---|---|
| MW-3Q-CONTRACT | Codex GPT-6.2 Sol xhigh | This plan approved | `1.1.0` types, closed key sets, rights gate, fictional fixtures, readers (web and Rust), unit and parity tests |
| MW-3Q-UI | Product Owner, Claude Sonnet 5.5 medium | CONTRACT fixtures | Overview strip, Q1 row, Q2 Limitation evidence panel, Q3 Demand range panel, Thai and English copy, print rules |
| MW-3Q-TEST | Codex GPT-6.2 Sol high | CONTRACT and UI | The tests in section 7 |
| MW-3Q-EXPORT | Codex GPT-6.2 Sol xhigh | Frozen Study R and F runs and the planner's licence review | Exporter rules, sealed edition `research-v2`, receipts |
| MW-3Q-PDF | Codex (D44 owner of the PDF dossier) | G6, results | Three-question summary page |

## 10. Risks and open questions for the planner

1. **Meaning of "measured" for Q1.** The registered benchmark is measured. Track A is a prospective forecast with outcomes pending, and the incremental gain over M1 is a null. The strip must say all three, or the reader will read a measured result as a per-drug prediction.
2. **Pending studies may end descriptive.** Both R and F have kill rules. The screens are designed so a descriptive result is a first-class state, not an error.
3. **Retrieval output is not a legal reading.** Candidate passages are leads for an evaluator. Whether any passage supports or defeats a claim is for qualified counsel. The panel never converts a score into a reading word.
4. **Overclaiming risk from DAPFAM near 0.06.** Even a significant gain on OUT nDCG@100 is small in absolute terms. The product shows locator quality only through the frozen protocol's own measures, with their denominators.
5. **Licence of the encoder weights.** Each shipped weight needs its licence checked at export, not assumed from the family name. The rights gate makes this a build failure rather than a review comment.
6. **Event alignment for Q3.** Entry dates come from LOE-Bench approval dates. A date is a first final approval, not a first sale. The screen labels it "first final US generic approval" and does not call it market entry.
7. **Open choice.** Whether the Overview strip should be the default landing for a drug, or a new rail entry. This plan recommends the strip on the existing Overview to avoid a fourth navigation level.
