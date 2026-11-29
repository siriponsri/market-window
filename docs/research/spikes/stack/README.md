# Windows desktop stack spikes

These are release-build fixtures for MW-STACK. Tauri and Electron share `web/`. Slint renders the same text, editable field and bars with winit and the software renderer. See [PROTOCOL.md](PROTOCOL.md) and the [stack study](../../TECH-STACK.md). Copy this source directory to an empty scratch directory before building.

Use a dedicated, unlocked Windows x64 desktop or VM. The original build used Rust and Cargo 1.100.1 GNU, MinGW-w64 GCC 16.2.0 UCRT, Node 24.19.0, npm 12.1.0, WebView2 158.0.4370.45 and NSIS 3.13. Put the Rust and MinGW executables on the process PATH. Slint and Electron use the NSIS executable cached by the Tauri CLI after bundling. Give `-Nsis` to `package-windows.ps1` when using another equivalent installation. Use PowerShell 7 and Python 3.12 with Pillow 12.3.0 and psutil 7.2.2.

```powershell
py -3.12 setup-icon.py

Push-Location tauri
npm.cmd ci --no-audit --no-fund
npm.cmd run build
Pop-Location

Push-Location slint
cargo build --release --locked
Pop-Location

Push-Location electron
npm.cmd ci --no-audit --no-fund
npm.cmd exec -- electron --version
Pop-Location

.\package-windows.ps1 -Candidate tauri
.\package-windows.ps1 -Candidate slint
.\package-windows.ps1 -Candidate electron

py -3.12 measure.py
py -3.12 thai-input.py tauri
py -3.12 thai-input.py slint
py -3.12 thai-input.py electron
```

Check each command before continuing. `setup-icon.py` generates the local compile-time icon. The three per-user installers run silently into `out/installed/`. For a new run use a fresh scratch copy or uninstall the existing spikes from their respective install directories. Keep the spikes naturally visible on a dedicated desktop during measurement. The script targets five successful launches per candidate and logs individual outcomes in `out/`. The keyboard check requires the US English and Thai Kedmanee layouts and sends keystrokes only when the spike is focused. Inspect the three `*-thai.png` images for the word กุ้ง in the input, the complete heading with combining marks and three bars. Leave generated files in scratch.

Direct dependencies are pinned in lockfiles. Tauri runtime, build and CLI are MIT or Apache-2.0. Slint is GPL-3.0-only, royalty-free under its attribution terms, or commercial. Electron is MIT, with its distribution's Chromium and other notices. NSIS uses the zlib/libpng licence with separate notices for some components. Pillow uses the HPND licence and psutil uses BSD-3-Clause. Leelawadee UI is supplied by Windows. [Tauri](https://github.com/tauri-apps/tauri); [Slint terms](https://slint.dev/terms-and-conditions); [Electron licence](https://github.com/electron/electron/blob/main/LICENSE); [NSIS licence](https://nsis.sourceforge.io/License)
