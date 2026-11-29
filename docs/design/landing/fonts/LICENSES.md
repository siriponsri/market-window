# Bundled fonts

Both families are licensed under the SIL Open Font License 1.1 (https://openfontlicense.org), with the licence texts beside the files (`OFL-SourceSans3.txt`, `OFL-NotoSansThai.txt`). They are the same files the app bundles, copied from `app/src/assets/fonts/` without change (variable weight, Latin and Thai subsets). They are served locally; the page loads nothing from a CDN at runtime.

| Family | File | Use |
|---|---|---|
| Source Sans 3 (variable weight, Latin) | `source-sans-3-latin-wght-normal.woff2` | All Latin text, headlines and numbers |
| Noto Sans Thai (variable weight, Thai) | `noto-sans-thai-thai-wght-normal.woff2` | All Thai text, taking over by `unicode-range` |

Revision 3 used Source Serif 4, Noto Serif Thai and Sarabun. They were removed in revision 4 (see section 12 of `docs/design/LANDING-STUDY.md`).
