# MW-DOCS2 receipt

29 November 2026. **READY FOR PLANNER REVIEW** as a design study.

## Decision and evidence

Use a bilingual Sarabun print system with a working cover, dated evidence, visible document control and role-specific hand-off drafts. The [document system](../design/DOCUMENT-SYSTEM.md) describes the print grid, administrative conventions, type choices, evidence manifest and release checks. [Editable HTML and ten PDFs](../design/documents/README.md) cover the Digital Product Dossier, FTO evidence pack, hand-off letter, Product Investment Proposal and portfolio screening report. Each letter edition includes a page each for DIP, Thai FDA and counsel. The company, product and business figures are fictional. The FTO case has no executed registry search or finding. The files contain no real company sales data. No model was called.

[Pinned Sarabun fonts and OFL](../design/documents/README.md#font-sources) are bundled. The design study verified the alternate OFL notices and the SIPA TH Sarabun New 1.35 regular TTF license description (name ID 13) in the publisher ZIP. The latter specifies GPL version 2 or later and an exception for document embedding. The unshipped [SIPA archive](https://www.f0nt.com/release/th-sarabun-new/) had SHA-256 `7a3db732e475b0b8adb10adf4058e7d8161ecef157f56f9711c229c73bedc592`.

| Acceptance item | Status | Evidence |
|---|---|---|
| Ten HTML/CSS-derived A4 PDFs | PASS | 22 pages, 42,458 to 68,350 bytes per PDF. Editable source, shared stylesheet and local fonts included. |
| Document lint and MuPDF | PASS | Ten files pass fixture lint and all 22 page texts match their HTML. |
| Independent text extraction | PASS EN, FAIL TH | All 11 English pages match. All 11 Thai pages show pypdf differences including null marks. |
| Print-size raster review | PASS | Reviewed 22 pages at 144 dpi. Adjusted the report page breaks and held the Thai drug name and draft identifiers on one line where they previously broke. |
| veraPDF | FAIL | No delivered file conformed to PDF/A-2u or PDF/UA-1. The [per-file record](../design/documents/VALIDATION.md) lists failing rules, file sizes and hashes. |
| Recipient acceptance and production assistive workflows | NOT_RUN | No transmission, physical print, screen-reader, agency, counsel or live runtime acceptance test. |

## Failed attempts and follow-through

Initial FTO and Investment layouts produced spill pages. Rebalanced sections, shortened Thai text and verified the planned page counts. English pypdf extraction used presentation ligatures in the first render. Disabling common English ligatures yielded parity. Thai pypdf differences persisted. For implementation, track Thai Unicode repair and screen-reader behaviour as separate acceptance items before relabelling accessibility or archival status. Verify dynamic pagination and active letter routes during product acceptance.

No paid APIs, network rendering, Git commands or publication. The planner owns the shared handoff and publication.

