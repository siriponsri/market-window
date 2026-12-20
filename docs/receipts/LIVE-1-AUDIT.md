# LIVE-1 audit receipt

- Task: LIVE-1 browser data layer (RxNav, openFDA incl. Orange Book, ClinicalTrials.gov v2, NHS SCMD CKAN, damped ETS forecast, fetcher).
- Worktree: `C:/Users/User/Desktop/myProject/market-window-live`, branch `product/live-1`, uncommitted `app/src/lib/live/*.ts` and `app/tests/live/**`.
- Author model: DeepSeek (different from reviewer).
- Reviewer: sub-agent, read-only except this file. Date: 2026-12-20.
- Design reference: `docs/design/LIVE-DEMO-D121.md` sections 1 to 3.
- Verdict: **PASS** (no high findings).

## Checks run

- `npm run check` (svelte-check): **0 errors, 0 warnings**.
- `npm test` (vitest): **28 test files passed, 2 skipped; 369 tests passed, 27 skipped** (396 total). The skipped suite is the opt-in live smoke test (`smoke.test.ts`, `MW_LIVE_SMOKE=1`).
- Fixtures: 20 JSON files, all well under 50 KB; largest `openfda-drugsfda-metformin.json` at 9,598 bytes.

## Findings

### High

None.

### Medium

1. **M1 - any HTTP 404 is treated as an empty result** - `app/src/lib/live/openfda.ts:84-96` (`emptyOnNotFound`). Evidence: the helper only checks `envelope.status === 404`; it does not verify the openFDA `error.code === "NOT_FOUND"` body. A 404 from a wrong base path, a proxy or a blocked CDN is shown as "no matches" with no error, so a broken endpoint looks like an empty drug. Suggested fix: parse the error body and treat 404 as empty only when the code is `NOT_FOUND` (or pass the parsed code through the fetcher), otherwise keep it an error envelope.
2. **M2 - one SCMD package metadata failure aborts the whole panel** - `app/src/lib/live/nhs.ts:247-258`. Evidence: `if (metadataErrors.length > 0)` returns a null-data error envelope even when the other edition's `package_show` succeeded. A finalised-edition outage therefore hides all provisional months, unlike the month-query path, which returns partial data plus an error (lines 387-391). Suggested fix: continue with the edition(s) that resolved, then attach the metadata error to the partial envelope.

### Low

3. **L1 - Retry-After is clamped to 5 s** - `app/src/lib/live/fetcher.ts:23,71-82,197-200`. A 429 asking for 60 s is retried after `MAX_RETRY_DELAY_MS` (5 s), which can deepen rate limiting or an IP block. Suggested fix: honour the server value for 429 (with a larger cap) or surface the wait to the UI.
4. **L2 - cache key is the URL only** - `app/src/lib/live/fetcher.ts:34,184-186`. A second caller with a different `source` label or different `timeoutMs`/`retries` gets the first caller's envelope. Suggested fix: key on URL plus the options that change the result, or document that only the URL is cached.
5. **L3 - silent result truncation** - `app/src/lib/live/openfda.ts:172-180` (Drugs@FDA `limit=1000`) and `:243-251` (NDC `limit=100`). `metaTotal` reports the full total while `results` holds only the page; the NDC fixture shows 768 total vs 100 returned. Suggested fix: expose a truncated flag or page through.
6. **L4 - latest period can be reported without data** - `app/src/lib/live/nhs.ts:272-274,371-376`. `latestPeriod`/`isProvisional` come from discovered metadata even if that month's SQL query failed; the series then lacks the advertised month. Suggested fix: derive from `successfulMonths` or add an explicit flag.
7. **L5 - 80% lower bound clamped at zero** - `app/src/lib/live/forecast.ts:246`. `Math.max(0, mean - halfWidth)` makes the interval asymmetric near zero and hides uncertainty. Suggested fix: document the clamp or return the unclamped bound with a flag.
8. **L5b - sub-request failure replaces the query URL** - `app/src/lib/live/rxnav.ts:117-118,132-133`. On a properties/allrelated failure, `envelope.url` is the failing sub-request rather than the typed-name query used for the source link. Suggested fix: keep the primary URL and list the failing one in `urls`.
9. **L6 - negative reporting lag accepted** - `app/src/lib/live/forecast.ts:72-78`. A `lastPeriod` after `asOf` yields a negative lag with no warning. Suggested fix: clamp at 0 or document.
10. **L7 - rows bucketed by resource period, not row YEAR_MONTH** - `app/src/lib/live/nhs.ts:342`. Each row is stored under `month.period`; if a resource ever holds more than one `YEAR_MONTH`, values are merged into one month. Suggested fix: key by the row's `YEAR_MONTH` when present.

## Areas checked with no finding

- Query construction: RxNav `encodeURIComponent`; openFDA search phrases with quotes/backslashes/control characters stripped and length-capped (`cleanQuery`); ClinicalTrials.gov v2 `query.intr` encoded, `pageSize` clamped 1..1000, no pagination loop; NHS resource ids validated as UUIDs from runtime metadata and used inside backticks, and the LIKE term has `'` doubled and `%_\``; stripped, so the typed name cannot inject SQL.
- Robustness: 15 s timeout with abort, single retry on 5xx/429/network, 404 as empty for openFDA, errors as values, failed cache entries evicted, bounded concurrency and `monthsBack` clamp (1..120); no unbounded loop.
- Forecast: damped Holt recursions, ETS(A,Ad,N) variance coefficients, interval width growing with horizon, deterministic grid search, and meaningful known-answer tests (constant series, hand-computed Holt, seasonal recovery).
- Security/privacy: no secrets or keys, no private paths, no personal data in fixtures (public FDA/RxNav/CT.gov/NHS records only), no logging of user input to third parties beyond the API query itself.
