# Market Window live API Worker (LIVE-3a, LIVE-3d, LIVE-3e)

Cloudflare Worker that proxies patent full text for the Market Window public
demo. It uses the Lens.org Patent API when `LENS_API_TOKEN` is set, otherwise
EPO Open Patent Services (OPS v3.2) when the EPO secrets are set, and keeps the
e-GP procurement route. Provider keys and tokens stay as Worker secrets,
responses are cached for 24 hours, and the Worker enforces a CORS allowlist and
a light per-IP rate limit. Every response uses the shared Market Window
envelope shape (`{data, source, url, fetchedAt, error?, status?, errorCode?,
retryAfterSeconds?, truncated?, total?, urls?}`).

The Worker does not deploy itself and no real Lens or OPS credentials are
stored in this repository. All tests use mocked `fetch`, synthetic Lens JSON
and synthetic OPS-shaped XML.

## Lens.org Patent API documentation (read 21 December 2026)

- Getting started, auth and rate limiting:
  <https://docs.api.lens.org/getting-started.html>
- Patent request schema, searchable fields, projection (`include`) and
  examples: <https://docs.api.lens.org/request-patent.html>
- Patent response fields: <https://docs.api.lens.org/response-patent.html>
- Patent examples (document number and identifier queries):
  <https://docs.api.lens.org/examples-patent.html>
- Postman collection:
  <https://docs.api.lens.org/patent-postman-collection.json>

### Lens endpoint, auth and request body

- Endpoint: `POST https://api.lens.org/patent/search`
- Headers: `Authorization: Bearer <LENS_API_TOKEN>`,
  `Content-Type: application/json`, `Accept: application/json`.
- Request body fields used:
  - `query.bool.must`: `{ "term": { "jurisdiction": "<CC>" } }` and
    `{ "term": { "doc_number": "<number>" } }` (documented "US Patents by
    document number" pattern). This returns every available kind for the
    number so the Worker can prefer a granted `B` publication over an `A`
    application.
  - `include`: limited to `lens_id`, `jurisdiction`, `doc_number`, `kind`,
    `date_published`, `doc_key`, `biblio.invention_title`,
    `claims.claims.claim_text`, `description.text`,
    `families.simple_family.members`.
  - `size`: `25` (enough to receive the available kinds for one number).
- Response paths relied on:
  - `data[].jurisdiction`, `data[].doc_number`, `data[].kind`,
    `data[].doc_key`, `data[].lens_id` for record selection and the `used`
    publication.
  - `data[].claims.claims[].claim_text` (list of strings, documented under
    Patent Response -> Claims -> Claims Text). The parser also accepts the
    older `claims.claim[].claim_text` shape and bare string claim entries.
  - `data[].description.text` (string) for description paragraphs, split on
    blank lines or single newlines.
  - `data[].biblio.invention_title` and `data[].families.simple_family` are
    requested in `include` but not needed for the text envelope.
- Errors: Lens documents `401` for bad credentials, `404` for an empty result,
  `429` for rate limits and `50x` for server errors. Rate-limit hints appear in
  `Retry-After` and `X-Rate-Limit-Retry-After-Seconds` /
  `X-Rate-Limit-Retry-After-Millis` / `X-Rate-Limit-Reset-Date`. The Worker
  never forwards upstream response bodies. `401`/`403` map to a `502`
  `LENS_AUTH_FAILED` envelope, `429` to a `429` `LENS_RATE_LIMITED` envelope
  with `retryAfterSeconds`, and other non-OK statuses (including `5xx`) to a
  `502` `LENS_UPSTREAM_ERROR` envelope. `LENS_API_TOKEN` is never placed in an
  envelope, cache key, log line or error message.
- Public document link in the envelope `url`:
  `https://www.lens.org/lens/search/patent/list?q=<publication>`.
- Assumption: the docs do not include a full raw claims JSON sample, so the
  claims parser accepts both per-claim `claim_text` arrays and a single group
  containing several numbered strings. Unnumbered claims are numbered
  sequentially; existing numbers are preserved. Text is treated as plain
  Unicode text (HTML/XML entities are not expected in Lens JSON).

## Documentation consulted (EPO OPS)

- EPO OPS landing page and downloads:
  <https://www.epo.org/en/searching-for-patents/data/web-services/ops>
- OPS version 3.2 documentation, version 1.3.21 (PDF):
  <https://link.epo.org/web/web-services/ops/en-ops-v3.2-documentation-version-1.3.21.pdf>
- OPS OpenAPI specification (v3.2):
  <https://ops.epo.org/wsdl/ops.yaml>
- EPO OPS terms and conditions:
  <https://www.epo.org/en/service-support/ordering/terms-and-conditions/ops-terms-and-conditions>
- EPO fair use charter:
  <https://www.epo.org/en/service-support/ordering/fair-use>
- Developer portal: <https://developers.epo.org/> (returned HTTP 403 to an
  automated fetch from this environment; the paths below were verified against
  the OPS OpenAPI specification and the v3.2 reference guide's documented
  operations.)

