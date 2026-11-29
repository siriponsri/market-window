# MW-G2-BE | Open one drug without a key

29 November 2026

## Decision

The web and Rust command layers read Track A 1.1.0 and the separate historical replay. The forecast and replay APIs use independent trusted manifest pins. Historical list and case calls project only the archived Orange Book entries and their two citations. They omit the end of the window and the retrospective retrieval date. The explicit reveal checks the payload SHA-256, default manifest, release, drug, horizon, scope and later evidence before projecting outcome and citations. It leaves default responses unchanged. The two clients match the [UI contract](../../app/src/lib/contract.ts), [pack specification](../../data-pack/SPEC.md) and [published pins](../../data-pack/VERIFY.md).

The named Track A projection keeps UNII as an identifier. It returns the FDA or roster display name for every one of the 651 identities. The GSRS index contains 639 substance records and 5,002 synonyms. Results indicate the matched alias when eligible. A dossier shows up to five distinct aliases with the total, and its name citation carries the exact catalog lines for preferred names and visible aliases. The M3 citations retain their existing numbers.

## G2 exit checklist

| PRD v2 criterion | Status | Evidence and command |
| --- | --- | --- |
| Keyless web and desktop show identical dates, identity and uncovered interval | NOT_RUN | Command data parity passed for five named dossiers, including identity, cutoff and both horizon dates. The JavaScript, CSS and three fonts from the desktop build and named-pack browser test build matched byte for byte. The interval has unit and headless web coverage. The desktop WebView was outside this build-only card. Run the parity command in the [app README](../../app/README.md#tests-and-checks) for command data. |
| Historical miss, catch and false alarm survive the reveal audit | PASS | Final headless Chromium run on the named pack. Solifenacin, Gadolinium contrast-agent group and Moxifloxacin each passed default, reveal, hide and navigation audit. Run npm run e2e -- e2e/replay.spec.ts. |
| Thai keyboard path passes | PASS | Headless Chromium with the named pack. Tab to the labelled search input, type Ozempic, press Enter to open the named dossier, open a citation by keyboard and press Escape to restore focus. Run npm run e2e -- e2e/journey.spec.ts. |
| English keyboard path passes | PASS | The same keyboard sequence passed with the named pack in English. |

## Executor checks

| Check | Status | Evidence |
| --- | --- | --- |
| TypeScript unit checks | PASS | npm test with the named pack. 59 passed in four files. Covers 10 query samples, all display names, matched alias and citation, changed member and manifest bytes, forbidden and duplicate fields, all three historical reveals, and separate desktop IPC dispatch. |
| Svelte and TypeScript checks | PASS | npm run check. Zero errors and zero warnings with the integrated UI. |
| Rust command-layer tests | PASS | cargo test --locked -p mw-app-core with MW_FULL_PACK_DIR. 12 passed. Covers the 10 sample queries, counts, rank, citations, pinned defaults, explicit reveals, digest and cross-case refusals. |
| Web and Rust JSON parity | PASS | node scripts/parity.mjs against the named pack and against fixture. Named pack 20/20, fixture 18/18. Both runs compare the historical list, three individual defaults and all three explicit reveals. |
| Full browser suite with fictional pack | PASS | npm run e2e -- --workers=2 with the staged fictional fixture. 56/56 passed, including the final labels, reveal decision gate, hide audit, axe and bounds checks. |
| Full browser suite with named pack | PASS | MW_E2E_FULL=1 npm run e2e -- --workers=2. 56/56 passed. Search by drug name, keyboard synonym search, bilingual labels and both model-estimate rows, 24 forecast axe checks, and 12 forecast bounds checks across 1440, 1280 and 390 CSS px in EN and TH. |
| Replay browser audit | PASS | For each case the audit checks default and revealed DOM text, attributes, title, URL, print styles, citation count, locators, links and requests. It checks that Reveal is disabled until a decision, that choice alone triggers no request, and that Hide, switching case and reload clear the outcome. The suite adds 4 bilingual and both-theme axe checks covering both states and 6 bilingual bounds checks. |

## Packaging

**PASS for build and archive audit.** The build command in the [app README](../../app/README.md#build-the-windows-installer) produced `Market Window_0.1.0_x64-setup.exe` under the scratch release bundle. Rust 1.100.1 GNU, WinLibs GCC 16.2.0 UCRT and Tauri CLI 2.13.0. An initial archive used the forecast scaffold. The final archive uses the UI2-integrated front end.

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| Unsigned per-user x64 NSIS | 1,534,696 | `fa20c6f3e6c893782f28e2e895e85c9321a96ccca6eb4f42585f5007bd86d279` |
| Extracted application | 3,691,520 | `cf9b6b903ffba64d1f675b4cd9602dc760b039652b949e191dc7941ee34a2816` |
| Installed payload, archive-derived | 5,671,201 | Applies to the component sum below. |

The archive-derived total adds the application, WebView2 loader (160,880 bytes), Track A pack (1,715,960 bytes), historical replay (21,696 bytes) and uninstaller (81,145 bytes). The audit compared all 21 extracted pack and replay files byte for byte with staged inputs. Installer plug-ins, Windows shortcuts, registry entries and any system WebView2 runtime are outside the payload total. The snapshot used 7-Zip 26.06 Linux x64 under WSL to read the NSIS archive with `7zz x`. Its downloaded archive was verified against upstream SHA-256 `2b539cf067b2ad48e1baa5093dbaa8818b73542d1222a0ffde9dc5f2922ea62e`. It was used from scratch under the published LGPL and BSD terms. [7-Zip release and digest](https://github.com/ip7z/7zip/releases/tag/26.06), [licence summary](https://www.7-zip.org/).

**PASS for the manifest warning.** `gcc -dumpspecs` exposed the WinLibs `default-manifest.o` injection. Inspecting that object's `.rsrc` with `objdump -s -j .rsrc` showed Windows manifest type 24, ID 1 and language 1033. The prior executable's resource table exposed a 334-byte Tauri Common Controls manifest at the same key. GNU ld treats two language-specific manifests as a merge error. The build script removes only the WinLibs injection from a scratch GCC specs override scoped to the app binary. The final link log has zero occurrences of the merge warning. Windows resource enumeration on the extracted executable, loaded as a data file, found one 334-byte manifest at 24/1/1033 with the Common Controls v6 dependency. The Tauri CLI still emitted the independent macOS bundle-ID advisory. [GNU linker source](https://gnu.googlesource.com/binutils-gdb/+/f31b12c215571ee2348d20cd0cbc065ea631a765/bfd/peXXigen.c), [WinLibs maintainer report](https://www.mail-archive.com/bug-binutils%40gnu.org/msg53802.html).

## Limits and handoff

The planner reviews and publishes this card. The app type check resolves the UI-owned contract.ts, so integrate that file with the backend. The initial Vitest full-pack test timed out with concurrent compilation. The rerun opened the same tested pack once for the query cases and passed. The first packaging attempt compiled the command crate before the UI contract shapes were aligned and then compiled the shell after the change, producing unresolved imports. The build above used consistent sources and passed. No paid calls, LLM calls, installation, desktop launch, or Git commands were part of this card. Playwright stopped its preview server. Before UI2 landed, the named-pack suite passed 40 of 43 real browser checks. Name search and both keyboard journeys failed because the start screen labelled matched rows by UNII. The Solifenacin browser smoke test stopped at a missing case link. A type check taken during the route edit showed seven errors. The integrated UI cleared all three issues. [UI2 receipt](MW-G2-UI2.md).
