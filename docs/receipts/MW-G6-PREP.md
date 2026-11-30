# MW-G6-PREP receipt

30 November 2026. **PASS FOR PLANNER REVIEW.** The ten preparation drafts pass both forced veraPDF profiles, two extraction paths, lint and a byte-for-byte repeat render. G6 release depends on G3 and G4, manual accessibility and app acceptance.

## Renderer preflight

Reused the study's portable Java and veraPDF. A one-page Typst 0.15.1 probe passed forced `2u` and `ua1` with exit 0 in each run. Its Thai extraction changed characters in both MuPDF and pypdf. WeasyPrint 69.0 extracted Thai correctly after decomposing sara am at the rendering boundary. The first English/Thai WeasyPrint batch produced ten PDFs and passed both forced veraPDF profiles. The internal audit detected missing PDF-level span language on all five Thai editions. The next batch adds language to tagged text spans and limits font selection to the embedded project families.

## Implementation checkpoint

- [Renderer and instructions](../../documents/README.md) cover the named Track A release, the archived default historical dossier, three single-recipient letter routes and sealed synthetic inputs. The review queue uses all 130 selected rows and carries exact slot and identity locators.
- [G6 plan](../plan/G6-PLAN.md) assigns the production integration and app entry points after G3 and G4. The manual accessibility checklist remains **NOT_RUN**.
- Thai wording added for all five document types, source and control labels, notices, and letter routes requires native Thai editorial review before release.

## Toolchain and inputs

