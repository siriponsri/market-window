# MW-DOCS2 validation record

29 November 2026. Windows, headless Chromium 158.0.8127.37 via Playwright 1.60.0, MuPDF 1.27.2.3 via PyMuPDF, and pypdf 6.14.0. Scope is the frozen design specimens.

## File and text checks

The [linter](lint/check.py) ran on all ten exports and returned 0 in default mode. Checks cover A4, page count, title, document language, tags, embedded Sarabun, page bounds, visible document fields, scope notice, fictional identifiers, vacant signer fields, dated figure source and the size cap. Exact text parity compares each printed page to the corresponding Chromium HTML text, ignoring whitespace after NFC normalisation and separately requiring the ID, revision and correct page footer.

All 22 pages matched in MuPDF. All 11 English pages matched in pypdf. All 11 Thai pages had pypdf differences including null replacements for tone or vowel marks and the decomposed representation of sara am. For example, a Thai DIP letter occurrence of the mai ek mark is a null in pypdf while its visual mark and MuPDF text are present. The table counts nulls and gives the exact parity result independently.

| Specimen | Pages | Bytes | Lint | MuPDF parity | pypdf parity (nulls per page) | PDF/A-2u | PDF/UA-1 |
|---|---:|---:|---|---|---|---|---|
| [dossier.en](pdf/dossier.en.pdf) | 2 | 42,458 | PASS | PASS | PASS | FAIL | FAIL |
| [dossier.th](pdf/dossier.th.pdf) | 2 | 55,972 | PASS | PASS | FAIL (18, 16) | FAIL | FAIL |
| [fto.en](pdf/fto.en.pdf) | 2 | 47,489 | PASS | PASS | PASS | FAIL | FAIL |
| [fto.th](pdf/fto.th.pdf) | 2 | 61,576 | PASS | PASS | FAIL (22, 22) | FAIL | FAIL |
| [investment.en](pdf/investment.en.pdf) | 2 | 45,657 | PASS | PASS | PASS | FAIL | FAIL |
| [investment.th](pdf/investment.th.pdf) | 2 | 58,606 | PASS | PASS | FAIL (21, 23) | FAIL | FAIL |
| [letter.en](pdf/letter.en.pdf) | 3 | 51,096 | PASS | PASS | PASS | FAIL | FAIL |
| [letter.th](pdf/letter.th.pdf) | 3 | 68,350 | PASS | PASS | FAIL (26, 29, 26) | FAIL | FAIL |
| [portfolio.en](pdf/portfolio.en.pdf) | 2 | 44,227 | PASS | PASS | PASS | FAIL | FAIL |
| [portfolio.th](pdf/portfolio.th.pdf) | 2 | 55,594 | PASS | PASS | FAIL (13, 7) | FAIL | FAIL |

## PDF SHA-256

| File | SHA-256 |
|---|---|
| dossier.en.pdf | `45c3035c324507b2b181d82515ab83895077f39de7c02de29f0afb5438849e91` |
| dossier.th.pdf | `3197adfb9aee0072b33f8167115fad1d70f0cb62ac7f8914a8c1a8757ef18da9` |
| fto.en.pdf | `cd8a79109195833a3e2c01d5b79ec00100b3abb8ac39ea6597a1d1b4ed46281b` |
| fto.th.pdf | `aff793839c55b4e7ea6656f43575f028e59b5b97e845663d8210fdb110c20d89` |
| investment.en.pdf | `c33c9efac0d595240bca6d347cdec10f9352931f45c18b28041c2d0a76d817cd` |
| investment.th.pdf | `b0e665ed1b9b8d0e2ae4d0e078ae0ab15a195ebeca76ce246d681581b1898589` |
| letter.en.pdf | `c01699a8a1fa18add845f087c754cf5da5425f163f19fbe41f58449c606fa452` |
| letter.th.pdf | `e623cdda74c4eafeb419bd9765f40e7351c506f30e93b0db0d7f1e48e8f1d99f` |
| portfolio.en.pdf | `18324b087e67637d1e5e7b9588970838f9b574e7594207974485f5ade9032aef` |
| portfolio.th.pdf | `8c3389653b08e82081b837c267b97126419d5630fc4bcf03f31a420806799669` |

