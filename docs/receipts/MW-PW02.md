# MW-PW02 WF005 print integration

**Status: BLOCKED.** Verified on `product/ui-design-rules` at `212fa6d`. The candidate and test remain in the working tree. The commit gate failed.

D106 batch row: **GLM 5.3 Flash, low, WF005**. Candidate SHA-256 before CRLF conversion: `6a0a55d001b6f147e2a2c984cbccca519fe382fbcbe47e21fe8f229fb8272637`. Spend was not metered in this session. This card made zero paid API calls.

The candidate preserves first-match, one-based citation order and null for missing traces. The evidence cards, audit table and actions all pass the same ready pane. The trace drawer does its own lookup. The candidate matches the supplied bytes after normalizing line endings.

| Command or probe | Status | Exit | Pass | Fail | Skip |
|---|---|---:|---:|---:|---:|
| `npm run check` | FAIL | 1 | 0 | 1 | 0 |
| `npm test`, initial concurrent run | FAIL | 1 | 283 | 1 | 19 |
| `npm test`, serial repeat | PASS | 0 | 284 | 0 | 19 |
| `npm run e2e -- --reporter=list,json`, full Chromium suite | FAIL | 1 | 195 | 1 | 7 |
| Playwright, three WF005 cases after readiness adjustment | FAIL | 1 | 2 | 1 | 0 |
| Playwright, isolated fresh-print case | PASS | 0 | 1 | 0 | 0 |
| MW-PW01 probe, first Tab arrival | PASS | 0 | 18 | 0 | 0 |
| MW-PW01 probe, Scout wraps | PASS | 0 | 24 | 0 | 0 |
| MW-PW01 probe, Studio comparison | PASS | 0 | 6 | 0 | 0 |

The first Vitest run hit the existing 5 s G3 workflow integration timeout. The same test passed in 2.182 s in the serial repeat. Playwright used one Chromium worker and one loopback preview at a time. The WF005 reruns and the copied MW-PW01 probe used the same production build. The probe checked 390 × 844, 1366 × 768 and 1920 × 1080 in English and Thai. Raw results are in [the local evidence directory](../../local-data/ui-audit/mw-pw02/).

| WF005 observation | Full suite | Three-case repeat |
|---|---:|---:|
| Media entry through all print assertions | 5,503 ms | 3,775 ms |
| Synchronous `beforeprint`, cycles 1 and 2 | 1,498 / 1,342 ms | 1,024 / 888 ms |
| `afterprint` through restored limits and notices, cycles 1 and 2 | 1,026 / 937 ms | 723 / 610 ms |

Print assertions verified 1,414 cards and 1,414 audit rows, groups of 95, 107 and 1,048, and the final card and row. Each `beforeprint` dispatch returned with both full counts. Screen media restored the default 224 cards and rows. Both event cycles restored the manually expanded 324 and their notices. Media entry timings include emulation and multiple assertions, each retaining its 5 s count timeout.

Fresh print navigation initially timed out with zero cards while the app verified the data pack. The test now uses the existing dossier readiness helper before the unchanged count assertions. The three-case repeat still timed out at readiness and the snapshot showed “Verifying the data pack”. The isolated case passed all print assertions in 3,777 ms from navigation. An independent diagnostic first observed both full counts at 5,059 ms on the page clock with print media already active. The full suite was run before the test readiness adjustment.

Second GLM attempt: narrow the `Load` union before reading `loaded.pane` at [Research.svelte line 184](../../app/src/components/research/Research.svelte#L184). Put `loaded.status === "ready"` before the pane equality check and retain the existing map lookup and null result. Keep the WF005 assertions and timeouts for the next full run. If cold startup stalls again, trace the existing pack-verification step.
