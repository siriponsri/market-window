# MW-RP-TEST research pane acceptance

**3 December 2026 | D51/D75 | FAIL | Ready for planner review**

## Candidate and method

The app was built in place against the sealed `research-v1` edition as of 2026-12-03, with the five-drug fictional G2 base, historical replay and registered G3 sidecars. The browser read the research edition over localhost. The `?fixture=current` and `?fixture=stale` cases used the frozen fictional UI examples. In adverse tests, Playwright independently intercepted the sealed HTTP members, or substituted a test fixture module carrying the verified TypeScript reader's projection. The stale WF005 control changed only the requested packet hash. It exercised the real reader followed by browser rendering through that fixture module. The normal WF005 and general journeys used the unchanged production web route.

Candidate identity: research manifest SHA-256 `09869095379dd6b661c9f41d997fc09875d9a9af616b5f3d20635e8a273eb7ee`, base manifest SHA-256 `5fc86cbb59b3ad3c310ab31bba8d0979ef6bfdb9a6b8e516ddffbba7f1756ef7`, production JS SHA-256 `5821b941b4cd3f870f4c3eeadfc57ef0f34b60ba296fc5d1e8d4163e0e32b774` and CSS SHA-256 `59bc7f530864b1faa1c0d7526981f6023d4f5d7e02ad97cf81882b15108bfcb3`. The native parity script used the existing BE2 JSON dispatcher binary, SHA-256 `e1ec9dd857717567aede63bd4a408eefccfd8c6ac1c2d5e17e0aa8503192583`. No Git command or external service was used. Application source and sealed fixtures were untouched.

The tests, geometry helpers and local runner live in [app/e2e/research](../../app/e2e/research). The runner inherits the full Playwright project and stages the packs into an isolated directory. The fixture module substitution is confined to tests that need to inject a reader response or a single-phrase scope control.

## Acceptance evidence

| Check | Result | Observation |
|---|---|---|
| S3, W14, S5, S6, S7/S7b | **PASS** | S3 returned 304 pairs, 8 origins, 38 ingredient clusters and −1,252,967 tablets, with interval −2,113,051 to −660,704, the diagnostic original state and current-release England community dispensing qualifier. W14 showed 0 admitted pairs and a withheld null estimate. S5 showed 83, 70 and 172 grants through 2025-12-30, with all nine claim, term and status checks displayed as Not run. S6 human validation retained NOT_RUN. Both S7 verdicts were NO_LOCKABLE_CASES. |
| WF005 and stale binding | **PASS** | Real WF005 showed its case ID, spec/version and both pinned SHA-256 values. Case and general groups remained distinct. Changing the requested packet hash produced STALE, no header and a withheld case forecast while keeping the general S3 value. The frozen fixture buttons also exercised current-to-stale header removal. |
| Evidence withholding and enums | **PASS** | Missing optional manifest yielded unavailable; missing source/receipt members and same-length changes to either yielded incompatible. The independently projected adverse leaves withheld missing locators, missing receipt, altered source and receipt references, unknown enum and unknown status with reasons in the card and audit row. The denied synthetic sentinel was absent. Defensive display used the closed Thai and English labels. |
| England scope guard | **FAIL** | Both phrases together admit the scoped forecast. With either phrase alone, the number is withheld and the qualifying reason appears in both surfaces. The withheld card and audit row still say Forecast, which fails the UI lead's label rule. A scenario control retained its value without the forecast qualifier. |
| Red-line copy | **PASS** | The real general and WF005 panes, stale projection, fixture matrix, missing and altered edition pages and fixture print emulations contained none of the four prohibited phrases. |
| Accessibility | **FAIL** | The citation button visible label is `[1]` or another bracketed index. Its aria-label replaces the visible text with “Source and receipt for …” or the Thai equivalent. Axe reports WCAG label-in-name violations. All 16 frozen fixture scans found 15 label-in-name nodes per scan. All eight real WF005 combinations found 2,842 such nodes per scan and one axe best-practice finding for duplicate landmark names. The Thai dark 390 px scan completed on a targeted retry. |
| Keyboard and drawer | **FAIL** | In TH and EN, actual Tab order was summary → cards → next actions → audit table. The card requires summary → cards → audit table → next actions. Enter opened the trace, focus moved to Close, both full locators and SHA-256 values appeared, and Escape returned focus to the citation opener. |
| Overflow and audit rows | **FAIL** | The shared page-overflow helper returned no findings across the research matrix. The audit-specific check found W14's `NO_ADMITTED_MATURE_ARM_PAIRS` crossing the Value cell boundary in TH and EN at 1280/1440 px. In the 1440 px EN capture the cell ended at x=824.88 px and the text at x=855.28 px, an overrun of 30.41 px. |
| Rendered heading lines | **FAIL** | At 390 px, the English heading broke as “Research evidence” / “for this dossier” on both fixtures and WF005. WF005 in Thai showed “technical rehearsal” alone on a line in the scope heading and the duplicate summary heading. Lines were measured with DOM text ranges and counted with locale-aware segmentation. |
| A4 printed contents | **PASS** | The fixture PDFs carry limitations, withheld reasons, original state codes, full source and receipt locators and hashes and the counsel footer. The rasterized Thai footer and glyphs were checked visually. The PDFium Thai text extraction duplicates some combining clusters, so the Thai counsel line was verified from the raster and rendered DOM. |
| A4 pagination | **FAIL** | The English audit section heading and a header-only table fragment appear at the bottom of page 3, while the first evidence row starts on page 4. Row contents remained visible in the inspected fixture PDFs. |

