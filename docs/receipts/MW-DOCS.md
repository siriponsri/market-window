# MW-DOCS receipt

Date 29 November 2026. Status **READY FOR PLANNER REVIEW**.

## Decision and deliverables

Recommend the existing HTML-to-Chromium route as the first implementation, with explicit tagging, verified local fonts and a Thai export regression fixture. Treat Typst as a challenger pending a better Thai result. Keep any archival or agency submission profile subject to its own validation and reviewer approval.

- [Formal export research](../research/FORMAL-DOCUMENTS.md) covers Thai agency letters, document controls, five bilingual outlines, editorial rules, automation and the engine comparison.
- [Sample index](../research/samples/docs/README.md) links four source files and four benchmark PDFs, with font and PDF hashes and render instructions. All sample content is fictional.

## Evidence

The comparison was scoped before rendering. Both engines used the same visible text for each fixture, the same A4 horizontal margins, the same two Sarabun files, and native wrapping without inserted break hints. Checked page geometry, decoded text, embedded fonts, PDF catalog, and all four final rasters at 144 dpi. The English page footer demonstrated one-page numbering only. Content was compared to the HTML body after removing whitespace and normalising to NFC.

| Check | Status | Evidence |
|---|---|---|
| Fixture size, page and font checks | PASS | Four one-page PDFs, 18,172 to 20,339 bytes, embedded Sarabun Regular and Bold, correct catalog language and structure-tree markers. At 144 dpi no visible clipping or missing glyphs. |
| MuPDF text parity | PASS for Chromium TH and EN and Typst EN. FAIL for Typst TH. | 551 Thai and 779 English non-whitespace characters checked. Typst TH adds ขั้ in ขั้นตอน in extraction. The page image shows a legible word there. |
| Thai line break review | FAIL for Typst fixture. Chromium review item. | Typst splits ตำรับ inside the word. Chromium splits the compound แบบฟอร์ม between its component words. Both body texts take seven lines. |
| Independent parser | FAIL for byte-equivalent extraction on both Thai outputs. | pypdf 6.14.0 gives several null marks for Chromium Thai and broader corruption for Typst Thai. Chromium EN uses fi ligature code points. Typst EN passes. These are observed parser outputs. |
| Inherited report inspection | DONE, descriptive only | Reviewed the stored `dolutegravir-rank1-24m.th.pdf` and `dolutegravir-rank1-24m.en.pdf` in the read-only reference set. Each has nine pages. Both lack catalog language and tags and use Type 3 fonts on page one. The Thai first page retains some English labels. No fresh same-content baseline render. |
| Conformance, acceptance, deployment | NOT_RUN | No PDF/A or PDF/UA conformance run, screen-reader use, agency or counsel acceptance, user study, long-table pagination, mobile or offline product runtime acceptance. No engine migration or product work. |

## Versions and rights

- Windows, Python 3.13.15, installed Chrome 158.0.8127.37 and Playwright 1.60.0. Inspection used PyMuPDF 1.27.2.3 and pypdf 6.14.0. Python packages were installed into scratch only. Chrome and tooling binaries are excluded from the deliverables.
- Typst 0.15.1, revision `9dfd3a08`, from the [tagged release](https://github.com/typst/typst/releases/tag/v0.15.1). Windows x64 MSVC ZIP SHA-256 `19ce3551153c2fe7ee9fa2f95208310c8f4d3209fedb699e0333faf8913f6736`. Typst is Apache 2.0. Tool behaviours were measured on the pinned fixture setup.
- Google Fonts Sarabun from revision `e774067705989f0bcb5e32eb0e8f76c24d679f92`, under SIL OFL 1.1. The [sample index](../research/samples/docs/README.md) records both TTF hashes, licence hash and embedding terms. Sources are original fictional fixtures. No user inputs or third-party document text, logos or screenshots are distributed.
- External research references are links with paraphrases. No third-party source files are redistributed. Mutable web pages retain the publisher link, locator and edition where available. No general permission to redistribute or use commercial datasets was inferred from public access.

| Source bytes retrieved for reference | Locator | SHA-256 |
|---|---|---|
| [ICH M4(R4) organisation](https://database.ich.org/sites/default/files/M4_R4__Guideline.pdf) | §2, CTD organisation | `b35e3fec556bb73222e207243fa7253c29d2c26b4e14b6726472c346ac684df7` |
| [WIPO publication 946](https://www.wipo.int/edocs/pubdocs/en/wipo_pub_946.pdf) | Guidelines for Preparing Patent Landscape Reports, search and methodology | `4e8e9f0c1d604abbc0305cd087c803703b0a7eb56af0cd813bf7881cc845a748` |
| [WIPO publication 1062](https://www.wipo.int/edocs/pubdocs/en/wipo_pub_1062.pdf) | Identifying Inventions in the Public Domain, FTO workflow | `49e14b3780be1489f031bed374c178f0cc8b0be7991c84bc1cbf05dec180ffaa` |

The [Royal Gazette amendment No. 4](https://www.ratchakitcha.soc.go.th/DATA/PDF/2564/E/113/T_0001.PDF) and [official typing manual §§1–3](https://numoom.go.th/attach_menu/0d85cfc39d03130354f35ac5692a21b1.pdf) were accessible through the web research tool. Direct scratch downloads returned HTTP 403, so no byte digests are recorded for those two documents. The [OPM index](https://www.opm.go.th/th/legal/directory/15487/%E0%B8%A3%E0%B8%B0%E0%B8%B9%E0%B8%B9%E0%B8%94) was checked for listed amendments. The exact licences of unshipped government font binaries and route-specific agency acceptance of company templates were unverified.

## Next action

The planner reviews and publishes the card. Before product release, validate the bilingual controls on long tables and mixed-script evidence, check Thai copy and reading order in supported PDF viewers, and have the intended reviewer check each agency route. Select and verify an archival profile only when required. The work used free public downloads and local rendering. Zero paid API calls. No Git operations or publication in this executor session.
