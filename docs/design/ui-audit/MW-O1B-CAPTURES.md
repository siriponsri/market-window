# MW-O1-INT2 Overview captures

Captured and visually inspected all 12 first-viewport PNGs from the isolated production preview of the O1 retry. The matrix uses `FICTIONAL SAMPLE 1` at 390 × 844, 1366 × 768 and 1920 × 1080 in English and Thai, each in light and dark. Headless Chromium 159.0.8154.6 on Windows used device pixel ratio 1, reduced motion and the bundled fonts. The files follow `overview-<lang>-<theme>-<width>x<height>.png` under Git-ignored `local-data/ui-audit/mw-o1b/`. The same directory contains `screenshots.json` with computed measurements.

The first view shows the decision, scope, separate rank and capacity, single-drug validation limit, and both decision sources. The forecast disclosure was closed in all 12 captures. The minimum clearance between the decision region and the fixed footer was 248.41 CSS px. The document had no horizontal overflow in any captured state.

## Confirmed O2 carry-overs

- In both Thai themes at 390 px, the Launch window lead splits “เป้าหมาย” across two lines. The word occupies one line at both desktop widths.
- At 390 × 844, the date field is below the viewport in Thai (top 871.23 CSS px). The English date field starts at 751.58 CSS px and the fixed footer covers its lower portion from 764.58 CSS px. Both desktop widths show the whole control above the footer in both languages.
- At both desktop widths the case H1 dominates the decision heading. The heading sizes are 34 px versus 18 px in English and 36.125 px versus 19.125 px in Thai.
- The decision scope remains 13 CSS px in English and 13.8125 CSS px in Thai across the matrix.

The image review covered the default first viewport. Track A was exercised by the Overview spec. Other browser engines, physical touch devices, screen readers and the Tauri WebView were outside this run.
