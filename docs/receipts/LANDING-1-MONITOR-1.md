# Landing and monitor integration, 21 December 2026

Status: local integration passed. Production storage, paid inference and the public deployment remain unverified.

## Run the check

From the repository root with the locked app, landing and worker dependencies available and the existing app public data staged, run `node tools/public-site/build.mjs`. Pass the printed folder to `node tools/public-site/smoke.mjs <folder>`. The script uses the landing project's Playwright installation. Set `MW_CHROMIUM_EXECUTABLE` to an installed Chromium executable when the pinned browser is missing.

The combined folder contains the public entrance at / and the program at /app/. Publishing either project's individual dist directory alone would omit the other page. The combined headers give the entrance and program separate connection policies. The landing stores the language in the app's mw-lang preference when storage is available. With storage disabled, the app can fall back to the browser language. Login remains outside the build.

## Evidence

- The original executor stopped before handoff. The first browser run lacked the expected Chromium shell. The recovery used the installed 1255 headless shell. Landing diagnostics were clean. A metadata assertion for the old forecast wording failed during integration and was corrected to check the new description. All 28 unit checks and 7 browser checks then passed. A final Thai line balancing change was checked in the combined build.
- The combined browser test followed each of the three entry links, one per width, in both languages. It waited for the live search and prepared data sections before opening Monitor. All six combinations passed at 390 by 844, 1366 by 900 and 1920 by 900. Thai used light mode and English used dark mode. The API response was simulated. The test intercepted all requests in Chromium and did not contact the hosted website. Safari and the deployed header configuration remain untested.
- App integration reported 558 passes, 27 conditional skips and five mocked Monitor browser passes. Vite warned about large chunks.
- Worker type checking and 104 tests passed after repairing trial status changes, Bangkok dates and watch expiry. The app fallback and the Worker agreed for 3,072 schedule combinations across 16 days. A separate in-memory check connected the client to the Worker with a simulated ingredient service and storage. It covered preflight, addition, listing, the weekly trigger, history and a skipped report with zero provider calls.
- A scheduled report must never extend the active watch beyond 30 days. Only adding the drug again renews expiry. Weekdays refer to 06:00 in Bangkok. The corresponding UTC trigger runs at 23:00 on the preceding date.

## Release boundary

The namespace example is commented out so an invalid ID cannot be sent to Cloudflare. Configure the real binding before enabling monitoring. Keep paid runs disabled until the owner chooses providers, authorizes usage and sets a hard spending limit. KV cannot guarantee an atomic quota reservation across concurrent invocations. Verify the binding, concurrency controls, actual citations and provider behavior before claiming live reporting. See the [Worker guide](../../worker/README.md).
