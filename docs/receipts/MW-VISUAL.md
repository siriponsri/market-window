# Receipt MW-VISUAL

Owner: Product Owner (Claude Sonnet 5.5, medium). Date: 29 Nov 2026. Branch and commit: left to the planner (no git command was run here).

## Decision

Two high-fidelity concepts for the Digital Product Dossier overview, with a shared token system so they are two themes of one product:

- **A, regulatory-grade navy and white** (light default, dark available). Recommended for the PDF dossier and counsel-facing pages.
- **B, deep intelligence, dark-capable** (dark default, light available), with a Dossier and Product Scout portfolio board switch and the live-agent table moment. Recommended as the shell of the working application and the demo clip.

The owner chooses; this is a design recommendation, not a tested result.

## Files

- `docs/design/VISUAL-DIRECTION.md` (1,985 words by `wc`, including table markup).
- `docs/design/concepts/direction-a.html`, `direction-b.html` (self-contained, EN and Thai toggle, light and dark toggle; open with `?lang=th`, `?theme=dark`, `?view=board`).
- Screenshots (all under 600 KB): `direction-a-1440.png` (EN, light), `direction-a-1280-th.png` (Thai, light), `direction-b-1440.png` (EN, dark), `direction-b-1280-th.png` (Thai, light), `direction-b-portfolio-1440.png` (EN, dark, board view).

## Evidence

- Eight owner reference screenshots were studied and not copied. Five competitor tools were identified from the images (Data Intelligence DMI360, Synapse by PatSnap, an Orion-based discovery workbench, AmpleLogic RIMS, plus the generic scenario, family timeline and claim chart tools, which could not be identified from the images and are labelled so).
- Five primary papers are cited in `VISUAL-DIRECTION.md` section 8, each marked as an external reference. No measured head-to-head result exists.
- Registered values appear exactly: recall 66.85%, precision 26.62% at one review in five, H1 +20.37 pp. The window forecast, competitor, patent, claim and scenario figures are invented sample data, labelled on screen. Drug and maker names are fictional.
- Overflow and overlap check: a Playwright script measured text bounding boxes against their containers, clipping ancestors and each other, plus page horizontal scroll, across nine combinations (A and B, 1440 and 1280 px, English and Thai, light and dark, dossier and board). Final result: 0 issues in all nine. The script also confirmed no em dash, middle dot or legal-conclusion words ("clear", "safe", "infringe*", "invalid*") in rendered text. I also viewed the screenshots (A 1440, B 1440, B 1280 Thai, portfolio) by eye.

## Limitations

- **Fonts.** The sandbox had no network, so the open web fonts (IBM Plex Sans Thai, Inter, Anuphan) did not load. Screenshots and overflow checks used fallback system fonts (Segoe UI, Leelawadee UI). Plex Thai and Anuphan metrics differ, so the overflow check must be repeated once the fonts are bundled. Layouts leave slack, but this is unverified.
- Contrast ratios were designed for AA but not measured with a tool.
- The checker uses font-box rectangles, so I set a vertical overlap tolerance of 8 px to avoid false positives from tight line boxes; remaining stacked text was confirmed by eye.
- The concepts are static pages with sample data and toggles only. No product code, no data pipeline, no API calls, no paid services.
- Thai translations were written by the design agent and need a native-reader review.
- No user study exists, so "more beautiful or impressive" is the owner's judgement, not a result.

## Next action

Planner reviews and commits the files. Owner picks A, B or the split recommendation. Then the PRD adopts the chosen tokens, a font self-hosting card follows, and the overflow check is rerun with the real fonts.
