# MW-G3-UI2 | G3 round 2 UI adoption (shell, Lane B, Lane C)

30 November 2026. Product Owner (Claude Sonnet 5.5), account 2. UI only (D51): no back-end code, no tests, no git. Planner reviews and commits. Base: integrated G3 at `0b3c47e`.

Decision support only. Qualified counsel determines freedom to operate.

| Checkpoint | State |
|---|---|
| 1. ModuleHost, territory, scope props, `#/patent` route | DONE. 9 of 9 `lane-b-integration` production tests pass on the fixture with B enabled |
| 2. Lane B views | DONE |
| 3. Lane C views | DONE (not exercised on a named Track A pack, see Verification) |
| 4. Lane A confirmation | DONE by reading: no A file changed, no A prop changed |

## What changed

**Shell (checkpoint 1).**
- `ModuleHost.svelte`: requests `territory: defaultModuleTerritory(slug)` (ALL for Market, Competitor and Regulatory, TH otherwise). Remembers the resolved query and spreads `moduleViewScope(summary.kind, query, view)` into the view as `territory`, `evidenceCutoff` and `release`. `ViewProps` gains optional `territory`, `evidenceCutoff`, `release` and `onscope({evidenceCutoff?})`. The host holds an optional evidence date, sends it as `ModuleQuery.evidenceCutoff` and clears it when the view or drug changes.
- `state.svelte.ts`: `#/patent` parses to `{name: "place", place: "patent"}`. `App.svelte` already routes `place` to `ModuleHost`, so it needed no edit. With no `drugId` the host reads the cross-case Patent projection.
- Entry point: one quiet text link "Patent replay across cases" at the foot of the Start tools panel (`Start.svelte`, key `startToolsPatent` in `i18n.ts`). Rail is unchanged because the route has no drug.

**Lane B (checkpoint 2).**
- `Competitor.svelte`: uses `view.counts` for all six role counts. The row-count wording appears only when a reader sends no counts. The alias section now says "Alias confirmation is deferred in this build. The proposal stays unapplied and both names stay separate." (Thai too). No action button.
- New `CoverageChips.svelte` (private helper, not a route): groups sources by reader `coverageState` (CAPTURED-SCOPED, PENDING-EVENING, NOT_RUN, SOURCE-UNAVAILABLE, with `source-unavailable` and `unavailable` accepted) with plain-language TH and EN labels. Used by Market, Competitor and Regulatory, and each Edition and sources table gains a "Coverage state" column. Not-captured states are amber.
- `SourceDrawer.svelte` (B): already showed licence, terms link, issuer and capturedAt. Added the source-unavailable labels.
- `Regulatory.svelte`: "Preview referral export" button. It sends `exportReferral` with `{drugId, territory, cutoff: evidenceCutoff, release}` from the host props, renders the returned scope, evidence date, edition, rows, open tasks and sources, has Copy as text and Close, moves focus to the section heading on open and back to the button on close. When the host reports no date or edition it says so instead of showing a dead button. The no-legal-conclusion line sits above the preview.
- Every scroll wrapper in Market, Competitor and Regulatory is now `tabindex="0"`, `role="region"` with an accessible name and a focus ring.

**Lane C (checkpoint 3).**
- `SourceDrawer.svelte` (C): the ID-prefix derivation of rights and coverage is removed. It shows reader `license` (with a "not verified" sentence when null or absent), `termsUrl`, `issuer`, dates and `coverageState`, and says "no coverage state reported" when there is none.
- `Scientific.svelte`: ClinicalTrials.gov chip comes from `view.memberCoverage["trials.json"]` (state, issuer, as-of date and terms link also appear in the basis panel). The ChEMBL notice appears when a source carries a CC BY-SA licence. The basis table gains a Licence column and uses reader coverage.
- `Fto.svelte`: task labels use `labelKey` (`fto.<status>`) with TH and EN strings, falling back to the old English label lookup only when no key is sent. New "Evidence date" panel (shown when the host provides `onscope`) lets a reviewer show an earlier snapshot by typing a date and return to the current evidence. Assign, verify and lock are disabled while an earlier date is shown. The reopened strip comes from the reader rows. The duplicated "Locked to this revision" line on locked rows is gone (the Verify reason shows once and Lock points at it).
- `Patent.svelte`: no change needed. It already works without a drug.

**Lane A (checkpoint 4).** Portfolio, Scout and Studio were not edited. They destructure `model`, `lang`, `drugId`, `target` and `onaction` and ignore the new optional props. Their territory stays TH.

## Verification (30 Nov 2026)

From `app/`:

| Command | Result |
|---|---|
| `npm run check` | 0 errors, 0 warnings (377 files) |
| `npm run build` | passes |
| `node scripts/stage-pack.mjs fixture web`, then `lane-b-integration.spec.ts` (B on, C off, full off) | 9 passed, 0 failed, 0 skipped |
| Full production suite on the fixture (B on) | 77 passed, 0 failed, 3 skipped (fixture holds no Track A or C development cases), 1.8 min, `MW_E2E_FULL=0 MW_E2E_G3B=1 MW_E2E_G3C=0`; log in `_scratch/g3-ui2/fixture-full.log` |

Not run: the named Track A pack (no path given), `MW_E2E_G3C=1` runs, a real earlier-snapshot FTO read, the Regulatory referral click in a browser, and a screenshot harness. The Lane B and C visual changes (coverage groups, new columns, evidence date panel, referral section) were not screenshotted at 390, 1280 and 1440 in Thai, so overflow is covered only by the existing production overflow tests.

## Interface requests (remaining)

1. Evidence dates: the FTO date control takes a typed date because the view carries no list of dates. If the reader projected the editions with `availableFrom`, the control could offer a choice.
2. Alias confirmation remains deferred (A-BE record). The UI shows the state and has no action.
3. A named Track A run with C on should confirm the reopened strip after returning from an earlier date.
4. `Topbar.svelte` is not mine, so `#/patent` has no top bar entry. The Start link is the only entry.
