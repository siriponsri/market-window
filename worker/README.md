# Market Window live API Worker (LIVE-3a, LIVE-3d)

Cloudflare Worker that proxies EPO Open Patent Services (OPS v3.2) for the
Market Window public demo. It keeps the OPS consumer key and secret as Worker
secrets, caches tokens and responses, enforces a CORS allowlist and a light
per-IP rate limit, and returns every response in the shared Market Window
envelope shape (`{data, source, url, fetchedAt, error?, status?, errorCode?,
retryAfterSeconds?, truncated?, total?, urls?}`).

The Worker does not deploy itself and no real OPS credentials are stored in
this repository. All tests use mocked `fetch` and synthetic OPS-shaped XML.

## Documentation consulted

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
| `/api/health` | `{ "ok": true }` with HTTP 200. Never calls EPO and needs no credentials. |
| `/api/epo/family/:pub` | `data: { requested, members: [{ country, number, kind, publicationDate, title }] }` from the OPS simple family. Titles are included when present in the response. |
| `/api/epo/claims/:pub` | `data: { requested, used, usedReason, kind: "claims", paragraphs, text, claimCount }` with claim numbers preserved. |
| `/api/epo/description/:pub` | `data: { requested, used, usedReason, kind: "description", paragraphs, text }`. |
| `/api/egp/contracts?q=<ingredient>&years=<BE years>` | Thai e-GP procurement projects from the DGA Open Government Data API (`opend.data.go.th/govspending/service/egp-contract`): `data: { projects, byYear: [{ year, total, returned, truncated }] }`. `years` defaults to the current and previous Thai fiscal years (1 October start); up to 100 projects per year; winner tax ids and geometry are dropped. Needs the `OPEND_API_KEY` secret (1,000 upstream calls per day). |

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
  keyed by route and normalised publication number, with the original
  `fetchedAt` preserved. Cache hits add `cached: true`. Errors are not cached.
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
- Per-IP fixed-window limit: **60 requests per 10 minutes** on `/api/epo/*`
  (in-memory `Map`, keyed by `CF-Connecting-IP`, then `X-Forwarded-For`, then
  `local`). Over the limit returns HTTP 429 with `Retry-After` and
  `{errorCode: "RATE_LIMITED", retryAfterSeconds}`. `/api/health` is not
  counted. Optional `RATE_LIMIT_MAX` and `RATE_LIMIT_WINDOW_SECONDS` vars
  override the defaults (used in tests). The map is per Worker isolate; it is
  a light abuse limit, not a billing-grade quota.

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
EPO_OPS_KEY=<epo-ops-consumer-key>
EPO_OPS_SECRET=<epo-ops-consumer-secret>
OPEND_API_KEY=<opend-data-go-th-api-key>
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:4173
```

Set production secrets with Wrangler (values are never committed or shown in
this repository):

```sh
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

Covered with mocked `fetch` and synthetic OPS-shaped XML fixtures
(`tests/fixtures/`): token fetch/reuse, 401 refresh, missing secrets, family
parsing, response cache reuse, full text on the requested document, fallback
from US to EP B / EP A / WO, no full text anywhere, description paragraphs,
throttling 403 (with and without a known retry wait), invalid publication 400,
allowed/denied CORS and preflight, 404/405, and per-IP rate limit 429.

## Browser client

`app/src/lib/live/epo.ts` exports `getFamily(pub)`, `getClaims(pub)` and
`getDescription(pub)`. Each calls
`${import.meta.env.VITE_MW_API_BASE}/api/epo/...` through the existing
`fetchJson` fetcher and returns an `Envelope`. If `VITE_MW_API_BASE` is unset,
each returns an error envelope with `"patent text service not configured"`
without fetching or throwing. Tests and synthetic JSON fixtures live in
`app/tests/live/epo.test.ts` and `app/tests/live/fixtures/epo/`.