## OPS endpoint paths used

Base: `https://ops.epo.org/3.2`

| Purpose | Method and path |
| --- | --- |
| Access token | `POST /auth/accesstoken` with HTTP Basic `base64(key:secret)`, `Content-Type: application/x-www-form-urlencoded`, body `grant_type=client_credentials`; JSON response `access_token` + `expires_in` (about 20 minutes) |
| Simple family | `GET /rest-services/family/publication/docdb/{CC}.{number}.{kind}` |
| Full-text availability inquiry | `GET /rest-services/published-data/publication/docdb/{CC}.{number}.{kind}/fulltext` |
| Claims | `GET /rest-services/published-data/publication/docdb/{CC}.{number}.{kind}/claims` |
| Description | `GET /rest-services/published-data/publication/docdb/{CC}.{number}.{kind}/description` |

The Worker uses the `docdb` format with an explicit kind (for example
`EP.2821418.B1`) so every call identifies one publication. OPS also accepts
`epodoc` (for example `EP2821418`) for these routes; the Worker resolves a
missing kind first (US: `B2` then `B1`; EP: `A1` then `B1`; WO: `A1` then `A2`).

`Accept` headers: `application/xml` for family lookups and
`application/fulltext+xml` for full-text inquiry, claims and description.

### Notes where real OPS behaviour differs from a simplified view

- Requests need `Authorization: Bearer <access_token>`; the token is obtained
  separately and expires after roughly 20 minutes.
- Throttling and quota exhaustion are commonly returned as **HTTP 403** with
  `X-Throttling-Control`, `X-IndividualQuotaPerHour-Used` and an XML error
  message (not only HTTP 429). The Worker maps any throttling/quota response to
  an HTTP **429** envelope with `errorCode: "EPO_RATE_LIMITED"` and
  `retryAfterSeconds` when `Retry-After` (or a retry hint in
  `X-Throttling-Control`) is present. `epoThrottling` and `epoQuotaUsed` echo
  the OPS headers.
- Full text is available mainly for EP and WO publications; US documents
  usually only resolve bibliographically. The Worker therefore calls the
  `/fulltext` inquiry first, and if the requested publication has no claims or
  description it looks up its simple family and tries members in this order:
  EP B (granted), EP A (application), WO. The response includes
  `{requested, used, usedReason}` so the UI can state which document was used.
- `expires_in` in the token response may be a string (for example `"1200"`);
  the Worker parses it as a number and falls back to 20 minutes.
- A `/fulltext` inquiry with an empty `inquiry-result` (or lacking the wanted
  constituent) means that text is unavailable; a 400/404 on claims or
  description is treated as unavailable for fallback, while throttling,
  network and auth failures are surfaced as errors.

## Routes

All routes are `GET` (plus `OPTIONS` preflight) and return JSON envelopes.

