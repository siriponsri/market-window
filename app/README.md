# Market Window app

The Svelte 5 and TypeScript frontend reads prepared evidence packs and can connect to the optional [Worker](../worker/README.md) for live lookups and monitoring. Start with the fictional web fixture below. See the [project overview](../README.md) for the hosted app, manual and source limitations.

- Web: `src/lib/packReader.ts` fetches the pack, checks the manifest SHA-256 against `pins.json` with WebCrypto, checks every member, closes every object and refuses any reveal-only field. It mirrors `crates/mw-pack`.
- Desktop: `src-tauri` exposes three commands (`pack_summary`, `search_drugs`, `get_dossier`) over `crates/mw-app-core`, which uses `crates/mw-pack`. The WebView has no filesystem, shell or network permission.
- Both return the same JSON (`scripts/parity.mjs`).
- Supported pack: v1 (Track A 1.0.0 and the fictional replay fixture). `pins.json` lists the trusted manifest hashes. Update it only from a reviewed release.

## Run the web app from the repo

Requires Node 22.18 or newer.

```powershell
cd app
npm ci
node scripts/stage-pack.mjs fixture web    # the 5 fictional drugs committed in data-pack/fixtures
npm run dev                                # or: npm run build; npm run preview
```

Open the printed address. The fixture is fictional replay data. To use the full Track A pack, build it with `data-pack/builder` as in [data-pack/VERIFY.md](../data-pack/VERIFY.md), then stage it. Staging refuses a pack whose manifest hash is not in `pins.json`. Never commit the staged pack: `public/pack/` and `src-tauri/resources/pack/` are ignored.

```powershell
node scripts/stage-pack.mjs ../../_scratch/mw-g1/track-a-v1-verified web
```

Deploy `dist/` to Cloudflare Pages. `public/_headers` sets a restrictive content security policy.

## Tests and checks

Rebuild the named Track A pack using [data-pack/VERIFY.md](../data-pack/VERIFY.md). Run the commands below from `app/`. Use a scratch directory outside the checkout for test and build output.

```powershell
$env:MW_FULL_PACK_DIR = (Resolve-Path '<named pack dir>').Path
$work = (New-Item -ItemType Directory -Force '<scratch dir>').FullName
$env:MW_STAGE_DIR = Join-Path $work 'stage'
$env:MW_WEB_OUT_DIR = Join-Path $work 'web-dist'
$env:MW_E2E_OUTPUT_DIR = Join-Path $work 'browser-results'
npm test
npm run check

cargo test --locked -p mw-app-core --target-dir "$work/core-target"
cargo build --locked -p mw-app-core --target-dir "$work/core-target"
node scripts/parity.mjs $env:MW_FULL_PACK_DIR "$work/core-target/debug/mw-app-json.exe"

node scripts/stage-pack.mjs $env:MW_FULL_PACK_DIR web
$env:MW_E2E_FULL = '1'
npm run e2e
```

Vitest and Rust cover preferred names, synonyms, identity lookup, digest failures and the historical reveal boundary. The parity check compares five dossier identities, search and all three historical defaults and reveals. The browser suite starts and stops headless Chromium and its preview server. It checks search, EN and TH keyboard journeys, reveal disclosure, axe WCAG 2.2 AA and bounds at 1440, 1280 and 390 CSS px.

Use `node scripts/stage-pack.mjs fixture web` and clear `MW_E2E_FULL` to run with the fictional forecast fixture. Both staging modes include the separate historical replay. Set `MW_E2E_BASE_ONLY=1` to run the forecast screens while replay UI integration is pending. Leave it unset for G2 acceptance.

## Build the Windows installer

Use Rust 1.89 or newer. On Windows GNU, put the MinGW-w64 `bin` directory on PATH. Run from `app/` using the named Track A pack.

```powershell
pwsh -File scripts/build-windows.ps1 -Pack '<named pack dir>' -Scratch '<scratch dir>'
```

The script stages the verified pack, the historical defaults and the separate replay reveal payloads. It writes an unsigned per-user NSIS installer to `<scratch dir>/cargo-target/release/bundle/nsis/`. When WinLibs injects a default executable manifest, the script uses a build-local GCC specs override so Tauri's manifest can link on its own. Development can override the bundled forecast and replay directories with `MW_PACK_DIR` and `MW_REPLAY_DIR`.

## Screens added in MW-G2-UI2

- Names: search results and the dossier show the FDA or roster display name; the UNII stays visible. A result that matched only a registry synonym says which one. The dossier lists up to five aliases and a name source citation.
- Historical replay (`#/replay`, `#/replay/<id>`): three real drugs as of 1 Jan 2014. The user chooses first, then presses Reveal, which calls the separate reveal API. Before the reveal no outcome, later date, later source or later citation is rendered (the drawer, page title, print text and URL included). Leaving the view or pressing "Hide the outcome again" clears the outcome. The screens expect the reader shapes in `src/lib/contract.ts`.
- Key figures read "Model estimate (M3)" with the sub-line that the score is not validated for a single drug.
