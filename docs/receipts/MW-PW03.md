# MW-PW03 Research print retry verification

**PASS.** Verified on `product/ui-design-rules` at base `212fa6d`. The GLM retry reorders the two checks at Research.svelte line 184 so TypeScript narrows the load state before reading the pane. Comparison against the working file confirmed one changed line and all 343 CRLF endings preserved. No paid API calls.

| Gate | Raw exit | Pass | Fail | Skip |
|---|---:|---:|---:|---:|
| `npm run check` | 0 | 1 | 0 | 0 |
| `npm test` | 0 | 284 | 0 | 19 |
| `npm run e2e -- --config ../local-data/ui-audit/mw-pw03/playwright.config.ts` | 0 | 196 | 0 | 7 |
| MW-PW01 probe, first Tab arrival | 0 | 18 | 0 | 0 |
| MW-PW01 probe, Scout wrapping | 0 | 24 | 0 | 0 |
| MW-PW01 probe, Studio comparison | 0 | 6 | 0 | 0 |

Svelte reported zero errors and warnings. Vitest passed with its default workers. The full suite used one Chromium worker. Its only config overrides selected the existing loopback preview and local report paths. The three probes shared one invocation of `node local-data/ui-audit/mw-pw03/probe.cjs http://127.0.0.1:4183 all` and its exit code. All browser checks used the same fresh production preview. The [local evidence directory](../../local-data/ui-audit/mw-pw03/) has the command logs, Playwright JSON and probe report.

All three WF005 print cases passed on the first full run with the existing readiness wait and assertion timeouts. Print media entry took **2,796 ms** through the assertions for 1,414 cards and 1,414 audit rows. The two synchronous beforeprint dispatches took **279 and 272 ms**. Restoring 324 cards and rows with afterprint took **333 and 336 ms**. Fresh print navigation through the full assertions took **3,888 ms**.

The probes used 390 × 844, 1366 × 768 and 1920 × 1080 in English and Thai. Visual spot checks covered the Thai dark dossier Scout at all three sizes. Other browser engines, physical touch and Tauri WebView were outside this run.