| Route | Result |
| --- | --- |
| `/api/health` | `{ "ok": true }` with HTTP 200. Never calls an upstream service and needs no credentials. |
| `/api/patent/claims/:pub` | Provider-neutral claims route. Uses Lens.org Patent API when `LENS_API_TOKEN` is set, else EPO OPS when `EPO_OPS_KEY` and `EPO_OPS_SECRET` are set, else returns HTTP 503 `errorCode: "PATENT_TEXT_NOT_CONFIGURED"` with error `"patent text service not configured"`. Same `data` shape as the EPO claims route; `source` names the provider actually used and `url` is its public document page. |
| `/api/patent/description/:pub` | Provider-neutral description route with the same provider order and `data` shape as `/api/patent/claims/:pub`. |
| `/api/epo/family/:pub` | `data: { requested, members: [{ country, number, kind, publicationDate, title }] }` from the OPS simple family. Titles are included when present in the response. |
| `/api/epo/claims/:pub` | `data: { requested, used, usedReason, kind: "claims", paragraphs, text, claimCount }` with claim numbers preserved. |
| `/api/epo/description/:pub` | `data: { requested, used, usedReason, kind: "description", paragraphs, text }`. |
| `/api/egp/contracts?q=<ingredient>&years=<BE years>` | Thai e-GP procurement projects from the DGA Open Government Data API (`opend.data.go.th/govspending/service/egp-contract`): `data: { projects, byYear: [{ year, total, returned, truncated }] }`. `years` defaults to the current and previous Thai fiscal years (1 October start); up to 100 projects per year; winner tax ids and geometry are dropped. Needs the `OPEND_API_KEY` secret (1,000 upstream calls per day). |

`/api/patent/*` keeps the existing EPO routes working, so the browser client
can use the provider-neutral paths without changing the envelope shape. Cache
keys are separate per provider (`/epo/response/...` and `/lens/response/...`)
and contain only the route and normalised publication number, never a secret.

`:pub` is normalised by removing spaces, dots and commas and upper-casing, then
validated against `^[A-Z]{2}\d{4,12}[A-Z]\d?$` (kind optional). Invalid values
return HTTP 400 with `errorCode: "INVALID_PUBLICATION"` before any upstream
call. Examples: `EP2821418B1`, `EP%202821418%20B1`, `US8617595` (tries `B2`
then `B1`).

If the requested publication has no full text, the Worker checks its family
and picks the first available text in the order EP B, EP A, WO. If none has
text, it returns HTTP 404 with `errorCode: "EPO_NO_FULLTEXT"` and a clear error
message.

## Token cache and response cache

- **Token:** kept in module scope (`{token, expiresAt}`) and in the Cache API
  under a constant internal key. A token within 60 s of expiry is refreshed.
  On a 401 from an OPS REST call, the token is force-refreshed and the request
  is retried once. Tokens are never logged, placed in envelopes or returned.
- **Responses:** successful family, claims and description envelopes are
  cached in the Cache API for 24 hours (`Cache-Control: public, max-age=86400`)
  keyed by provider, route and normalised publication number, with the original
  `fetchedAt` preserved. Lens uses the `/lens/response/` prefix and EPO uses
  `/epo/response/`. Cache hits add `cached: true`. Errors are not cached.
  Cache keys never contain API tokens or keys.
- Without the Cache API (unit tests in Node), the Worker still works using an
  in-memory token and fake Cache in tests; no persistent cache is required for
  correctness.
- Browser HTTP responses use `Cache-Control: no-store`; the 24-hour cache is
  the Worker Cache API layer.

## CORS and abuse limits

- `ALLOWED_ORIGINS` is a comma-separated allowlist. Defaults to
  `http://localhost:5173,http://localhost:4173`. `*` is ignored even if set.
  Allowed origins receive `Access-Control-Allow-Origin: <exact origin>` and
  `Vary: Origin`; disallowed origins receive HTTP 403 without an ACAO header.
  `OPTIONS` preflight is answered with 204 for allowed origins and 403
  otherwise. Requests without an `Origin` header (curl, health checks) are
  allowed.
- Per-IP fixed-window limit: **60 requests per 10 minutes** on `/api/patent/*`,
  `/api/epo/*` and `/api/egp/*` (in-memory `Map`, keyed by `CF-Connecting-IP`,
  then `X-Forwarded-For`, then `local`). Over the limit returns HTTP 429 with
  `Retry-After` and `{errorCode: "RATE_LIMITED", retryAfterSeconds}`.
  `/api/health` is not counted. Optional `RATE_LIMIT_MAX` and
  `RATE_LIMIT_WINDOW_SECONDS` vars override the defaults (used in tests). The
  map is per Worker isolate; it is a light abuse limit, not a billing-grade
  quota.

## Parsing and dependencies