## Runs

| Command or scope | Pass | Fail | Skip | Result |
|---|---:|---:|---:|---|
| Full Chromium project, fixture base | 97 | 35 | 6 | **FAIL** |
| Research tests within full Chromium project | 23 | 35 | 0 | **FAIL** |
| Existing browser suites within full Chromium project | 74 | 0 | 6 | **PASS**, with configured skips |
| Targeted WF005 Thai dark 390 px axe retry | 0 | 1 | 0 | **FAIL**, same label-in-name and landmark findings |
| `npm test -- --reporter=json --outputFile=test-results/MW-RP-TEST/vitest.json` | 200 | 0 | 19 | **PASS** |
| `npm run check` | 1 | 0 | 0 | **PASS**, 0 errors and 0 warnings |
| `py -3 tests/research/test_export.py` | 6 | 0 | 0 | **PASS**, includes two deterministic synthetic projections and independent hash checks |
| `node scripts/research-parity.mjs target-rp-be2/debug/mw-app-json.exe test-results/mw-rp-stage` | 26 | 0 | 0 | **PASS**, 17 research and 9 workflow comparisons |

The full runner was `npm run e2e -- --config e2e/research/playwright.config.ts --workers 3 --reporter=list,json` from `app`, port 4298, with npm offline. Six legacy browser skips are gated by the named Track A roster or opt-in G3B/G3C flags. The standard stage has the fictional base. A twice-run source-backed exporter was **NOT_RUN** because its CLI invokes Git. Both staged trees passed full sealed-member byte comparison. Tauri WebView execution and G6 PDF conformance were **NOT_RUN**.

The first full attempt on port 4297 reported 95 passed, 27 failed and 6 skipped. Sixteen cases stopped before axe because the test required a literal English uppercase fixture notice in both languages. One EN print case also checked the Thai font after PDF generation. The test now checks the localized notice and loads the language-appropriate print font. A second preview launch on the separate port collided with Vite's workspace command lock while the first server was running and executed zero tests. The full matrix began after that preview shut down. In the full run, WF005 at Thai dark 390 px exceeded the initial five-second ready check before axe could scan. The readiness budget was raised to 12 seconds. The standalone retry on port 4299 completed the axe scan and found the same violations as the other seven real combinations. The 35 full-run failures comprise 24 accessibility-matrix cases, eight geometry cases, two keyboard cases and one England guard case.

## Local evidence

Under gitignored `app/test-results/MW-RP-TEST/`:

- `playwright-final.json`, `playwright-final.log` and `acceptance.json` contain the full run and its summary, including axe targets and geometry findings. `playwright-axe-retry.json` and `playwright-axe-retry.log` record the Thai dark 390 px retry. Early per-test evidence was consolidated under the ignored directory after correcting how the runner resolves relative output paths.
- `vitest.json`, `vitest.log`, `svelte-check.log`, `parity.log`, `staged-members.json` and `export.log` contain the runner outputs.
- `final-artifacts/` contains `s3-paired-difference.png`, `wf005-binding.png`, `wf005-stale.png`, the missing and altered edition screenshots, the fixture and axe screenshots, both trace drawer screenshots and both A4 PDFs in their per-test directories.
- `w14-audit-row-en-1440.png` and `w14-audit-measurement.json` isolate the W14 overrun.
- `final-artifacts-print/` contains PDFium page rasters and text from the full run. `en-page-3.png` and `en-page-4.png` show the audit heading/page break. `th-page-5.png` shows the Thai counsel footer. That PDFium diagnostic records the extraction limitation separately.

## Handoff

The UI owner can reproduce the failures with the research test runner and attached evidence. The planner owns integration and publication.
