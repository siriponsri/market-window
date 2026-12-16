# Pantone 2027 C theme, Tabler-guided dashboard shell and AstroWind landing (D118)

Owner request, 17 December 2026: rework the landing page and the dashboard. Use AstroWind (https://github.com/arthelokyo/astrowind) and the Taste skill for the landing page. Use Tabler (https://github.com/tabler/tabler) as guidance for the dashboard. Apply the colour palette in the owner's image (Colorxs quatern palette for PANTONE 2027 C): #EE5340, #8FB3A5, #B8C5D9 and #EBDFF2.

The owner design rules still bind every screen (`OWNER-DESIGN-RULES.md`). Where Tabler or AstroWind defaults conflict with them, the rules win: no dense card grids, one accent, plain status words, 16 px minimum for substantive text, Thai compounds unbroken and no decorative motion.

## 1. Palette and tokens

The four palette colours do not all have enough contrast for text on white. Measured WCAG 2.2 contrast ratios (SC 1.4.3 needs 4.5:1 for body text, 3:1 for large text and UI parts):

| Palette colour | On white | Text on it in ink #1F2328 | Role |
|---|---:|---:|---|
| Coral #EE5340 | 3.53 | 4.47 | Brand mark, focal fill behind large text, chart highlight. Never body text on white. |
| Sage #8FB3A5 | 2.29 | 6.89 | Second data series, supported-span fill, calm status fill behind ink text. |
| Blue grey #B8C5D9 | 1.75 | 9.05 | Neutral data, rules on tinted panels, unselected series. |
| Lavender #EBDFF2 | 1.28 | 12.31 | Selection and highlight background, active navigation background. |

Derived tokens keep the palette's hue and reach AA. Every pair below was computed with the WCAG relative-luminance formula.

### Light theme

| Token | Value | Ratio on surface #FFFFFF | Use |
|---|---|---:|---|
| `--page` | #F8F4F3 | | Page background (the palette card's warm off-white). |
| `--surface` | #FFFFFF | | Panels and tables. |
| `--surface-2` | #F6F1F8 | | Tinted rows and disclosures (lavender tint). |
| `--ink`, `--head` | #1F2328 | 15.80 | Body and headings. |
| `--ink-2` | #3A3F47 | 10.60 | Secondary text. |
| `--muted` | #5C626C | 6.14 | Labels and metadata (blue grey darkened). |
| `--link`, `--accent-fill` | #B23E30 | 5.79 | Links, focus ring, the single primary button (white text on it 5.79). Coral darkened by 25 percent. |
| `--brand` | #EE5340 | 3.53 | Logo, focal rule, decision marker, large text of 24 px or more only. |
| `--select` | #EBDFF2 | | Selected row, active navigation item (ink on it 12.31). |
| `--line` | #D9D2DC | | Rules and borders. |
| `--bar` / `--bar-2` | #EE5340 / #8FB3A5 | | Chart series 1 and 2; series 3 #B8C5D9. Always with a text label. |
| `--green` | #3F6B5C | 6.05 | Positive status words (sage darkened). |
| `--amber` | #8A5A00 | 5.93 | Warning words, always with an icon. |
| `--red` | #9A3529 | 7.20 | Error words, always with an icon and the word "error" or a specific reason. |
| `--topbar` | #FFFFFF with a 1 px `--line` rule | | Light top bar (Tabler style), replacing the navy bar. |

### Dark theme

| Token | Value | Ratio on surface #1D1F26 |
|---|---|---:|
| `--page` / `--surface` / `--surface-2` | #15161B / #1D1F26 / #252831 | |
| `--ink`, `--head` | #F3EEF1 | 14.35 |
| `--ink-2` | #D9D2DC | 11.13 |
| `--muted` | #A9B2C2 | 7.71 |
| `--link` | #F27A6B | 6.09 |
| `--accent-fill` | #EE5340 with ink #15161B text | 5.12 |
| `--green` / `--amber` / `--red` | #9FC5B6 / #F2BC5E / #FF9F93 | 8.73 / 9.50 / 8.33 |
| `--select` | #3A3045 (lavender at low lightness) | |

### Usage rules

1. Coral is the one accent. It marks the brand, the decision focal point and the single primary action. It is never the only signal of a state.
2. Because coral reads as red, errors and warnings must carry words and an icon, and use the dedicated `--red` and `--amber` tokens, never `--brand`.
3. Sage, blue grey and lavender are supporting fills. Text on them is always ink.
4. Charts use coral, sage and blue grey in that order, each labelled directly. Greyscale printing keeps labels and patterns (hatch for gaps).
5. Print keeps paper and ink tokens (batch P1) and ignores the screen theme.

## 2. Dashboard shell guided by Tabler

Tabler (MIT) is a Bootstrap admin kit. Market Window is Svelte with its own CSS, so the batch borrows Tabler's layout patterns, not its Bootstrap code:

- A light top bar with the product mark, the case search and the language and theme controls.
- A left navigation rail with grouped sections, icons from the existing sprite and an active state on `--select`.
- A page header on every view: a small pretitle (case or section), the page title and at most one primary action on the right.
- Panels with a header row (title and one secondary control) and a body. Panels stack in reading order. There is no grid of equal KPI tiles.
- Tables in the Tabler "datagrid" and table style: ruled rows, muted header labels, numeric columns right-aligned, status as a small dot plus a word.
- Empty and unavailable states use Tabler's empty-state pattern: a short title, one sentence and one action.

Write set: `app/src/App.svelte`, `app/src/components/Topbar.svelte`, `app/src/components/Rail.svelte`, `app/src/app.css` (shell and token rules only). View components keep their O to C batch layouts and only inherit tokens.

## 3. Landing page on AstroWind

AstroWind (MIT; Astro and Tailwind CSS) replaces the static prototype in `docs/design/landing/`. The new site lives in `site/` as its own Astro project with static output. The old prototype stays until the new site passes its checks, and batch L1's candidate is withdrawn.

- Use AstroWind's page structure: hero, problem, how it works in steps, the real product screenshot, evidence and limits, a short FAQ and one call to action. Remove the template's blog, pricing and testimonial sections and any stock imagery.
- Apply the Taste skill: one primary action, no gradient grids or glow, no decorative motion, a modest example figure with its unit and qualification, real product images, short labels and Thai and English pages.
- Tailwind theme colours map to the tokens above, so the site and the app share one palette.
- Record the AstroWind revision, licence and dependency digests in a tool-intake note (D29). Static build only, no analytics, no external fonts or scripts at runtime.

## 4. Batches and order

The O to C batches already in flight finish first (C2, P1, P2, F2). Then:

| Batch | Scope | Depends on |
|---|---|---|
| T1 | Theme tokens above in `app.css`, light and dark, plus a contrast test that computes every token pair listed here | P1 committed |
| D1 | Tabler-guided shell (top bar, rail, page header, panel and table base styles) | T1 |
| L2 | AstroWind landing in `site/`, both languages | T1 tokens (copied into the Tailwind theme) |
| S2 | Shared finish across all views, last | D1, L2 |

Batch L1 (the static landing clean-up) is withdrawn in favour of L2.

## 5. Executors

Executors follow D114. OpenCode Go's DeepSeek model left the catalog on 17 December 2026. Until the owner confirms which OpenCode model the Go plan covers, front-end batches run on Codex. Integration, tests and visual QA run in a separate executor thread from the author.

## 6. Icons: Font Awesome Free (owner, 17 December 2026)

The owner suggested Font Awesome (https://github.com/FortAwesome/Font-Awesome). Use the Free set only: icons under CC BY 4.0, font files under SIL OFL 1.1, code under MIT. Rules:

- Import only the individual SVG icons in use, inlined or as a local sprite. Never load the Font Awesome kit script, a CDN or the full webfont, because the app loads nothing external.
- Icons appear only where they add meaning: navigation, steps, links and status next to a word. They are never the only carrier of a state, and decorative icons stay out.
- Size icons with the text (1em) and give each an accessible label, or mark it `aria-hidden` when visible text sits beside it.
- Keep one icon family across the app and the landing site. Replace the hand-drawn sprite in `App.svelte` during batch D1, keeping the product logo.
- Credit Font Awesome Free (CC BY 4.0) in the app's about or licence notice and in the site footer, and record the version and licence in the tool-intake note.