- No third-party XML runtime dependency: `src/xml.ts` is a small
  namespace-agnostic XML reader (elements, attributes, entities, CDATA) and
  `src/epo.ts` extracts family members, full-text availability, claims
  (preserving claim numbers from text or the `num` attribute) and description
  paragraphs (plain text, whitespace collapsed, entities decoded). This avoids
  pinning an extra package and keeps the Worker bundle tiny.
- Dev dependencies are pinned in `package.json`: `vitest ^5.1.2` (MIT),
  `typescript ^6.0.3` (Apache-2.0), `wrangler ^4.42.0` (MIT/Apache-2.0), and
  `@types/node ^26.6.11` (MIT). `package-lock.json` is generated by
  `npm install` and should be committed when dependencies are installed.
- EPO OPS data remains subject to the EPO OPS terms and fair use charter (links
  above). OPS is free within fair-use limits (weekly data volume and per-hour
  quotas); the Worker caches for 24 hours, uses one shared token, and limits
  browser/IP traffic to reduce OPS load. Do not bypass throttling; set
  `ALLOWED_ORIGINS` to the deployed Pages origin and keep usage within the
  fair-use charter. Content is supplied "as is" and is not a legal, FTO or
  validity opinion.

## Local development

```sh
cd worker
npm install
cp .dev.vars.example .dev.vars   # then fill placeholders locally
npx wrangler dev                 # http://localhost:8787
```

`.dev.vars` (git-ignored) holds placeholder names only in the repository:

```
LENS_API_TOKEN=<lens-api-token>
EPO_OPS_KEY=<epo-ops-consumer-key>
EPO_OPS_SECRET=<epo-ops-consumer-secret>
OPEND_API_KEY=<opend-data-go-th-api-key>
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:4173
```

Set production secrets with Wrangler (values are never committed or shown in
this repository):

```sh
npx wrangler secret put LENS_API_TOKEN
npx wrangler secret put EPO_OPS_KEY
npx wrangler secret put EPO_OPS_SECRET
npx wrangler secret put OPEND_API_KEY
```

Deployed on 21 Dec 2026 (D123) at `https://market-window-live-api.srihangpiboon-siri.workers.dev` with `OPEND_API_KEY` set; the EPO secrets wait for the EPO OPS account approval, and until then the EPO routes return `EPO_NOT_CONFIGURED`. `ALLOWED_ORIGINS` lists the public site and the local dev origins. To validate the bundle without deploying:

```sh
npx wrangler deploy --dry-run --outdir dist
```

(No `account_id` is committed in `wrangler.toml`; Wrangler resolves it from the
local login/session. `wrangler.toml` sets `name = "market-window-live-api"` and
`compatibility_date = "2026-12-01"`.)

## Tests

```sh
cd worker
npm test                         # vitest run
```

Covered with mocked `fetch`, synthetic OPS-shaped XML fixtures
(`tests/fixtures/`) and synthetic Lens JSON fixtures
(`tests/fixtures/lens-*.json`): token fetch/reuse, 401 refresh, missing
secrets, family parsing, response cache reuse, full text on the requested
document, fallback from US to EP B / EP A / WO, no full text anywhere,
description paragraphs, throttling 403 (with and without a known retry wait),
invalid publication 400, allowed/denied CORS and preflight, 404/405, and per-IP
rate limit 429. `tests/lens.test.ts` adds Lens lookup (jurisdiction/doc_number
query and include list), granted-kind preference, claim numbering, description
paragraphs, provider order (Lens, then EPO, then not configured), 401, 429 with
`Retry-After`, 5xx, not found, response caching and token non-leakage in
responses and cache keys.

## Monitor research agent (MONITOR-1)

A scheduled market-trend and patent-trend research agent behind the Worker. It
uses the same CORS allowlist and per-IP limiter as the other routes, stores
watch items, snapshots and reports in the `MONITOR_KV` binding, and keeps all
API keys in Worker secrets (never in responses, logs, KV values or errors).

### Routes and schedule

| Route | Purpose |
| --- | --- |
| `POST /api/monitor/watch` | Add `{ ingredient, frequency: "daily" \| "weekly", weekday?: 0-6 }`. The ingredient is normalised with RxNav server-side. Duplicate ingredients return the existing item. |
| `GET /api/monitor/watch` | Active watch items with next run time plus current limits. |
| `GET /api/monitor/reports/:id` | Latest full report and the history list for a watch item. |
| `GET /api/monitor/reports/:id/:date` | One stored report for `YYYY-MM-DD` (Bangkok calendar date). |
| `POST /api/monitor/run/:id` | Manual run, guarded by `Authorization: Bearer <ADMIN_TOKEN>`. |

