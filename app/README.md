# Market Window app

One Svelte 5 and TypeScript front end (Vite) that builds a static web app for Cloudflare Pages and the Tauri v2 desktop app. Goal G2: open one drug without a key. No LLM, no network call and no account. Decision support only. Qualified counsel determines freedom to operate.

- Web: `src/lib/packReader.ts` fetches the pack, checks the manifest SHA-256 against `pins.json` with WebCrypto, checks every member, closes every object and refuses any reveal-only field. It mirrors `crates/mw-pack`.
- Desktop: `src-tauri` exposes three commands (`pack_summary`, `search_drugs`, `get_dossier`) over `crates/mw-app-core`, which uses `crates/mw-pack`. The WebView has no filesystem, shell or network permission.
- Both return the same JSON (`scripts/parity.mjs`).
- Supported pack: v1 (Track A 1.0.0 and the fictional replay fixture). `pins.json` lists the trusted manifest hashes. Update it only from a reviewed release.

## Run the web app from the repo

Requires Node 22.18 or newer.

```powershell
cd app
npm install
node scripts/stage-pack.mjs fixture web    # the 5 fictional drugs committed in data-pack/fixtures
npm run dev                                # or: npm run build; npm run preview
```

Open the printed address. The fixture is fictional replay data. To use the full Track A pack, build it with `data-pack/builder` as in [data-pack/VERIFY.md](../data-pack/VERIFY.md), then stage it. Staging refuses a pack whose manifest hash is not in `pins.json`. Never commit the staged pack: `public/pack/` and `src-tauri/resources/pack/` are ignored.

```powershell
node scripts/stage-pack.mjs ../../_scratch/mw-g1/track-a-v1-verified web
```

Deploy `dist/` to Cloudflare Pages. `public/_headers` sets a restrictive content security policy.

## Tests and checks

```powershell
npm test                                   # vitest: reader, tamper, reveal safety, views, dates
npm run check                              # svelte-check
npm run e2e                                # headless Chromium: journey, axe WCAG 2.2 AA, overflow EN and TH
$env:MW_E2E_FULL = "1"; npm run e2e        # same, against a staged full pack
$env:MW_FULL_PACK_DIR = "<full pack dir>"; npm test   # adds the 651 drug checks
```

Rust (needs Rust 1.89 or newer; on Windows GNU also put a MinGW-w64 `bin` on PATH, for Tauri only):

```powershell
cargo test -p mw-app-core --target-dir ../../_scratch/mw-g2-ui/cargo-target
cargo build -p mw-app-core --target-dir ../../_scratch/mw-g2-ui/cargo-target
node scripts/parity.mjs fixture            # web reader against the Rust command layer
node scripts/parity.mjs <full pack dir>
```

## Build the Windows installer

Stage the pack for the desktop bundle, then build. The desktop build leaves the web pack out and reads the pack from the bundled resource directory. `MW_PACK_DIR` overrides it in development.

```powershell
node scripts/stage-pack.mjs <pack dir> desktop
$env:CARGO_TARGET_DIR = "<scratch>/cargo-target"
npx tauri build --ci                       # per-user NSIS installer, unsigned
```

The installer is written to `<target>/release/bundle/nsis/`. It is unsigned (D47): Windows SmartScreen will warn. Do not run the built app on a machine in use unless you intend to.