| Pin | Licence and exact SHA-256 |
|---|---|
| WeasyPrint 69.0, Windows standalone | BSD-3-Clause for WeasyPrint. [Pinned release archive](https://github.com/Kozea/WeasyPrint/releases/tag/v69.0) `330101ff3ea50ebde4abf805283b6d703d5f3d71c77c983db94357ec4524a3ef`, checked against the release asset digest. Executable `f9bc7d33fca891929aeeedcdf3a553fb1a26a7a45d9ee868fe6ec13dd10c514e`. Installed under `_scratch/g6/tools`. |
| veraPDF Greenfield CLI 1.30.4 | GPL-3.0 or MPL-2.0 or later. Reused study archive `04415ef3f149526a3048b9889723e81320ddf013bd891bcc7f0f297f3eadcc23` and its portable install. Forced flavours `2u` and `ua1`. |
| Azul Zulu JRE 21.0.13.1 Windows x64 | GPL-2.0 with Classpath Exception. Reused study archive `888995f738298e22c34c3e4bf72230573360e4b63a19455ec76c0bf59235a972` and portable install. |
| Python 3.12.10, pypdf 6.14.0, fontTools 4.67.0, Brotli 1.2.1 | Existing PSF-2.0, BSD-3-Clause, MIT and MIT tools respectively. |
| PyMuPDF and MuPDF 1.27.2.3, pytest 8.4.2 | Existing AGPL-3.0/commercial and MIT tools respectively. |
| Source Sans 3 Latin variable WOFF2 | SIL OFL 1.1. [Licence](../../app/src/assets/fonts/OFL-SourceSans3.txt). Font `19143dca075972bc84e3fd9eab7416dd40cc565dccb2435a044bdfabe060c7d5`. Licence bytes `1efbdc9cb2d98aaa844574b5123f8d5233532c214ba259e1536e1d5702d058a1`. |
| Noto Sans Thai Thai variable WOFF2 | SIL OFL 1.1. [Licence](../../app/src/assets/fonts/OFL-NotoSansThai.txt). Font `1f5a173641bbcb3ca4fb0a986858b6b07f8cd5dd2ed61236b40548c7a3c7292f`. Licence bytes `5bb185d8ce87d93bfa09be7db0e3104d20e1543821dc5bd3674436a647240711`. |
| G2 named Track A | Public release `track-a-20261127`, version 1.1.0. Manifest `1d805449d78fb10eef478d269bd50ec0b5f73ef38f02df88fc769b11fc1f688a`. Cutoff 2026-11-27. [Rebuild and rights](../../data-pack/VERIFY.md#rebuild-the-named-track-a-edition). |
| G3 A and Thai seed inputs | G3 registrar `5b8b6d324d81c23323f010cb0b0bb64d880d28da0c7929e3f40a7bc0c69eccf4`. Thai manifest `dccf4c39ad19e602ecd7232ee41a8d7af0d51c7945979fcd45cfdfe9d59616fa`. Exact selected member digests are in the run manifest. |

The PDF/A-2u base supplies Unicode-backed archival text and an ICC output intent. The evidence manifest travels as a separate file. PDF/UA-1 uses the same PDF 1.7 bytes, with an XMP extension and explicit language tags. The release date `2026-11-28T00:00:00Z` fixes creation and modification metadata for this batch. The font-isolation warning occurs before WeasyPrint loads the embedded faces. The font audit checks the actual families and subset streams in every final PDF.

## Failures caught during preparation

- The preliminary WeasyPrint XMP CLI fragment landed outside the generated RDF node. Forced PDF/A-2u passed, PDF/UA-1 failed. The finisher now inserts its identification and extension declaration within the generated RDF graph.
- The initial full batch passed both profiles. The separate language audit failed 5/10 Thai editions because the renderer emitted no language on text spans. The finisher now marks the actual bilingual text runs. The controlled font configuration removed Tahoma fallback for Thai punctuation and digits.
- The next two independent renders both returned 0. Both forced veraPDF profiles again returned 0 with 10/10, but the build's test suite had 25 pass and 2 fail. The Thai FTO title crossed the right body grid and the four table-bearing documents inherited object-address-based header IDs. Shortened the Thai title and canonicalized the table header IDs, ID tree and cell references, then recomputed the trailer IDs. A diagnostic rewrite of the earlier investment and portfolio pairs made all 4/4 pairs byte-identical.
- The first smoke test returned 1 with 15 pass and 1 fail because it compared the underlying Thai FDA name before sara am decomposition. The test now uses the exact rendering-boundary representation of that name.

## Final run

The commands ran from the Market Window repository root. The reused study Python dependencies were loaded from the separate scratch install. All generated working files were confined to the G6 scratch root.

```powershell
$g = (Resolve-Path '../_scratch/g6').Path
$pack = (Resolve-Path '../_scratch/mw-g2-data/track-a-v1-named').Path
$weasy = "$g/tools/weasyprint-69.0/dist/weasyprint.exe"
$vera = '../_scratch/mw-docs2/validator/verapdf.bat'
$env:JAVACMD = (Resolve-Path '../_scratch/mw-docs2/java/*/bin/java.exe').Path
$env:PYTHONDONTWRITEBYTECODE = '1'
$env:PYTHONPATH = (Resolve-Path '../_scratch/mw-docs/deps').Path
$env:PYTHONIOENCODING = 'utf-8'
$env:TEMP = "$g/temp"
$env:TMP = $env:TEMP
python documents/render.py --pack $pack --weasy $weasy --out "$g/run-e"
python documents/audit.py --pack $pack --out "$g/run-e" --verapdf $vera --raster-dir "$g/rasters-e"
python documents/render.py --pack $pack --weasy $weasy --out "$g/run-f" --jobs 2
$env:MW_G6_PACK = $pack
$env:MW_G6_RENDERED = "$g/run-e"
$env:MW_G6_REPEATED = "$g/run-f"
python -m pytest documents/tests -q -p no:cacheprovider --basetemp "$g/pytest-g6"
```

| Command | Pass / fail | Raw exit |
|---|---:|---:|
| Initial final render, 3 workers | 10 / 0 | 0 |
| Repeat final render, 2 workers and a different output directory | 10 / 0 | 0 |
| Audit, both independent extraction paths and lint | 10 / 0 | 0 |
| Audit subprocess, veraPDF `--format xml --flavour 2u` | 10 / 0 | 0 |
| Audit subprocess, veraPDF `--format xml --flavour ua1` | 10 / 0 | 0 |
| pytest | 27 / 0 (0 skipped) | 0 |

The archived raw reports are `../_scratch/g6/run-e/verapdf-2u.xml` and `../_scratch/g6/run-e/verapdf-ua1.xml`, with corresponding stderr files and `audit.json`. Independent rerender bytes matched for all PDFs and the manifest. Manifest SHA-256 was `7b7711d9c918cc3f918313fcdea0614b23a461638cf635827dc03f7c37c67b5c` in both runs. The ten review PDFs total 859,728 bytes and were copied to the git-ignored `documents/out/` with the manifest. All 10 copy digests and the manifest digest were rechecked. Editable source editions are alongside the measured PDFs in `../_scratch/g6/run-e/`.

| Edition | Pages | Bytes | PDF/A-2u | PDF/UA-1 | Extraction and lint | SHA-256 |
|---|---:|---:|---|---|---|---|
| dossier.en.pdf | 1 | 27104 | PASS | PASS | PASS | `43894eee7c70d9a2d4fa210369847f4388da2f893caa1a993c6a1765b9c29339` |
| dossier.th.pdf | 1 | 40872 | PASS | PASS | PASS | `bacd5c817b1cc322955a355911e4a57d85e370e61200db26f1f63455f5f8a7e7` |
| fto.en.pdf | 1 | 24471 | PASS | PASS | PASS | `fbf3c06c59a309cbf057225df1f3f0a6577243c2c514c894e44c4731db923adc` |
| fto.th.pdf | 1 | 37898 | PASS | PASS | PASS | `307b3add059d8ef864bb3d5fd7548ffcb0c7c559a2275f12978770bb475bcaac` |
| investment.en.pdf | 2 | 53587 | PASS | PASS | PASS | `76bb1fc929ac7f69325b2d198cbc0562f2287f541c3a38945fd382f85a695798` |
| investment.th.pdf | 2 | 74325 | PASS | PASS | PASS | `966e67d4f02440b61d15705b6db82328a012c51467d71ccecc28be4b863d065a` |
| letter.en.pdf | 1 | 24804 | PASS | PASS | PASS | `20ba0a98d29a99cab8f3ac6154a11cfbb39602cb09109fe62538d028c4f73ea4` |
| letter.th.pdf | 1 | 37743 | PASS | PASS | PASS | `9acab9c7ef02be47939da6b6ce69fca8f2c8fe7478b5361b3132fb0f4e63aef6` |
| portfolio.en.pdf | 5 | 221771 | PASS | PASS | PASS | `8b9a0a1333aa10f41dfc6f4936f4252b8cb3e3527e394a7937bfad95a1b4b0b6` |
| portfolio.th.pdf | 7 | 317153 | PASS | PASS | PASS | `03f309e03efeac85cd1c397bcb0ab1a604fc3afbec9a4a0bb731a10420c6eb00` |

Both extractors recovered the expected text and values in all ten files after Unicode compatibility and layout-whitespace normalization. The 130 selected rows appeared once per portfolio edition, in queue order, with headers on 5/5 English pages and 7/7 Thai pages. Tagged cell references resolve to stable header IDs. The checks cover A4 bounds, title, language, approved subset fonts, reading sequence, footer, figure alt, prescribed FTO notice and restricted wording. The 22 final page rasters were compared with the reviewed contact sheets. Twenty-one were pixel-identical to the previously reviewed pages and the corrected Thai FTO page was inspected at 144 dpi. No clipped Thai text was observed. The Thai investment input table continued across pages with a repeated header.

## Additional G2 and 12-month fixtures

```powershell
$history = 'data-pack/fixtures/historical-replay-v1/default'
python documents/render.py --pack $history --weasy $weasy --out "$g/replay-verified" --kind dossier --drug U:U188XYD42P
python documents/audit.py --pack $history --out "$g/replay-verified" --verapdf $vera
python documents/render.py --pack $pack --weasy $weasy --out "$g/portfolio-12-verified" --kind portfolio --horizon 12
python documents/audit.py --pack $pack --out "$g/portfolio-12-verified" --verapdf $vera
```

Both pairs returned 0 on render, audit, `2u` and `ua1` with 2 pass and 0 fail per command. Both moxifloxacin replay PDFs contain the known archive citation. MuPDF and pypdf confirmed that the later ANDA locator `077437`, later date `2014-02-18`, classification `false_alarm` and an M3 estimate were absent (raw exit 0, 2/2). The 12-month portfolio checks reconciled 130 rows and repeated headers on 5 English and 7 Thai table pages. Both supplementary fixture outputs and their raw reports are under `../_scratch/g6/`.

## Release limitations and ownership

- **NOT_RUN.** Screen-reader and keyboard workflows, physical print, native Thai wording review, recipient acceptance, signer and post-signing checks.
- **NOT_RUN.** G3 live module content and G4 draft/verification content. The draft marks missing records explicitly. G3A scenario calculations and Thai fictional company/presentation seed inputs were exercised. DIP and Thai FDA routes were checked through their HTML. The primary ten-PDF suite uses the counsel route.
- **NOT_RUN.** App entry points, top-ten screen/PDF comparisons, app-side explicit reveal, local confidential inputs and attachment handling. Release fixtures and the manual checklist are in [G6-PLAN](../plan/G6-PLAN.md).

This card wrote [the production renderer, content model, print assets, audit and tests](../../documents/README.md), the G6 plan and this receipt. The study and app code were read-only. No LLM call, paid API, GUI viewer or network render was used. The planner owns publication.

**Next action.** Opus reruns the preparation gate and reviews the ten draft PDFs against the receipt.