## Page inspection

Digital print-size inspection used 144 dpi A4 rasters, two raster pixels per PDF point. All 22 final page images were reviewed. Eleven images had byte-identical rasters to reviewed pages from the preceding pass and eleven changed pages were reviewed again. No overflow, missing glyphs, clipped accents, overlap or unplanned page breaks were visible in the final rasters. Native Thai break points still divide some compounds across adjacent lines, for example พอ / ลิเมอร์ in a narrow checklist cell. The fictional drug name, selected short units, years and letter document IDs stay together.

| Specimen | Pages reviewed per edition | Checks |
|---|---|---|
| Dossier | 1 and 2 | Cover controls, product identity and dosage, continuous 1–4 numbering, owner table and hash fit |
| FTO pack | 1 and 2 | Query/status columns, readable claim mapping and checklist, Thai-English query, blank live-status outcome and revision table |
| Hand-off letters | 1–3 | DIP, Thai FDA and counsel variants each fit one page. Blank signature line, enclosure references, date, Thai drug name and draft controls are visible. |
| Investment proposal | 1 and 2 | Budget request, options, numeric alignment and negative downside, milestones, signature space and sources |
| Portfolio | 1 and 2 | Bars labelled independently of colour, ties, unscored row and aligned rank table. A greyscale proof of the Thai chart established that bar values and lengths remain readable. |

The two language editions use the same product strength and territory, with 2028 matching พ.ศ. 2571 in the counsel brief. Investment scenario rows use THB 70 revenue and THB 25 contribution per pack, less THB 1,500,000 fixed cost. Recalculated values are −500,000, 500,000 and 1,500,000 THB, with break-even at 60,000 packs. Portfolio rank reconciles four eligible and one deferred of five, one review slot, and an ID-broken tie at three. No registered model rates appear in the fixtures.

## Conformance

veraPDF 1.30.4 CLI ran from a scratch install using a portable Azul Zulu JRE 21.0.13.1, with no admin rights. The forced PDF/A-2u and PDF/UA-1 runs each processed all ten files and exited 1. Both profiles failed on every file.

- PDF/A-2u flagged an absent trailer ID, the lack of XMP metadata and the DeviceRGB output-intent condition across all ten. Thai editions also failed the ToUnicode zero-value rule. The recorded rules were 6.1.3-1, 6.6.2.1-1, 6.2.4.3-2 and, for Thai, 6.2.11.7.2-2.
- PDF/UA-1 flagged unmarked content, structure role mapping and missing XMP across all ten. The validator also flagged absent alternate descriptions for annotated links in eight files, Thai ToUnicode zero values in five, and figure alternative representations in two. The recorded rules were 7.1-3, 7.1-5, 7.1-8, 7.18.1-2, 7.18.5-2, 7.21.7-2 and 7.3-1.
- Screen-reader review, physical printer output, actual agency acceptance and product runtime pagination are **NOT_RUN**. The samples show searchable tagged PDF and describe a separate conformance gate for released accessible or archival editions.

| Scratch tool | Distribution and SHA-256 |
|---|---|
| veraPDF Greenfield 1.30.4 | [Release installer](https://software.verapdf.org/releases/verapdf-gf-installer.zip), GPL v3 or MPL v2 or later as reported by the CLI. `04415ef3f149526a3048b9889723e81320ddf013bd891bcc7f0f297f3eadcc23`. |
| Zulu JRE 21.0.13.1 | [Windows x64 archive](https://cdn.azul.com/zulu/bin/zulu21.54.201-ca-jre21.0.13.1-win_x64.zip), OpenJDK distribution under GPL v2 with Classpath Exception. `888995f738298e22c34c3e4bf72230573360e4b63a19455ec76c0bf59235a972`. |

Both archives stayed in scratch. Digests record the bytes used. See the [veraPDF CLI documentation](https://docs.verapdf.org/cli/validation/) for explicit profile validation.

