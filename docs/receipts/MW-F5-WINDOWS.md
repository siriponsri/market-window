# MW-F5: Windows installer

Date: 25 December 2026. Status: PASS on this PC.

## Result

| Item | Value |
|---|---|
| File | `Market Window_0.1.0_x64-setup.exe`, 3,359,274 bytes, kept locally in `local-data/release/` |
| SHA-256 | `3932038dc44e4dde5b099b5faaee06b6acb9bdaa04bfc647fe8a233a1bfaf044` |
| Type | NSIS, per user, not signed |
| Toolchain | Rust stable `x86_64-pc-windows-msvc`, Visual Studio Build Tools |
| Contents | The app pages, the forecast pack, the historical replay and the prepared evidence `bf855d72…` |

Build command, from the repository root:

```powershell
pwsh -NoProfile -File app/scripts/build-windows.ps1 -Pack <named pack> -Scratch <folder on the same drive>
```

## Faults found and fixed

1. The app read the prepared evidence only from `MW_G3_DIR`. An installed copy would have had none. The installer now carries it (`45a08d5`).
2. The first installer opened a folder listing of the build PC instead of the app. The script passed `C:/...` as the page folder and Tauri read it as a URL, so no page was packed. The script now passes a relative path, and it stops if a page script is missing from the program file.

## Checks

- Silent install into a test folder: exit 0. The app started without any `MW_*` setting.
- Overview and six evidence pages for semaglutide, dolutegravir, crizotinib and moxifloxacin: the text of all 28 pages was compared with the web build from the same code. No difference except the two below. No console error.
- Silent uninstall removed the program and its Windows entry.

Intended differences from the web app:

- Prepared PDFs are not in the installer. The app gives the website address instead.
- Links to registries are printed as text, because the app opens no outside page.

## Not covered

- Installation on a second, clean PC, code signing and macOS.
- Windows can show a warning at installation because the file is not signed.
- The desktop app was checked in English and light mode only. The browser suites cover Thai and dark mode on the same pages.
- The installer was built at `ce4fe63`, before the dark-mode colour fix `dded596`. The next build will include it. Until then an error message on its Monitor page is hard to read in dark mode.
