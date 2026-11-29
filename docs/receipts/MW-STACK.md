# MW-STACK receipt

29 November 2026; **COMPLETE FOR PLANNER REVIEW**

## Decision

Recommend Tauri v2 and the shared static TypeScript frontend. Add Svelte 5 incrementally for screens that benefit from components. Use Rust for the local shell, OS credentials and verified offline data. Preserve registered forecast bytes and the Python/Playwright export reference. Keep TypeScript MCP on stdio and Workers and add A2A as a peer service. The full comparison and migration plan are in [TECH-STACK.md](../research/TECH-STACK.md).

## Evidence

- **PASS** for release build and per-user NSIS installation of all three Windows x64 fixtures. Application source, lockfiles, method and reproduction steps are in [spikes/stack](../research/spikes/stack/README.md).
- **PASS** for download and installed file size. **PARTIAL** for startup and idle memory. Four Tauri and three Slint samples survived the final interleaved attempt. Electron has one standalone diagnostic sample. See [raw observations](#raw-observations).
- **PASS** for the Thai visual smoke and direct Windows Kedmanee text entry in all three apps. Each showed the test sentence, all three bars and the typed word “กุ้ง” with its marks.
- **NOT_RUN** for macOS on both CPU architectures, product workload, OS signing, updater, keychain, full IME composition, assistive technology, PDF export and MCP/A2A interoperability. Those are release gates. The packaging and macOS entries in the study cite external evidence.
- Package downloads and builds were open-source and user-level. The run incurred no paid API, rented infrastructure or admin-rights install. The public paths contain only source, lockfiles and documentation.

## Raw observations

All bytes are exact. Cycles 1–4 refer to the last interleaved attempt. The Electron standalone row uses the same visible chart marker and 10-second sample; the earlier diagnostic did not have the interleaved ordering.

| Candidate | Cycle | Startup ms | Idle working-set bytes | Idle private-commit bytes |
| --- | ---: | ---: | ---: | ---: |
| Tauri 2.12.7 | 1 | 635.60 | 351,531,008 | 145,489,920 |
| Tauri 2.12.7 | 2 | 568.33 | 351,772,672 | 149,155,840 |
| Tauri 2.12.7 | 3 | 466.83 | 350,097,408 | 146,944,000 |
| Tauri 2.12.7 | 4 | 509.78 | 350,482,432 | 147,288,064 |
| Slint 1.19.1 | 1 | 265.68 | 21,569,536 | 5,054,464 |
| Slint 1.19.1 | 2 | 276.03 | 21,594,112 | 5,120,000 |
| Slint 1.19.1 | 3 | 301.27 | 21,520,384 | 5,062,656 |
| Electron 45.5.0 | standalone | 342.29 | 307,363,840 | 151,474,176 |

| Installer | Download bytes | Installed file bytes | SHA-256 |
| --- | ---: | ---: | --- |
| Tauri 2.12.7 | 1,201,802 | 3,460,254 | `c470c1909ba99be63e6aad1796faf4ca60baf6e0f5ffa0d088245e6d04e038a0` |
| Slint 1.19.1 | 3,861,421 | 8,779,537 | `946a749487236e9729d546b3614fb03b23d28cb0f35b6f3100d24d907c0089dc` |
| Electron 45.5.0 | 116,029,826 | 374,759,853 | `376c26ed16ad382ae684b9739a84965d0e57cd7f2bf5561c247e71203a243295` |

The observed idle process trees had seven processes for Tauri (one host and six WebView2 processes), one for Slint and four for the Electron diagnostic. Shared system runtime and profile disk costs are excluded.

## Method and deviations

Use the [frozen Windows spike protocol](../research/spikes/stack/PROTOCOL.md). Both Rust builds used `opt-level = "s"`, one codegen unit, LTO and stripped output. The GNU Tauri linker reported multiple non-default resource manifests. Slint compiled with a DSL edition deprecation warning. Both installers completed and the programs rendered.

Electron's first version probe passed an unsupported `--no-sandbox` flag to its CLI wrapper. Its first keyboard probe started before NSIS released the extracted executable and hit WinError 32. The installer completed, and the keyboard check passed on retry.

The first interleaved attempt recorded Tauri at 499.39 ms and 338,894,848 working-set bytes. It then timed out waiting for Slint's chart with Slint still running. The first Slint keyboard probe also encountered a foreground restriction and subsequently passed. A second attempt promoted each window above other windows without activation. It measured Tauri and Slint before stopping at an Electron chart timeout. The final attempt preserved that ordering method, requested a normal close before forced cleanup and retained samples after timeouts. Two Electron windows stayed alive without a visible marker. A third Electron launch ended during the shutdown sequence. Display occlusion was observed. The run stopped at the planner's direction because the owner was using the desktop. No apps were relaunched after that direction. The process check found zero remaining spike processes or scoped WebView2 helpers. The delivered benchmark harness leaves window order alone and omits screen captures. The delivered input harness checks visibility and focus before sending keys. These handoff changes passed syntax checks. The final harness was not re-run on the shared desktop.

## Build inputs

- Rust and Cargo 1.100.1, x86_64 Windows GNU, and WinLibs MinGW-w64 16.2.0 UCRT. Tauri 2.12.7, Tauri build 2.7.6, Wry 0.57.4 and npm CLI 2.13.0 use MIT or Apache-2.0 terms. WebView2 158.0.4370.45 was present as a shared Windows runtime.
- Slint 1.19.1, winit 0.30.13, Parley and HarfRust 0.12.0. Slint offers GPL-3.0-only, royalty-free terms with attribution, or a commercial licence. Local Slint binaries stayed in scratch. [Slint terms](https://slint.dev/terms-and-conditions)
- Electron 45.5.0 (Chromium 156.0.8078.109, Node 24.22.3) uses MIT terms and distribution notices for Chromium and other bundled dependencies. Node 24.19.0 and npm 12.1.0 installed locked build packages. [Electron licence](https://github.com/electron/electron/blob/main/LICENSE)
- NSIS 3.13 uses zlib/libpng terms with component-specific notices, including CPL 1.0 for its LZMA module. Tauri fetched and hash-checked its NSIS 3.13 package and Tauri NSIS plug-in 0.6.1 (MIT or Apache-2.0). Python 3.12.10, Pillow 12.3.0 and psutil 7.2.2 ran the measurement. Windows provided the Leelawadee UI font. [NSIS terms](https://nsis.sourceforge.io/License); [Tauri NSIS plug-in source](https://github.com/tauri-apps/nsis-tauri-utils)
- Dependency versions, upstream checksums and npm integrity strings are in the published-source lockfiles. No generated dependency directories or installer binaries are included.

## Handoff

The planner owns review and publication. Next, qualify the existing reader on Tauri WebView2 and WKWebView with the same public dossier slice, Thai input and PDF fixtures, and decide the signing envelope before public download. Keep unsigned packages for internal validation. Record actual product startup, disk, RAM and accessibility on supported Windows and both Mac architectures.
