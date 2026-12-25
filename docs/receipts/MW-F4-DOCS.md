# MW-F4-DOCS

## Inputs and implementation

Branch `product/live-1`, baseline `b180858`. Frozen app sidecar from
`git archive HEAD data-pack/g3` (exit 0), unpacked under
`local-data/documents/g3-head`. The root app pin remains
`a2a8ddda5ce6eb7c9c44e53fdc37292acbb25a9b22b9dae35377a8a5d32593cc`.
The public Track A pack is the named member
`market-window/local-data/ui-audit/mw-b1/int2-c-stage/web/pack`,
manifest `1d805449d78fb10eef478d269bd50ec0b5f73ef38f02df88fc769b11fc1f688a`.

- `documents/export/preflight.test.ts` opens the app readers and verifies JSON round trips for 651 current identities, the separate moxifloxacin acceptance case and both public queues.
- `documents/live.py` builds the public document editions. `documents/batch.py` renders the PDFs with six configurable workers and input/output hash checkpoints.
- `documents/render.py` and `documents/print.css` provide public edition rendering, repeated table headers and linked source entries.
- `documents/sources.py` lets the preparation tests use a separately pinned historical sidecar. The two trusted preparation pins are independent of the unchanged app pin checks.
- `documents/check_batch.py` records page rasterizations, sizes, digests, geometry and veraPDF results. `documents/tests/test_live.py` covers row selection, key values, naming and synthetic rejection.
- `documents/README.md` documents invocation and row selection.

Moxifloxacin is absent from the public Track A roster. Its export uses the
current G3 direct evidence routes and verifies the separate default historical
replay through the app reader. It has no current 12- or 24-month model estimate
or queue position. Pritelivir has trial data in Scientific and also has US
listings in other modules. Sutilains has no FTO or patent rows. The public
portfolio is the released 130-of-651 queue for each horizon. It has no private
CSV imports.

## Checks

- PASS. `node app/node_modules/vitest/vitest.mjs run --config documents/export/vitest.config.ts` exited 0 with all projections exported. The test compares each serialized value to the app reader object.
- PASS. `py -3.12 -m pytest documents/tests -q -p no:cacheprovider --basetemp local-data/documents/pytest-pinned` exited 0 with 31 passed using the existing pack and a frozen preparation sidecar from `0b3c47ee58a6`. Earlier attempts exited 1 because the preparation pin did not match the live checkout's sidecar. The current app export checks succeeded independently.
- PASS. The four live tests also passed after the final link-markup and portfolio source layout changes.
- The first acceptance batch exited 0 after 83.14 seconds for 26 PDFs. Its independent rebuild exited 0 and had identical index bytes. Forced PDF/A-2u passed 26/26 and PDF/UA-1 passed 13/26. veraPDF identified nested span links in the Thai editions. The final build removes that nesting and reduces the portfolio source index to one common source with a locator on each row.

## Remaining scope

The documents print selected dossier fields and preserve the complete app
projection in JSON. They do not currently have a field-by-field PDF text
assertion for every printed value, a browser comparison, or an assistive
technology sign-off. Per-source links and rights appear where supplied. Some
historical open-record references have no admitted licence in the reader
output and are identified as such. The six acceptance identities and both
portfolio horizons were selected for rendering. A complete 651-drug render
was outside this run.



## Final acceptance artifacts


PASS. Final render command exited 0, repeat exited 0, and the resume command exited 0. All 26 PDF digests matched the independent rebuild. Resume took 0.14 seconds.

PASS. `py -3.12 documents/check_batch.py local-data/documents/acceptance-final local-data/documents/review-final <verapdf.bat>` exited 0. Forced 2u and ua1 both exited 0 and passed 26/26. All 130 page images were inspected on 1200 x 1760 contact sheets made from individual 1.5x A4 rasters. No extracted word box extended off a page. Some sparse dossiers have unused space and a source continuation may have only a few records.

The batch took 103.90 seconds (4.00 wall seconds per PDF at six jobs). The independent rebuild took 98.95 seconds. The final set is 4,104,426 bytes, averaging 157,863 bytes per PDF.

