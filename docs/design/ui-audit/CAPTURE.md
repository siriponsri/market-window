# D106 UI baseline capture

## Run the baseline and repeat

Use the staged fictional replay pack with its G3 and sealed research sidecars. The harness uses the production Playwright config and its Chromium headless shell on port 4179. Close anything already listening on that port before running. Run both commands serially from `app/` with the same staged assets.

```powershell
Remove-Item Env:MW_E2E_BASE_ONLY, Env:MW_E2E_FULL -ErrorAction SilentlyContinue
npm run e2e -- --list
$sha = (git rev-parse HEAD).Substring(0, 7)
$audit = '../local-data/ui-audit'
$env:MW_UI_BASELINE = '1'
$env:MW_UI_BASELINE_REPEAT = '1'
$env:MW_E2E_OUTPUT_DIR = "$audit/pw-baseline-$sha"
$env:MW_WEB_OUT_DIR = "$audit/web-baseline-$sha"
npm run e2e -- e2e/ui-baseline/capture.spec.ts
$env:MW_UI_BASELINE_REPEAT = '2'
$env:MW_E2E_OUTPUT_DIR = "$audit/pw-baseline-$sha-rep2"
$env:MW_WEB_OUT_DIR = "$audit/web-baseline-$sha-rep2"
npm run e2e -- e2e/ui-baseline/capture.spec.ts
node e2e/ui-baseline/compare.mjs "$audit/baseline-$sha" "$audit/baseline-$sha-rep2"
Remove-Item Env:MW_UI_BASELINE, Env:MW_UI_BASELINE_REPEAT, Env:MW_E2E_OUTPUT_DIR, Env:MW_WEB_OUT_DIR
```

Leave `MW_UI_BASELINE` unset for ordinary test runs. The browser context starts clean for each image and uses the app's language and theme buttons. The browser clock is fixed to 13 December 2026 at 00:00 UTC, DPR is 1, and reduced motion is enabled. The harness resets page scroll to the top and waits for bundled English and Thai fonts, the expected state content, and the absence of visible loading indicators in loaded and error captures.

## States

| Group | State names |
| --- | --- |
| Top-level defaults | `start`, `replay`, `portfolio`, `global-scout`, `global-fto`, `global-patent` |
| Dossier defaults | `drug-overview`, `drug-market`, `drug-scout`, `drug-competitor`, `drug-scientific`, `drug-regulatory`, `drug-patent`, `drug-fto`, `drug-studio`, `drug-research`, `locator-real` |
| Replay | `replay-solifenacin`, `replay-gadolinium`, `replay-moxifloxacin`, and each with `-reveal` appended |
| Drawers | `overview-source-drawer`, `replay-source-drawer`, `market-source-drawer`, `regulatory-source-drawer`, `competitor-source-drawer`, `research-trace-drawer` |
| Expanded content | `overview-model-details`, `market-observations-expanded`, `forecast-real-table`, `research-wf005-identity` |
| Forecast | `forecast-target-changed`, `forecast-real-alternate`, `forecast-synthetic`, `forecast-stale-withheld` |
| Locator | `locator-real-alternate`, `locator-synthetic`, `locator-synthetic-unresolved` |
| Research fixture | `research-fixture-stale` |
| Router fallbacks | `fallback-unknown-path`, `fallback-unknown-module`, `fallback-unknown-drug`, `fallback-unknown-replay` |
| Controlled errors | `error-pack`, `error-research` |
| Controlled loading | `loading-pack`, `loading-research` |

The staged fixture renders the compatibility notice on global Patent and FTO and dossier Scientific, Patent and FTO. Loaded Lane C content, its drawers and its tables require a compatible Track A staging run and are outside this fixture matrix. The controlled error cases return HTTP 503 for the base manifest or the explicitly requested research fixture module. The controlled loading cases hold the base manifest or sealed-research sources request until after capture.

## Outputs

Each run writes full-page `<state>/<lang>-<theme>-<width>.png` files beneath its Git-ignored directory. The 12 combinations per state cover EN and TH, light and dark, and 1920×1080, 1366×768 and 390×844. Read `manifest.json` for capture status and provenance. Archive earlier run directories before reusing the same names so failed captures cannot be confused with older PNGs.

`checks.json` records rendered DOM text containing the target separators after excluding numeric ranges, plus computed single-side borders, box-shadows and pill-like radii. These are review candidates. Neutral dividers, source quotes, and drawer elevation can appear in the results. Generated content and accessible names are outside this check.

The comparison writes `noise.json` in the repeat directory. Ratios count pixels with any changed RGBA channel, divided by the number of pixels in the image. Different dimensions, missing captures and different loaded fonts are reported as incomparable. Both loading states have their own pairs.

## Run receipt

At base `12c42c9`, both runs exited 0 with Chromium 159.0.8154.6. Each produced 588 PNGs and 588 machine-check records across 49 states. The two named loading fixtures accounted for 24 captures per run. No other image had a visible loading indicator. The default Playwright listing marked the capture test skipped, and `npm run check` reported zero errors and warnings.

All 588 pairs were comparable. Of those, 568 were pixel-identical. Mean changed pixels per pair was 0.000753%, and the largest difference was 0.418% for `loading-pack/en-dark-390.png`. The comparator also passed a one-changed-pixel fixture.

The baseline DOM scan recorded 148 pill occurrences and the synthetic formula's left border in all 12 combinations. It recorded zero target separator occurrences after the numeric-range exclusion. The mobile probe exposed selector and timeout gaps before the two complete runs. Page-by-page visual review, Thai line breaking, and table alignment were outside this capture run.
