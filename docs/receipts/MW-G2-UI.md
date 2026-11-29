# MW-G2-UI | Open one drug without a key (product build, part 1)

29 November 2026. Product Owner (Claude Sonnet 5.5, medium). Files are under `app/` plus this receipt. No git command was run. Nothing was committed.

## Decision

**PASS for executor acceptance, with integration items for the planner (below).** The app opens a Track A drug by name, UNII or active moiety, shows the Dossier Overview and keeps outcomes out of every default view. One front end builds the static web app and the Tauri v2 desktop installer. The web reader and the Rust command layer return identical JSON. No LLM, network call or account is involved.

[App README](../../app/README.md), [pack reader](../../app/src/lib/packReader.ts), [views](../../app/src/lib/view.ts), [Rust command layer](../../app/crates/mw-app-core/src/lib.rs), [Tauri shell](../../app/src-tauri/src/lib.rs).

## What was built

- **Shell and screens.** One top bar, a module rail (Overview plus eight modules; the eight show "is not built yet"), a start page with search and the head of the 24 month review queue, and the Dossier Overview. The launch window card puts the last supported US forecast date (the 24 month horizon end) beside the date the user enters, hatches the uncovered span and names its length in months and days. A target inside the span draws no gap and says so. A target on or before the origin is refused with a message. The key figures box has four rows (M3 calibrated score and queue position at 12 and 24 months), each tagged Model output with a source drawer. Next actions is an honest empty panel. EN and ไทย (Buddhist year), light and dark, and the standing sentence "Decision support only. Qualified counsel determines freedom to operate." sit on every screen. Registered values appear only in the "How the model was tested" control: recall 66.85%, precision 26.62%, H1 +20.37 pp (95% CI +14.37 to +26.16), with the cohort denominators from the claim register.
- **Web reader.** WebCrypto SHA-256 of the manifest against `app/pins.json`, then every member's size and digest, closed objects (serde `deny_unknown_fields` semantics), a refusal list for reveal-only keys, the five-source inventory, the date and freeze pins, rights rows, identity-key agreement, roster join, ranking and weight recomputation, and queue equality. It ports the checks in `crates/mw-pack`.
- **Rust.** `mw-app-core` (typed views over `mw_pack::Pack`, plus a `mw-app-json` binary for parity) and `src-tauri` with three read commands. The WebView has `core:default` only. CSP forbids inline script and style (all dynamic styling uses the CSSOM).

## Evidence

| Check | Command | Result |
| --- | --- | --- |
| Unit tests (reader, tamper, reveal, views, dates) | `npm test` with `MW_FULL_PACK_DIR` set | PASS, 34 tests in 2 files. Without the full pack 32 pass and 2 full-pack tests skip. |
| Tamper | included above | One flipped byte in each of 11 members and in the manifest, a truncated member, a missing member and an untrusted pin are all rejected. |
| Reveal field rejected | included above | `first_final_anda_date` added under a recomputed, trusted manifest is refused. A sixth `outcome` source, a source dated after the cutoff, an unknown nested key, a manifest listing `reveal.json` and a reveal payload offered as the manifest are refused. |
| Regression for the old References leak | `tests/view.test.ts` | Across summary, search and all dossiers: no reveal key, no `outcome` source, no reveal date, always exactly 4 citations from admitted sources dated on or before the cutoff, and the only later dates are the two horizon ends. |
| Rust tests | `cargo test -p mw-app-core` | PASS, 10 tests (incl. full Track A when staged: 651 drugs, 130 slots, 10 queue hits). |
| Parity | `node scripts/parity.mjs` | PASS. Fixture: 11 of 11 identical. Track A: 12 of 12 identical (summary, queue head, name and UNII search, whitespace query, no match, 5 sample dossiers `U:DKO1W9H7M1`, `U:QGP4HA4G1B`, `U:D26OSN9Q4R`, `U:U4RY8MRX7C`, `U:M3WGS532VY`, unknown drug). |
| Types | `npm run check` | 0 errors, 0 warnings, 330 files. |
| E2E, a11y, overflow | `npx playwright test` (headless Chromium, 42 tests), once with the fixture and once with `MW_E2E_FULL=1` against the full pack | PASS, 42 of 42 both times. Journey: search, open dossier, enter target (gap, inside, before origin), Thai and dark switches, deep link, drawer with Escape focus return, not-built modules, unknown drug, failed pack fails closed, keyboard path. axe WCAG 2.2 A and AA over 6 pages x EN/TH x light/dark: 0 violations. Overflow: bounding-box, text-in-box, timeline label collision and Thai leading (at least 1.4) at 1440, 1280 and 390 px, EN and TH, light and dark, with the bundled fonts confirmed loaded. |
| impeccable | `impeccable detect` on `src` and on the running build | Clean after fixing one finding (a screen-reader table caption flagged as occluded, now `aria-label`). One advisory remains: the repeating-gradient hatch. It is the DESIGN.md uncovered-interval mark and is kept. |
| Web size | `vite build` | JS 117.7 kB (42.3 kB gzip), CSS 16.0 kB (4.4 kB gzip), three fonts 116 kB, html 0.5 kB. About 165 kB encoded on first load, excluding the pack, against the 1 MiB budget. The full pack is 1,399,928 bytes and is fetched separately. |
| Windows installer | `npx tauri build --ci` (Rust 1.100.1 GNU, WinLibs GCC 16.2.0 UCRT, Tauri CLI 2.13) | Built `Market Window_0.1.0_x64-setup.exe`, per-user NSIS, unsigned, 4,336,211 bytes (4.14 MiB), SHA-256 `8abd9820f2b6611cb2ed70efbb4a27256be296f5703d15ebb0f97c35221734ec`. It contains the full Track A pack. Installed payload is about 24.0 MB (executable 22,508,482 bytes plus pack 1,399,928 bytes plus uninstaller). The installer was not run and no app window was opened, so the installed size is computed, not measured. Output is in the task scratch folder, not in the repository. |

