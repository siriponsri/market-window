# COPLAN-D106 | Market Window UI review

**Approve with changes.** Proceed with local QA. Hold paid dispatch until recommendation 1 is satisfied. Use Flash low for one constrained styling pilot. No local comparison establishes its Svelte 5 or Thai competence, or a benefit from starting with a larger model.

Reviewed 13 December 2026 on product/ui-design-rules at `12c42c9fc6e3b9fd7e69fdfd183556d0a1b33276`. This is a source and policy review. Tests, image inspection and paid inference were **NOT_RUN** by this reviewer. Evidence below refers to that revision and the working [Terra audit](UI-RULES-AUDIT.md), sections Coverage and Fix batches, at its 102-image checkpoint.

## 1. P0 | Verify what can leave the machine

The live remote main tip and local origin/main both resolved to `1fb11c3f7ba930dc4cb59810ba390632cc2eef7d`. No advertised branch tip matched the working baseline. The comparison below returned 21 changed files, including the stylesheet, shell, shared translations and locator. [P-WIRE2](../../../HANDOFF.md) records no push. This does not establish whether each file is published elsewhere.

```sh
git ls-remote --heads origin
git diff --name-only 1fb11c3 12c42c9 -- app/src/app.css app/src/App.svelte app/src/lib/i18n.ts app/src/components
```

Main should verify allowed blobs against a public revision or obtain an explicit owner decision covering reviewed, unpublished product source. Do not publish to unblock dispatch. Use an isolated, sanitised input set with relative paths and no unrestricted workspace tools. Check automatic context, tool output and follow-up diffs too. Exclude research materials, screenshots, local data, private paths, credentials and personal information. If isolation cannot be verified, keep the card local and report BLOCKED. D54 still requires Thai open sources first and labelled synthetic substitutes where needed. Leave downloads and derived tables local. Do not replace existing evidence packs or send them to a model.

D106 specifically changes D42/D51 UI authorship and enables USD 10 for this phase. Codex retains every test and all backend work. Terra low owns visual QA. D107 explicitly resolves the generic routing conflict for GLM cross-review through 31 December 2026 inclusive. Use GPT-6.3 Astra medium on first-party Codex Default, standard tier, then restore DeepSeek V4.1 Flash 1017 audit and GPT-6.2 Astra high co-planning on 1 January unless extended. Recheck funds before any paid audit. Opus retains final design and integration authority. Main should record these exceptions to [standing instructions](../../../AGENTS.md), including the no-Git worker arrangement, before dispatch. Escalate any remaining model conflict to the owner once.

## 2. P0 | Establish the baseline before changing typography

Move Terra batch 4 ahead of edits for each affected route. The 102 default captures include a loading screen. Wait for a positive loaded marker and expected content. Keep loading and error states separate. Capture replay cases and reveals, drawers, expanded tables, input changes, forecast variants, real and synthetic locator states, research and fallbacks. Confirm U03 on rendered strings before removing wrap protection for long IDs. Resolve the missing Playwright browser locally or document an equivalent configured browser and recapture both sides. A Chrome screenshot cannot establish a Chromium suite pass.

## 3. P1 | Give shared files one owner

Terra batches 1 through 3 all touch `app/src/app.css`. Changing type after repairing wraps would invalidate those repairs. Use these sequential boundaries under `app/src/`, freezing each accepted diff before the next card.

1. Pilot U01/U02 in `app.css` only. Preserve status text and formula semantics. Verify the actual conditional formula and portfolio before expanding scope.
2. Same stylesheet owner, separate checkpoint. Set body scale, Thai leading, table primitives, focus and light/dark tokens together. Freeze global selectors. Give `lib/i18n.ts` a single dedicated copy card with approved key pairs after sizing. Route later shared changes back to those owners.
3. Shell and overview own `App.svelte`, top bar, rail, start, dossier, drawers, replay and remaining root components. Limit edits to markup and presentation. Preserve hash navigation, focus return and existing runes.
4. Forecast and locator own their component directories. Verify the dossier link still selects the edition-bound synthetic example and the standalone real sample retains attribution and unresolved limitations.
5. Research and G3 use separate cards per affected directory, including each lane's own drawer. Assign each path explicitly. No shared stylesheet overrides or changes to readers, state, exports or contracts.

Avoid a stronger first author. Isolate any required reactive change, especially loss of derived updates after locale changes, stale selections, event handling or dialog focus. Main specifies the invariant and Codex writes a failing reproduction before another implementation attempt. Split out backend work.

## 4. P0 | Gate every accepted batch

Codex first records the unchanged baseline and then runs `npm run check`, `npm test` and `npm run e2e` in `app/` for each candidate. Use the same staged fixture and flags. The [Playwright config](../../../app/playwright.config.ts) builds production and owns port 4179. Run serially with separate output directories. Leave MW_E2E_BASE_ONLY unset. Record MW_E2E_FULL and pack identity. Report full-pack checks separately if unavailable.

- Require zero check errors or warnings and zero failures across Vitest, including view, packReader, contract-1-1, backend-desktop, edition, forecast, locator, research, workflow and G3. Keep the entire suite enabled.
- Playwright must include journey, overflow, a11y, replay, forecast/forecast, locator/locator, research/{presentation,evidence,engine-results}, g3/a/{journeys,lane-b-integration}, g3/b/modules and g3/c/lane (all .spec.ts). Run affected specs first for diagnosis. Preserve accessibility, keyboard, print, attribution and exact evidence checks. No weakened selectors or skipped regressions.
- Historical P-WIRE2 counts were 284 Vitest passes with 19 skips and 194 browser passes with six skips. Only eight card checks reran after final CSS. Compare named skips against a fresh run. Block new skips, unexplained failures and missing required states. Report desktop separately as NOT_RUN unless exercised.

