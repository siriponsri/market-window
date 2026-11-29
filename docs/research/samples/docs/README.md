# Formal export fixtures

These are fictional, one-page layout samples. The Thai letter contains an unsigned placeholder. The English page describes a fictional candidate. Use the Typst Thai PDF as a regression fixture for a known line-break and extraction failure. See the [engine decision](../../FORMAL-DOCUMENTS.md#7-rendering-engine-decision) and [receipt](../../../receipts/MW-DOCS.md) for results and limits.

| Fixture | Source | Render | Bytes | SHA-256 of the render |
|---|---|---|---:|---|
| Thai letter | [HTML](thai-letter.html) | [Chromium PDF](thai-letter-chromium.pdf) | 18,172 | `4e048396d583d45c0d2bfa282c3700f79de2fa8114bb69b19bac31ff0251647b` |
| Thai letter | [Typst](thai-letter.typ) | [Typst PDF](thai-letter-typst.pdf) | 20,339 | `05369c3f22c36cb09c8d52f48baeda5ad464d5e2e0728847a02a5a5dccf60bff` |
| English report | [HTML](english-report.html) | [Chromium PDF](english-report-chromium.pdf) | 19,973 | `92dd6bd395cedd5472cbb4ab5c85286b4a443e08ffc97781862a0cb4e3c2e675` |
| English report | [Typst](english-report.typ) | [Typst PDF](english-report-typst.pdf) | 18,295 | `e4016e27a75471135c33c0237c24225c5b938bdb863cd0439d3a71515b7f8eeb` |

## Reproduce in scratch

Copy the four source files into a scratch directory. In its `fonts/` subdirectory, place the two original Sarabun TTF files and the licence from the [pinned Google Fonts source](https://github.com/google/fonts/tree/e774067705989f0bcb5e32eb0e8f76c24d679f92/ofl/sarabun). Use the raw file downloads.

| Font file | SHA-256 |
|---|---|
| `Sarabun-Regular.ttf` | `226d4f368fbc0457990ddef2692679badfd2c1a4e89e5ac4d43c10ba7743b2f1` |
| `Sarabun-Bold.ttf` | `d38308ca27d067b9a1b79006337c1f9a66c29aa016d96a9d88d3801da7fa83b9` |
| `OFL.txt` | `b26cae1321380296ba8311b632a397d5eac11b47197f9d0aa0b9310f1531ad60` |

Sarabun is OFL 1.1. The PDFs embed subsets. OFL terms permit embedding, as well as font redistribution under the licence's conditions. No font binaries are supplied separately here. [Sarabun licence](https://github.com/google/fonts/blob/e774067705989f0bcb5e32eb0e8f76c24d679f92/ofl/sarabun/OFL.txt).

With [Typst CLI 0.15.1](https://github.com/typst/typst/releases/tag/v0.15.1) on PATH, run these from scratch.

```text
typst compile --ignore-system-fonts --font-path fonts --pdf-standard 1.7 thai-letter.typ thai-letter-typst.pdf
typst compile --ignore-system-fonts --font-path fonts --pdf-standard 1.7 english-report.typ english-report-typst.pdf
```

For Chrome, install [Playwright 1.60.0](https://pypi.org/project/playwright/1.60.0/) in an isolated Python environment. The measured run used local Chrome 158.0.8127.37. Save the following as a scratch script alongside the sources and run it with that Python environment. It reads local HTML and fonts offline.

```python
from pathlib import Path

from playwright.sync_api import sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        channel="chrome", headless=True,
        args=["--disable-gpu", "--disable-background-networking"],
    )
    print(browser.version)
    page = browser.new_page(offline=True)
    for name in ("thai-letter", "english-report"):
        page.goto(Path(f"{name}.html").resolve().as_uri(), wait_until="load")
        page.evaluate("document.fonts.ready")
        assert page.evaluate(
            "Array.from(document.fonts).every(font => font.status === 'loaded')"
        )
        page.pdf(
            path=f"{name}-chromium.pdf", prefer_css_page_size=True,
            print_background=True, tagged=True,
        )
    browser.close()
```

Compare the PDF body against the HTML body after stripping whitespace and normalising to NFC. Inspect line endings, mark positioning and the whole page at 144 dpi. Compare the exact distributed files with the hashes above. A fresh render may have different metadata and PDF bytes.