## Failures, limits and what was not run

- **Pack names (important).** Track A pack 1.0.0 carries names only for the 28 identities without a UNII. The other 623 show as "UNII ..." with a note on the start page. MW-G2-DATA is adding an edition 1.1.0 with `names.json` and a `replay` kind (`track-a-v1-names.manifest.json`, `historical-replay-v1`). I did not integrate it because the crate was changing during this card. The app is pinned to the committed v1 contract. The web reader rejects 1.1.0 and `replay` (fail closed), while the newer Rust crate would accept them, so parity will need both sides updated together. `mw-app-core` already compiles against `Kind::Replay` but rejects it as unsupported.
- **Reveal UI not built.** The brief listed no reveal screen. The reader refuses reveal fields. A reveal request and the miss, catch and false alarm cases wait for MW-G2-DATA.
- **Fixture pin.** `pins.json` holds the pin of today's `replay-v1`. If the fixture is regenerated, update the pin and the unit test tolerance (tests compute the fixture pin from its own manifest, so only `pins.json` and the app default need it).
- **Not run.** The desktop app (by instruction), so the Rust commands are verified by tests and parity but not through the WebView. The link step warned `.rsrc merge failure: multiple non-default manifests` on the GNU toolchain: it may affect the Windows manifest and must be checked when the installer is first run. macOS, the 3 s populated-dossier budget on the frozen mobile profile, WebView2 Thai input, screen readers and a clean-machine install are NOT_RUN. Desktop external links show as text because no opener permission is granted.
- **Toolchain download.** WinLibs 16.2.0 (POSIX, SEH, UCRT, release 2) was downloaded to scratch only for `dlltool`. Archive SHA-256 `d5dbafc4a170e762ca6143151ec918fb9e2c72736fb14cd704abebc6bdd5276a`. MW-STACK's MinGW was no longer on the machine. Nothing was installed system-wide.
- **Wording to confirm.** The key figure "Chance within 12 and 24 months" shows the M3 calibrated score as a percentage with the label "M3 calibrated score" and the model-output tag. The planner should confirm that calling it a chance fits the claim register.
- Cargo.lock for the new workspace is 406 packages. `mw-pack` is a path dependency and was not edited.

## Next action

The planner reviews and commits `app/` and this receipt (`git add` explicit paths; `app/.gitignore` excludes `node_modules`, `dist`, `target` and the staged packs). Then: integrate MW-G2-DATA (names 1.1.0 into both readers and `pins.json`, the replay cases and a reveal screen on explicit request), rerun parity and the 42 browser tests, and close G2. After that G3 modules replace the "not built" places.
