# Market Window export specimens

These ten tagged A4 PDFs use the same fictional company and product. Each hand-off PDF holds three separate one-page drafts in the order DIP, Thai FDA, and patent counsel. These variants illustrate routing and sender controls. Use the recipient’s actual procedure and a user-approved version for any real communication. The reports contain no real company sales, registry results, registered benchmark rates or legal conclusions.

| Specimen | Thai | English |
|---|---|---|
| Digital Product Dossier | [PDF](pdf/dossier.th.pdf), [editable HTML](html/dossier.th.html) | [PDF](pdf/dossier.en.pdf), [editable HTML](html/dossier.en.html) |
| FTO evidence pack and checklist | [PDF](pdf/fto.th.pdf), [editable HTML](html/fto.th.html) | [PDF](pdf/fto.en.pdf), [editable HTML](html/fto.en.html) |
| Hand-off draft letters | [PDF](pdf/letter.th.pdf), [editable HTML](html/letter.th.html) | [PDF](pdf/letter.en.pdf), [editable HTML](html/letter.en.html) |
| Product Investment Proposal | [PDF](pdf/investment.th.pdf), [editable HTML](html/investment.th.html) | [PDF](pdf/investment.en.pdf), [editable HTML](html/investment.en.html) |
| Portfolio screening report | [PDF](pdf/portfolio.th.pdf), [editable HTML](html/portfolio.th.html) | [PDF](pdf/portfolio.en.pdf), [editable HTML](html/portfolio.en.html) |

## Edit and render

Edit the locale-specific HTML fragment in [templates](templates/), or open a complete specimen in [html](html/). The fragments use the shared [document shell](templates/document.html) and [print stylesheet](print.css). The [synthetic case record](data/sample.json) carries the shared evidence. The renderer injects the SHA-256 of the exact case file bytes. Static body copy serves this design study. Change the fixture and both language editions together when testing a new example. Production export will need structured rendering and field-level validation.

Run from this directory with Playwright 1.60.0, PyMuPDF 1.27.2.3 and pypdf 6.14.0 in a Python environment. Set the two variables to an installed Chromium executable and a scratch folder. Chrome 158.0.8127.37 was used for the study. When using a Playwright-installed Chromium, omit the executable option.

```powershell
python render.py --chrome $chromiumExe --scratch $scratchDir
python lint/check.py "$scratchDir/render.json" --raster-dir "$scratchDir/audit" --output "$scratchDir/lint.json"
```

The linter exits nonzero on any fixture rule or MuPDF parity failure. Add `--strict` to make independent pypdf parity a gate. Read the [validation record](VALIDATION.md) for machine results and visual observations. PDF bytes can change across renders because Chromium writes creation metadata. The record hashes the delivered files.

## Font sources

The bundled font software is unmodified Google Fonts Sarabun, pinned to revision `e774067705989f0bcb5e32eb0e8f76c24d679f92`. [Upstream source and files](https://github.com/google/fonts/tree/e774067705989f0bcb5e32eb0e8f76c24d679f92/ofl/sarabun), [bundled SIL OFL 1.1 terms](fonts/OFL.txt).

| File | SHA-256 |
|---|---|
| [Sarabun Regular](fonts/Sarabun-Regular.ttf) | `226d4f368fbc0457990ddef2692679badfd2c1a4e89e5ac4d43c10ba7743b2f1` |
| [Sarabun Bold](fonts/Sarabun-Bold.ttf) | `d38308ca27d067b9a1b79006337c1f9a66c29aa016d96a9d88d3801da7fa83b9` |
| [OFL text](fonts/OFL.txt) | `b26cae1321380296ba8311b632a397d5eac11b47197f9d0aa0b9310f1531ad60` |

The fixture, specimen text, layouts and graphic are original to this study. Agency materials are referenced by link. The font licence covers embedding and bundled redistribution subject to its terms.