The 651-drug roster has 393 FTO-eligible identities. The full output would be 2,092 PDFs including the four portfolio editions, approximately 283 MB and 2.2 to 2.4 hours at the measured six-job throughput. These are sample-based projections. Large FTO packs and parallel host load affect both estimates.

PDFs and hashes are under `local-data/documents/acceptance-final/`. Individual page PNGs, contact sheets, XML and results are under `local-data/documents/review-final/`. JSON projections are under `local-data/documents/json/`.


| PDF relative to acceptance-final | A4 pages | Bytes |
|---|---:|---:|
| `dossier/semaglutide-634de9bbcbfb-en.pdf` | 5 | 98,776 |
| `dossier/semaglutide-634de9bbcbfb-th.pdf` | 5 | 180,267 |
| `fto/semaglutide-634de9bbcbfb-en.pdf` | 16 | 326,773 |
| `fto/semaglutide-634de9bbcbfb-th.pdf` | 17 | 790,307 |
| `dossier/dolutegravir-6a380bce7251-en.pdf` | 5 | 96,048 |
| `dossier/dolutegravir-6a380bce7251-th.pdf` | 5 | 170,313 |
| `fto/dolutegravir-6a380bce7251-en.pdf` | 3 | 57,857 |
| `fto/dolutegravir-6a380bce7251-th.pdf` | 3 | 115,479 |
| `dossier/crizotinib-648fa1e6e2db-en.pdf` | 5 | 95,535 |
| `dossier/crizotinib-648fa1e6e2db-th.pdf` | 5 | 166,463 |
| `fto/crizotinib-648fa1e6e2db-en.pdf` | 3 | 54,721 |
| `fto/crizotinib-648fa1e6e2db-th.pdf` | 3 | 110,355 |
| `dossier/moxifloxacin-17e7b65f7e47-en.pdf` | 3 | 49,889 |
| `dossier/moxifloxacin-17e7b65f7e47-th.pdf` | 4 | 100,676 |
| `fto/moxifloxacin-17e7b65f7e47-en.pdf` | 2 | 47,286 |
| `fto/moxifloxacin-17e7b65f7e47-th.pdf` | 2 | 93,939 |
| `dossier/sutilains-7e744e4cb85c-en.pdf` | 4 | 52,628 |
| `dossier/sutilains-7e744e4cb85c-th.pdf` | 4 | 84,317 |
| `dossier/pritelivir-66b6b2179d43-en.pdf` | 5 | 71,974 |
| `dossier/pritelivir-66b6b2179d43-th.pdf` | 5 | 122,878 |
| `fto/pritelivir-66b6b2179d43-en.pdf` | 3 | 59,758 |
| `fto/pritelivir-66b6b2179d43-th.pdf` | 3 | 146,348 |
| `portfolio/12-months-en.pdf` | 5 | 212,079 |
| `portfolio/12-months-th.pdf` | 5 | 294,390 |
| `portfolio/24-months-en.pdf` | 5 | 211,830 |
| `portfolio/24-months-th.pdf` | 5 | 293,540 |
# F4b implementation receipt (2026-12-24)

**PARTIAL.** Bilingual per-kind tables, quarterly Medicaid joins and per-table caps, FTO claim blocks, flowing dossier modules, and compact consecutive source groups were implemented. The export under `local-data/documents/json2` was used unchanged. No commit, push, or deployment was made. The checkout moved from four to five commits ahead during the work, consistent with other work in the shared checkout; those changes were not made by this task.

Validation against `local-data/f4b/final2`:

