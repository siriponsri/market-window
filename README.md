<img src="app/src/assets/market-window.svg" alt="" width="52" height="52">

# Market Window

**Evidence for generic medicine portfolio decisions.** Market Window brings market observations, forecasts, product listings and patent references together in a dossier for each medicine. Business teams can explore an opportunity, check where the numbers came from and hand open questions to a specialist.

[Open the app](https://market-window.srihangpiboon-siri.workers.dev/app/) · [User guide](https://market-window.srihangpiboon-siri.workers.dev/manual/) · [คู่มือภาษาไทย](https://market-window.srihangpiboon-siri.workers.dev/manual/?lang=th) · [Watch the 88-second tour](https://market-window.srihangpiboon-siri.workers.dev/tour/film.mp4) · [Run locally](#run-locally)

[![Market Window search and prepared medicine dossiers in the English web app](landing/public/shots/manual/search-en.webp)](https://market-window.srihangpiboon-siri.workers.dev/app/)

## Explore your first medicine

The hosted app opens in English. Switch to Thai at any time. You can explore the public dossiers without signing in.

1. **Find a medicine.** Search for `semaglutide` and open its [prepared dossier](https://market-window.srihangpiboon-siri.workers.dev/app/#/drug/U%3A53AXN4NNHX). Check the presentation, country and data cutoff before comparing figures.
2. **Check the market evidence.** Open a source to see the reporting period and unit. For example, quantities issued by hospital pharmacies in England describe that channel. Estimating Thai demand needs local evidence.
3. **Review the patent references.** Check the document, jurisdiction and unresolved questions. A US Orange Book listing alone cannot establish Thai patent status. Send the evidence pack to qualified counsel for a freedom-to-operate (FTO) assessment.
4. **Prepare the next discussion.** Download the available documents or enter your own assumptions in Decision Studio. Scenarios stay in the current browser. Keep a separate copy of any work you need to retain.

| When you need to… | Start here | What to check |
| --- | --- | --- |
| Review a dated snapshot | Prepared dossier | Data cutoff, source coverage and forecast uncertainty |
| Look up another medicine | [Live search](https://market-window.srihangpiboon-siri.workers.dev/app/#/live/metformin) | Availability and retrieval date for each source |
| Compare product listings | Product listings | A registration alone does not establish current sales |
| Follow changes | Monitor | Choose daily or weekly, select a day for weekly reports, then add the medicine to the watch list |

**Use public information only.** The hosted watch list is shared. Keep patient details, confidential project names and private commercial assumptions out of online searches and monitoring. Missing evidence remains an open question. Clinical, legal and investment decisions require independent review.

## Run locally

Use **Node.js 24** and npm. The repository includes five fictional medicines for a reproducible first run. The prepared example requires no API keys. Start in a fresh clone because staging replaces the selected local pack.

```sh
git clone https://github.com/siriponsri/market-window.git
cd market-window
npm ci --prefix app
npm --prefix app run stage-pack -- fixture web
npm --prefix app run dev
```

Open the local URL printed by Vite and select a fictional sample. The hosted semaglutide dossier, production data pack and generated PDF collection are separate from this fixture. The app verifies the pack against [pinned hashes](app/pins.json). See [pack verification](data-pack/VERIFY.md) for the release workflow.

### Build the website with sample data

After staging the fixture, run these commands from the repository root.

```sh
npm ci --prefix landing
node tools/public-site/build.mjs --sample
```

Serve the **output directory printed by the build** as the web root. It contains the home page at `/`, the guide at `/manual/`, the tour at `/tour/` and the app at `/app/`. The sample flag selects the fictional pack. Live features in the combined build can still contact the public API. For a self-hosted deployment, review the API origin and content security policy in the [site builder](tools/public-site/build.mjs) and follow the [Worker setup guide](worker/README.md).

### Check a change

Run the following after installing the app and landing dependencies above. The Worker has its own lockfile and mocked tests.

```sh
npm --prefix app run check
npm --prefix app test
npm --prefix landing run check
npm --prefix landing test
npm ci --prefix worker
npm --prefix worker run typecheck
npm --prefix worker test
```

## Repository guide

| Area | Contents |
| --- | --- |
| [App](app/README.md) | Svelte and TypeScript web interface, pack reader and desktop integration |
| [Website](landing/) · [Site assembly](tools/public-site/) | Bilingual landing page, illustrated manual and video player |
| [Worker](worker/README.md) | Cloudflare API, source adapters, watch lists and scheduled reports |
| [Data packs](data-pack/VERIFY.md) · [Reader](crates/mw-pack/) | Pack construction, integrity checks and replay fixtures |
| [Documents](documents/README.md) | Dossier and evidence pack generation |
| [MCP connector](connect/mcp/README.md) | Read verified packs from a compatible AI client |

## Contributing

For a bug report, include the route, language, browser, expected result and steps to reproduce with a fictional sample. For a data discrepancy, include the public source, date, unit and exact location. Remove confidential information from screenshots and logs. Please include a regression test with behavior changes.

## License

The Market Window software is free to use, modify and distribute, including commercially, under the [Apache License 2.0](LICENSE). When redistributing, include the license, preserve applicable notices and mark modified files.

Data, fonts, third-party components and branding have separate terms. Read the [notices and data-use notes](THIRD_PARTY_NOTICES.md) before redistributing a build. Hosting and external API providers may charge for their services.