Limits (env vars, defaults in brackets): `MONITOR_MAX_ACTIVE` (10 active
items), `MONITOR_ADD_PER_IP_PER_DAY` (2 new items per IP and Bangkok day),
`MONITOR_MAX_LLM_CALLS_PER_DAY` (60 reserved model calls per Bangkok day), `MONITOR_TTL_DAYS`
(30 days; adding the same drug renews the watch).
The public routes have no delete. A daily item runs every day; a weekly item
runs on its Bangkok weekday with Sunday = 0. The Cron Trigger is `0 23 * * *` (23:00 UTC = 06:00
Bangkok on the following date). Completed and skipped reports are reused if the same watch is requested again on that date. Each run: official snapshot (openFDA Orange Book, ANDA holders and
approval dates, ClinicalTrials.gov recruiting trials, NHS SCMD latest months,
e-GP contracts, Thai MOPH median price match) -> deterministic diff against the
previous KV snapshot -> research step -> writer JSON -> deterministic validator
(every number must exist in the snapshot, diff or research text; every item
needs at least one source; unknown official/web URLs are rejected) -> stored
report with date, providers and models, call count and dropped count. When the
daily call cap would be exceeded the item is skipped and the skip is recorded.
The SQLite-backed `MONITOR_LEDGER` Durable Object is available on Workers Free.
It enforces active-watch capacity, daily adds (using a daily salted IP digest),
and one AI run per watch and Bangkok date. It reserves both calls and their
spending estimates atomically. `MONITOR_MAX_USD_TOTAL` is a lifetime cap
(default USD 0). Known costs replace the estimates once per call. Crashes and
missing usage keep the estimates charged. Typhoon consumes call quota at USD 0.
The ledger seeds active watch slots from existing KV on the first add. For a
cutover from a running legacy monitor, pause writes and AI runs, let KV converge,
and cut over at Bangkok midnight. The new ledger starts with zero legacy spend.

`wrangler.toml` contains the cron trigger and a clearly marked placeholder KV
id (`<MONITOR_KV_NAMESPACE_ID_PLACEHOLDER_TO_BE_CREATED_BY_MAIN>`); the Main
creates the namespace, replaces the id and uncomments the three binding lines.
Until then the monitor returns 503 and scheduled runs do no work. A successful
report preserves watch expiry. Adding the same drug again renews the watch.
`.dev.vars.example` lists every key
and provider variable as a placeholder.

### Provider configuration (env only)

Paid runs require `MONITOR_PAID_RUNS_ENABLED = "true"`, a positive USD cap,
and configured provider/model pairs and keys. The metered models are
OpenRouter `openai/gpt-6-luna`, `deepseek/deepseek-v4.1-flash-1214` and
`tencent/hy4-flash`; their price ceilings are sent with every request. The
[model comparison](../docs/evidence/MONITOR-MODEL-EVAL-20261222.md) explains the
choice. Research uses the documented one-shot Exa
plugin with six results and capped output. Reservations cover the full model
context, capped output and a search fee allowance. Settlement uses
`usage.cost`. A cost above its estimate stops further paid reservations.
Use a dedicated OpenRouter key with its own credit limit and keep dashboard
plugin overrides disabled.

`REPORT_RESEARCH_PROVIDER` + `REPORT_RESEARCH_MODEL` select the research step
(must support web research); `REPORT_WRITER_PROVIDER` + `REPORT_WRITER_MODEL`
select the writer. Secrets: `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`,
`GEMINI_API_KEY`, `XAI_API_KEY`, `OPENROUTER_API_KEY`, `TYPHOON_API_KEY`,
`THAILLM_API_KEY`, `OPENCODE_API_KEY`.

### Provider docs checked (read 21 December 2026)