- PASS: `py -3.12 -m pytest documents/tests -q -p no:cacheprovider --basetemp local-data/f4b/pytest4`, with `PYTHONPATH` set to the card's dependency directory and `MW_DOCS_JSON=local-data/documents/json2`: exit 0, 15 passed, 20 skipped.
- PASS: `py -3.12 documents/batch.py --json local-data/documents/json2 --out local-data/f4b/final2 --weasy <card's WeasyPrint> --acceptance --jobs 6`: exit 0, 26 PDFs in 78.11 seconds, 3.00 wall seconds per PDF at six workers. Baseline receipt: 103.90 seconds, 4.00 seconds per PDF. Concurrent host load differs, so these are throughput observations rather than isolated worker timings. WeasyPrint emitted fontconfig warnings.
- PASS: `py -3.12 documents/check_batch.py local-data/f4b/final2 local-data/f4b/review-final2 <card's veraPDF>`: exit 0, PDF/A-2u 26/26, PDF/UA-1 26/26, no out-of-page word geometry flags. Machine validation is not a substitute for manual accessibility review.
- PASS: independent `batch.py` render with `--drug U:53AXN4NNHX --out local-data/f4b/repeat --jobs 6`: exit 0, all eight output SHA-256 hashes match the corresponding final2 PDFs.
- The previous set contains 130 pages and 4,104,426 bytes; final2 contains 146 pages and 5,696,901 bytes. Per-file pages and bytes are in `local-data/f4b/review-final2/report.json`; prior figures are in the table below in this receipt. These are total document sizes, not times for individual PDFs.
- Visual review: inspected the earlier contact sheets `dossier-01`, `dossier-02`, and `fto-01`, and earlier individual crizotinib dossier page 2 and FTO page 1 in both languages, sutilains dossier page 1 in both languages. Also inspected final2 Thai crizotinib dossier page 2 and Thai sutilains dossier page 1. Earlier images showed crowded Thai headers and narrow overview columns; CSS was revised before final2. Full-page review of every requested document and page remains NOT RUN. The export has no sutilains FTO PDF because neither FTO nor patent rows exist.

Remaining gaps: source references are printed as numbered text; internal links from those references to register entries have not been implemented. Source grouping also uses URL as part of the grouping key to preserve distinct links, so consecutive entries sharing title, edition and licence but having different URLs are not combined. The Thai status and check are separate paragraphs rather than a single sentence. Some fallback kinds use field names as labels. The entire final2 visual set, reading order, and Thai word wrapping need human review before acceptance. Do not treat the result as fully accepted.

## Main review and corrections, 24 December 2026

The Main opened the acceptance PDFs page by page after F4b and corrected the renderer directly. This closes the visual gaps listed above.

| Found | Correction |
|---|---|
| Six of the 26 acceptance PDFs had no decision-support notice (dossiers without FTO rows, all portfolio PDFs). Found by the second independent audit. | Every PDF opens with the notice in its own language. |
| "nM" printed with no number where a source row had a unit and no value | The unit is printed only with its number. Empty cells in shown columns read "not reported". |
| Singapore registration numbers missing from two tables | Read from the record id (`hsa:SIN...`). |
| Thai patent lookup rows printed under the US patent columns | Own heading and columns, with a translated status. |
| Columns too narrow or too wide for their content | Width follows the content. |
| A heading alone at the foot of a page | A heading stays with the paragraph or table after it. |
| The same patent check repeated for every row | One block per patent, with the shared check stated once. |
| Source references were plain text | Each number links to its entry in the register. The register groups entries by publisher, edition and licence. |
| Registry codes with underscores, repeated values in a cell, `&&` | Printed as words, printed once, printed as a semicolon. |

### Third audit: every printed cell against its source row

Codex (GPT-6 Luna, Medium) wrote `tools/doc-audit/check_values.py`, which builds each expected table from the exported JSON without using the renderer, and reads the printed tables through the PDF structure tree. Its first run on the 26 acceptance PDFs reported FAIL with 109 mismatches. The Main checked them and rejected them as errors of the checker, not of the PDFs:

- All 38 table cells differed only in spaces at line wraps or kerned letter pairs.
- The 71 source rows were sources that the PDF never cites, Thai licence wording compared with English, the portfolio's one-line source form, and entries that continue after a page break.

The Main corrected those comparisons: whitespace is ignored, only cited or listed sources are expected, a cited number that is missing from the register is an error, and page footers are removed page by page. The result is PASS: 140 tables, 1,360 rows, 6,424 cells, 86 of 86 FTO blocks and 764 source entries, with no mismatch and no skipped table. The five planted errors (changed number, swapped rows, dropped row, changed locator, swapped columns) are still reported.