Codex should add hand-checkable good and bad fixtures plus rendered assertions.

| Check | Acceptance |
| --- | --- |
| Separators | Scan both dictionaries and visible text, accessible labels and generated content for U+00B7, U+2022, U+2014, U+2013 and double hyphens used between phrases. Preserve numeric ranges, identifiers and literal source quotes. Record exact exceptions. |
| Thai and English | Extend [overflow coverage](../../../app/e2e/overflow.spec.ts) beyond 1440/1280/390 and its six states. Wait for bundled fonts. Group DOM Range rectangles by line at grapheme boundaries. Check approved Thai word and phrase spans, no orphan tokens or numbers, balanced multiline labels with final width at least 40% of widest, zero Thai tracking, body at least 16 px, no clipping or page scroll sideways. Use Thai segmentation for triage and Thai reader review for ambiguous breaks. Keep permitted scrollable tables usable. |
| Tables | Map headers to typed columns including spans. Check computed alignment and rendered edges. Web numbers and headers align right with tabular figures, names left, codes and statuses centred. Check horizontal rules and absence of a cell grid or zebra bands. Keep print rules separate. |
| Cards and interaction | Inspect computed borders, pseudo-elements, background images and inset or outer shadows. Reject one-sided accents, decorative shadows and pills. Preserve visible keyboard focus, neutral dividers and justified overlay elevation. Check contrast, theme and language switches without reload, and focus restoration. |

Terra compares the same browser version, OS, DPR, fonts, data, route, interaction, scroll and reduced motion before and after. Use EN and TH, both themes, 1920×1080, 1366×768 and 390×844. Save paired full pages, viewport crops and pixel diffs locally by state. Repeat the baseline to identify rendering noise. Review every changed region side by side against its finding, including one clear focal element. Block unexplained changes, missing states and unreviewed images. Never auto-approve new snapshots. Astra reviews the actual diff and evidence, Terra signs visual coverage and Opus decides acceptance.

## 5. P0 | Meter attempts and stop early

Before dispatch confirm a dedicated non-resetting USD 10 key limit and remaining credit through an authorised operator. Use [OpenRouter credit reporting](https://openrouter.ai/docs/api/reference/limits) outside the worker. No credentials in receipts. Serialise calls. Record card, attempt, baseline, resolved provider/model/variant, UTC interval, before/after settled usage, billed tokens if available, charge delta, cumulative spend, remaining credit, review minutes and outcome. Count failed and cancelled attempts. Track subscription work separately. If attribution is uncertain mark UNKNOWN and reconcile before another call.

Proposed controls, subject to enforcement availability:

- Reserve USD 2 for remediation. Stop ordinary dispatch at USD 8. Require a bounded next attempt within the remaining allocation. Stop at USD 10 in all cases. If hard limits, isolation, billing or the next exposure cannot be verified, pause. Never replay an uncertain dispatch.
- At the routing snapshot USD 0.042/0.184 per million, 25k input and 4k output estimate USD 0.001786 per attempt. At routing ceilings 0.06/0.22 the estimate is USD 0.00238. Include repeated context, tools and reasoning across requests. Soft token targets cannot enforce spend.
- After the first failure check live full-model price and route immediately. [OpenRouter GLM-5.3](https://openrouter.ai/z-ai/glm-5.3) listed Crusoe at USD 1.19/3.74 per million in this review, about USD 0.04471 for that mix. This is a provider example, no T3 quote or authorised full-model ceiling. Verify availability, fallback, effective price and approval before upgrading.
- Allow one targeted Flash retry only for a bounded miss with new evidence. For a semantic regression skip the retry and refer directly to Main. Allow at most one approved upgrade, then BLOCKED. Stop immediately for data exposure, scope breaches or unknown charges. No silent provider substitution.

## 6. P1 | Keep the first milestone useful

Keep D106 first. Demonstrate one end-to-end path from a forecast interval and its provenance to a claim, source and unresolved item for evaluator review. Preserve the distinction between UK observations and Thai demand, and between candidate evidence and clearance. If the path is missing, file a functional card before polishing secondary screens. Evaluator time savings remain unmeasured.

The [SWE-bench paper](https://arxiv.org/abs/2310.06770) and [benchmark](https://www.swebench.com/) motivate testing repository changes against executable checks. They provide no head-to-head evidence for these models, Thai layout or product benefit. The proposed sequence and spending reserve are local hypotheses.

## GLM card brief

```text
ID / risk / accepted base SHA / prior attempts / finding and reproduction
Author GLM 5.3 Flash low. One UI change. No delegation or Git.
Allowed relative files and selectors / public input manifest / approved EN and TH strings
Current state / expected rendered outcome / exact routes, themes, sizes and interactions
Reuse named tokens and components. Preserve runes, props, bindings, roles, test IDs,
keyboard behaviour, evidence, units and attribution. No data, dependencies, tests or backend edits.
Allowed tools and commands / Codex verification commands / visual and behaviour gates
Limit 25k aggregate input, 4k output, 12 tools or assigned lower cap. Stop on ambiguity.
Return changed paths, rationale, checks actually run and exits, untested states and blockers.
No self-approval. Report PARTIAL or BLOCKED where evidence is missing.
```

## Owner decisions still open

1. Does D106 cover sanitised unpublished UI code intended for this public repository? Until clarified use verified public blobs only.
2. Is the dedicated USD 10 cap active and can the operator provide settled per-card deltas?
3. If Flash fails, what full-model rate ceiling and fallback policy are authorised? Keep upgrades paused until resolved.
