# MW-F5: Windows installer

Dates: first build 25 December 2026, current build 26 December 2026. Status: PASS on this PC.

## Result

| Item | Value |
|---|---|
| File | `Market Window_0.1.0_x64-setup.exe`, 3,416,061 bytes, kept locally in `local-data/release/` |
| SHA-256 | `0807ad1e3b76e6d6219aa6e4a2682e24b80e21dd55d4966ec75c97735a8bfc6a` |
| Code | `2697029`. Earlier builds are replaced. |
| Type | NSIS, per user, not signed |
| Toolchain | Rust stable `x86_64-pc-windows-msvc`, Visual Studio Build Tools |
| Contents | The app pages, the forecast pack, the historical replay and the prepared evidence `28410e34…` |

Build command, from the repository root:

```powershell
pwsh -NoProfile -File app/scripts/build-windows.ps1 -Pack <named pack> -Scratch <folder on the same drive>
```

## Faults found and fixed

1. The app read the prepared evidence only from `MW_G3_DIR`. An installed copy would have had none. The installer now carries it (`45a08d5`).
2. The first installer opened a folder listing of the build PC instead of the app. The script passed `C:/...` as the page folder and Tauri read it as a URL, so no page was packed. The script now passes a relative path, and it stops if a page script is missing from the program file.

## Checks of the current build

- Silent install into a test folder: exit 0. The start page, the case overview and six evidence pages of dolutegravir opened with their rows and no console error.
- The portfolio report names the drug release `track-a-20261127`.
- Checked on the build before (`2937b8a`), which differs only in that name: a review and two document forms saved on the desktop were exported, opened on the web version of the same release, and showed the reviewer's name. A review made on the web was imported on the desktop and showed as verified.
- An earlier build (`7cd1ff7`) was also checked without the test tool in between: "Save file" writes the `.mwpack` file to Downloads, and "Print or save PDF" opens the Windows print preview. The changes after it touched only dates and that name.
- Silent uninstall removed the program and its Windows entry.

## Checks of the first build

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