The checker cannot see a wrong space inside a value. It proves that the PDF repeats the export; it does not prove that a source is right.

## Full public set, 24 and 25 December 2026

This section supersedes "Remaining scope" above for the number of drugs and for the field-by-field check.

**First full render: FAIL, not published.** 2,092 PDFs, 7,662 pages.

| Check | Result |
|---|---|
| PDF/A-2u and PDF/UA-1 | 1,558 files pass, 534 fail. Every failure refers to a missing glyph. |
| Geometry | 27 Thai files have a word past the page edge |
| Printed values against the exported data | 5,820 mismatches in 246,448 cells |

Causes and changes:

- The two web fonts hold Latin and Thai only. Claims, trial titles and names also use characters such as α, β, θ, ≥, ≤, ≦, Δ and ═. `documents/fonts/` now adds two unmodified open fonts, and each PDF embeds only the ranges it needs. A character that no font covers stops the batch.
- In 138 Thai FTO packs and 129 Thai dossiers the missing glyph also broke the text map, so copied Thai text was damaged. This caused nearly all of the mismatches.
- Thai text tags each Latin word as English. A long chemical name was cut into many tagged pieces and could not wrap. It now stays in one piece.
- Eight-column tables in 17 Thai dossiers ran up to 16 points past the margin. Thai cells have less padding now.
- The remaining mismatches were errors in the checker, not in the PDFs. It lost a citation that wrapped to the next line, and it treated a value of 0 that CMS reported as missing. Both have a test.
- `documents/check_batch.py` now also fails when a word is outside the side margins, and it judges dossiers and FTO packs separately, because the two files of one drug share a name.

| Added font | Source | Licence | SHA-256 |
|---|---|---|---|
| `SourceSans3VF-Upright.ttf` 3.052 | adobe-fonts/source-sans, release branch | OFL 1.1, `app/src/assets/fonts/OFL-SourceSans3.txt` | `1147db9a3f0edd4956068de77930148acce2742dd76d57f7239b2b1c687ac63f` |
| `DejaVuSans.ttf` | matplotlib package | `documents/fonts/LICENSE-DejaVu.txt` | `3fdf69cabf06049ea70a00b5919340e2ce1e6d02b0cc3c4b44fb6801bd1e0d22` |

Samples of 68, 72 and 8 PDFs that contain the affected drugs passed all three checks before the second full render.

**Second full render, 25 December 2026.** 2,092 PDFs, 7,644 pages.

| Check | Result |
|---|---|
| PDF/A-2u and PDF/UA-1 | All 2,092 files pass both |
| Printed values against the exported data | 0 mismatches in 246,448 cells, 52,148 rows and 12,292 tables. All 5,454 claim blocks and 40,524 source entries were checked. |
| Margins | 2 Thai files fail, both for avacincaptad pegol sodium |

In those two files an English word stood before a long nucleotide sequence. The language tag ended inside the sequence, so the line could not wrap. The pattern is corrected and has a test. The page source of all 2,092 files was compared before and after the change: 253 Thai files differ, and only those were rendered again. The published set is these 253 files plus the 1,839 files whose page source did not change.

**Published set: PASS.** All 2,092 files pass both PDF standards and the margin check. The 253 new files have 0 mismatches in 39,042 cells. The release build holds exactly these 2,092 files (compared by SHA-256). It went live on 25 December 2026 as site version `f1dd716b-5c5f-437b-bb26-9ab4ce1c56fe`, and 36 downloads from the live site had the same bytes.

One of the 651 drugs, sutilains, has no FTO pack because it has no FTO or patent row.

## Third full set, 26 December 2026

The data grew (first approvals and England dispensing), so the whole set was exported and rendered again: `local-data/documents/full4`, 2,092 PDFs, 8,012 pages.

| Check | Result |
|---|---|
| PDF/A-2u and PDF/UA-1 | All 2,092 files pass both |
| Margins | No file fails |
| Printed values against the exported data | 0 mismatches in 276,576 cells, 56,744 rows and 13,784 tables. All 5,454 claim blocks and 42,714 source entries were checked. |

The release build holds exactly these files (compared by SHA-256), and 36 downloads from the live site had the same bytes.