| Provider | Endpoint | Auth header | Model parameter | Web-search mechanism | Status and doc URLs |
| --- | --- | --- | --- | --- | --- |
| OpenAI | `POST https://api.openai.com/v1/chat/completions`; research `POST https://api.openai.com/v1/responses` | `Authorization: Bearer <OPENAI_API_KEY>` | `model` body field; research uses Responses `input` + `tools: [{ "type": "web_search" }]` | `url_citation` annotations on `output_text` content parts | VERIFIED. <https://platform.openai.com/docs/api-reference/chat>, <https://platform.openai.com/docs/guides/tools-web-search> |
| Anthropic (Claude) | `POST https://api.anthropic.com/v1/messages` | `x-api-key: <ANTHROPIC_API_KEY>` plus `anthropic-version: 2023-06-01` | `model` body field | `tools: [{ "type": "web_search_20250305", "name": "web_search", "max_uses": N }]`; sources in text `citations[]` and `web_search_tool_result` blocks | VERIFIED. <https://platform.claude.com/docs/en/api/messages>, <https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool> |
| Gemini | `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` | `x-goog-api-key: <GEMINI_API_KEY>` | model is a URL path segment (no body model field) | `tools: [{ "google_search": {} }]`; sources in `candidates[0].groundingMetadata.groundingChunks[].web { uri, title }` | VERIFIED. <https://ai.google.dev/gemini-api/docs/text-generation>, <https://ai.google.dev/gemini-api/docs/google-search> |
| xAI (Grok) | Chat `POST https://api.x.ai/v1/chat/completions`; research `POST https://api.x.ai/v1/responses` | `Authorization: Bearer <XAI_API_KEY>` | `model` body field; research uses Responses `input` + `tools: [{ "type": "web_search" }]` | Responses web-search tool; `url_citation` annotations | VERIFIED (chat OpenAI-compatible; web search per docs.grok.com). <https://docs.x.ai/docs/api-reference>, <https://docs.grok.com/developers/tools/web-search> |
| OpenRouter | `POST https://openrouter.ai/api/v1/chat/completions` | Bearer | `model` | One-shot Exa web plugin, `max_results`, `max_tokens`; `usage.cost` | [Search](https://openrouter.ai/docs/guides/features/plugins/web-search), [usage](https://openrouter.ai/docs/cookbook/administration/usage-accounting) |
| Typhoon | `POST https://api.opentyphoon.ai/v1/chat/completions` | `Authorization: Bearer <TYPHOON_API_KEY>` | `model` body field | None documented (client-side tool calling only), writer-only | VERIFIED API; no web search. <https://docs.opentyphoon.ai/en/api-reference/>, <https://docs.opentyphoon.ai/en/authentication/> |
| OpenCode Zen | `POST https://opencode.ai/zen/v1/chat/completions` | `Authorization: Bearer <OPENCODE_API_KEY>` | `model` body field | None documented, writer-only | VERIFIED chat surface; no web search. <https://opencode.ai/docs/zen/> |
| ThaiLLM | `POST https://api.thaillm.or.th/openthaigpt/v1/chat/completions` (override with `THAILLM_BASE_URL`) | `apikey: <THAILLM_API_KEY>` and `Authorization: Bearer <THAILLM_API_KEY>` | `model` body field | None documented, writer-only | UNVERIFIED: official platform <https://playground.thaillm.or.th/> exists (sign-in, Terms for ThaiLLM API Service) but its API reference is behind login; endpoint and auth are from public community examples only. |

OpenAI, Anthropic, Gemini, xAI and OpenRouter support `research()`; Typhoon,
ThaiLLM and OpenCode Zen are writer-only and are rejected for
`REPORT_RESEARCH_PROVIDER`. Errors carry only provider id, code and HTTP status.

## Browser client

`app/src/lib/live/epo.ts` exports `getFamily(pub)`, `getClaims(pub)` and
`getDescription(pub)`. Family calls
`${import.meta.env.VITE_MW_API_BASE}/api/epo/family/...`; claims and
description call the provider-neutral `/api/patent/claims/...` and
`/api/patent/description/...` routes through the existing `fetchJson` fetcher
and return an `Envelope`. The passage locator displays the envelope `source`
(provider name) and `used` document. If `VITE_MW_API_BASE` is unset, each
returns an error envelope with `"patent text service not configured"` without
fetching or throwing. Tests and synthetic JSON fixtures live in
`app/tests/live/epo.test.ts` and `app/tests/live/fixtures/epo/`.
