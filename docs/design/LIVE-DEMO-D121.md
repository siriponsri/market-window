# Live demo design (D121, D122)

Status: Main design, 20 December 2026. Basis: live probes of every source on 20 December 2026 (not committed; summary below). Goal: a public demo that fetches real public data at query time for any drug the user types, and that shows, with measured evidence, what it does better than asking a general chatbot.

## 1. Architecture

- **Static app** (the existing Svelte app, "live mode") served from a public host. Every live view calls the public APIs below **directly from the browser**; they all return `Access-Control-Allow-Origin: *` and need no key.
- **One small server function** (an edge worker) only for what the browser cannot do: patent full text (needs a registered API secret), and serving the Thai reference files with their licence text. It holds no user data and logs nothing beyond standard platform request metrics.
- **AI assistant is BYOK**: the user's OpenRouter key is kept in browser memory (optionally sessionStorage), sent only to OpenRouter, never to our server. Everything except the assistant works without a key.
- **Prepared packs remain only as an offline fallback**, clearly labelled, never the default in live mode.
- Every live panel shows source, request time (local time), a link to the exact query, and the decision-support notice.

## 2. Sources (probed 20 Dec 2026)

| Source | Use in app | Call | Notes |
|---|---|---|---|
| RxNav (NLM) | Name normalisation, ingredient match | Browser | 20 req/s per IP; approximate match for typed names |
| openFDA Drugs@FDA and NDC | Competitor (ANDA holders, approval dates, presentations), Regulatory | Browser | 1,000 req/day per IP without key; query `products.active_ingredients.name` (generic_name fails for some drugs such as semaglutide) |
| openFDA Orange Book (`/drug/orangebook.json`) | Patents with expiry dates, exclusivities, reference listed drug | Browser | Updated monthly by FDA |
| ClinicalTrials.gov API v2 | Scientific (active and recent trials) | Browser | pageSize capped at 1,000 |
| NHS England SCMD (CKAN datastore) | Market: monthly issues; live forecast input | Browser | Use `datastore_search_sql`; latest provisional month Oct 2026 |
| Thai MOPH median price list (16 Nov 2026) | Thai procurement ceiling, public-sector value in THB | Worker (static file) | Official announcement; cite it |
| Thai e-GP via the DGA Open Government Data API (`opend.data.go.th`, D123) | Thai award history (buyer, method, budget, agreed price, winner) | Worker (owner API key as a secret, 24 h cache) | Key as a query parameter, 1,000 calls per day; replaces the dataset-file plan, which found only provincial registration logs |
| EPO Open Patent Services (OPS) | Patent full text (claims, description) for the passage locator | Worker (OAuth secret) | Free registration; PatentsView is retired; USPTO ODP needs ID.me and gives full text only in bulk |

## 3. Live computations

- **Forecast**: damped ETS on the live NHS monthly series in the browser, with an 80% interval and the reporting lag shown. The research model results (Chronos-2, Paper 1) are shown as measured reference, not recomputed live.
- **Patent passage locator**: the Paper 2 matched lexical selector (no model calls) runs on EPO OPS full text for the claim and the cited patent the user picks; output is a ranked list of candidate passages marked "unverified candidate". Code basis: the `claim-passage-locator` release.
- **Thai value**: forecast volume x median price where the user confirms the product match (ingredient, form, strength, unit); labelled as an estimate under a procurement ceiling.

## 4. "Why not just ask a chatbot?" (D122)

- **Page** with the comparison table and an evidence-status column (measured against baselines, measured against chatbots, built, planned).
- **Answer checker**: the user pastes a chatbot answer; the app extracts US patent numbers, approval dates and manufacturer names and checks each against openFDA and the Orange Book live (match, mismatch, not found), with links.
- **Head-to-head** (predeclared before any model call): 20 drugs chosen by a fixed rule from the Orange Book; fixed questions (generic ANDA holders, Orange Book patents with expiry, active trials); one GPT and one Claude model through OpenRouter, no tools; scored by script against official data fetched the same day; spend at most USD 3. Results feed the page.

## 5. Hosting

Recommended: Cloudflare Pages for the static app plus one Worker (free tier: no sleep, edge cache, secrets store). Alternative: Render (free web services sleep). The owner provides the account login and the EPO OPS registration; no secret is ever committed or sent to an executor.

Deployed 21 Dec 2026 (D123). Wrangler 4.176 creates Pages projects as Workers with static assets, so the site is `https://market-window.srihangpiboon-siri.workers.dev` (config `app/wrangler.toml`; build with `VITE_MW_API_BASE` set to the API Worker, then `wrangler deploy` from `app/`) and the API is `https://market-window-live-api.srihangpiboon-siri.workers.dev`. The site CSP `connect-src` lists only the live sources, the API Worker and OpenRouter. Public smoke on 21 Dec: metformin, apixaban and atorvastatin dossiers loaded every source with no error notices; NHS CKAN omits the CORS header on about one response in three, handled by three retries.

## 6. Delivery order

1. LIVE-1: browser data layer (RxNav, openFDA incl. Orange Book, ClinicalTrials.gov, NHS SCMD) with typed adapters, caching per session, error states, tests on recorded fixtures plus a small live smoke.
2. LIVE-2: live mode in the UI for any typed drug: Overview, Market (live forecast), Competitor, Regulatory, Scientific, Patent list.
3. LIVE-3: Worker (EPO OPS proxy, Thai files) and the live passage locator.
4. LIVE-4: chatbot comparison page and answer checker; head-to-head run and results.
5. LIVE-5: BYOK assistant.
6. LIVE-6: deploy, public smoke test, visual QA in EN and TH.
