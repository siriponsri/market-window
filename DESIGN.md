---
name: Market Window
description: Medical evidence reader with hand-drawn illustration, editorial headings and dated source records.
colors:
  turquoise: "#1cd7c7"
  rose: "#cf9994"
  ochre: "#b35817"
  pink: "#e749a6"
  red: "#d71c2c"
  action: "#08776f"
  emphasis: "#b92176"
  navy: "#17212f"
  navy-hover: "#214d52"
  heading: "#17212f"
  ink: "#17212f"
  ink-soft: "#394c58"
  muted: "#536373"
  hairline: "#d6e1e2"
  control-border: "#72848d"
  page: "#f6f9f8"
  surface: "#ffffff"
  surface-raised: "#f0f5f5"
  link: "#076e67"
  selected: "#def6f1"
  observed: "#1d6b3a"
  observed-bg: "#e6f3ea"
  gap: "#8a5a00"
  gap-bg: "#fff3d6"
  gap-line: "#d9a93f"
  alert: "#bb1527"
  alert-bg: "#ffedf0"
  neutral-bg: "#eceff3"
  bar-strong: "#08776f"
  bar-soft: "#b35817"
  topbar: "#ffffff"
  on-topbar: "#17212f"
  dark-heading: "#ffffff"
  dark-ink: "#f1f5fa"
  dark-ink-soft: "#d1dfeb"
  dark-muted: "#b1c1cc"
  dark-hairline: "#384959"
  dark-control-border: "#8195a3"
  dark-page: "#10161e"
  dark-surface: "#1b2531"
  dark-surface-raised: "#222f3b"
  dark-link: "#1cd7c7"
  dark-selected: "#153d40"
  dark-observed: "#7dd6a0"
  dark-observed-bg: "#12301f"
  dark-gap: "#f2bc5e"
  dark-gap-bg: "#2f2410"
  dark-gap-line: "#8a6a22"
  dark-alert: "#ff8993"
  dark-alert-bg: "#421e26"
  dark-neutral-bg: "#223250"
  dark-bar-strong: "#1cd7c7"
  dark-bar-soft: "#cf9994"
  dark-topbar: "#1b2531"
typography:
  display:
    fontFamily: "Anuphan, Segoe UI, system-ui, sans-serif"
    fontSize: "2.125rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "normal"
  figure:
    fontFamily: "Anuphan, Segoe UI, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.25
  title:
    fontFamily: "Anuphan, Segoe UI, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "Anuphan, Segoe UI, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  secondary:
    fontFamily: "Anuphan, Segoe UI, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Anuphan, Segoe UI, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  control: "3px"
  panel: "4px"
  chip: "0px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "32px"
  page: "48px"
components:
  button-primary:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.navy-hover}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.heading}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "36px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.panel}"
    padding: "16px"
  panel-head:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.heading}"
    padding: "11px 16px"
  chip:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.chip}"
    padding: "3px 0"
  tag-observed:
    backgroundColor: "{colors.observed-bg}"
    textColor: "{colors.observed}"
    rounded: "{rounded.control}"
    padding: "4px 10px"
  tag-gap:
    backgroundColor: "{colors.gap-bg}"
    textColor: "{colors.gap}"
    rounded: "{rounded.control}"
    padding: "4px 10px"
  module-rail-item-current:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.heading}"
    rounded: "{rounded.control}"
    padding: "8px 10px"
---

# Design System: Market Window

## Medical edition, 31 December 2026

Use the screen palette above with [application styles](app/src/shell.css), [landing and manual styles](landing/src/styles/medical.css) and the [tour](tools/public-site/tour/tour.css). The earlier prototype notes below preserve the reasoning for evidence states and print. The medical edition supersedes earlier screen colors, typography, navigation and motion.

* Lead with the medicine and the question. Keep the date, geography and sources beside the answer. Allow a reader to open the worked example without creating an account.
* Use Anuphan for reading and controls. Use Newsreader italic for a short English emphasis. Keep Thai phrases together and use natural spacing.
* Give turquoise a darker counterpart for small text or actions against white. Use rose and ochre sparingly in the illustration. Pink draws attention to a question. Reserve a labeled red state for an actual warning.
* The flower and cross belong to the brand. The illustrated reviewer and magnifier are decorative. Keep quantitative plots separate.
* The tour has no decorative enclosure. The film fills the dialog. Soften the page behind it and let playback controls disappear during viewing. Keep the close action accessible. Provide captions, direct app access and an explicit play gesture when motion or data saving is requested.

See [review and implementation](docs/receipts/MW-SHOWCASE.md).

## Earlier prototype reference

**Creative North Star: "The Dated Ledger"**

Market Window reads like a regulator's register that happens to be interactive. Every value is dated, every figure points to a source, every gap is drawn rather than hidden. The look is the incumbent one the owner prefers: a solid navy bar, off-white page, white panels with a hairline border, navy headings, plain status labels and inline numbered references. The refinement removes density, not identity. One bar replaces three stacked banners. One answer card leads each page. Detail moves behind a drawer, a details control or a second screen.

The mode is Operate: scanability, consistency and trust outrank expression. Personality lives in precise details: tabular numerals, hatched uncovered intervals, a facts box instead of metric tiles, state that always carries an icon and a word. There is no gradient, glow, glass or illustration.

**Key Characteristics:**
- Navy and off-white, one accent (link blue), one warning colour (amber) reserved for gaps and counsel items.
- Flat surfaces with hairline borders. Depth appears only for a drawer.
- Six type sizes, three weights, tabular numerals everywhere numbers are compared.
- Thai and English at equal rank, with Thai given a 6 percent larger root size and taller leading.
- Light and dark themes from one token set.

## Colors

A restrained palette of tinted neutrals, one navy, one blue for interaction, and three semantic hues used only for meaning.

### Primary
- **Register Navy** (#0b2545): top bar, headings, primary buttons, the strong bar in charts. In dark theme the interactive fill becomes Daylight Blue (#82b6f2) with dark text.
- **Reference Blue** (#0b5cad): links, inline citations, focus ring, selected-state outline. Dark theme: #82b6f2.

### Neutral
- **Ink** (#1d2433) body text; **Ink Soft** (#2c3445) secondary reading text; **Muted** (#5b6474) captions and metadata (5.97:1 on white).
- **Off-white Page** (#f3f5f8), **Paper** (#ffffff) panels, **Raised Paper** (#f8f9fb) panel heads and quoted original text.
- **Hairline** (#d5dae1) decorative dividers only. **Control Border** (#7a8596) any boundary that identifies a control (3.73:1 on white, WCAG 1.4.11).
- Dark theme: Page #0c1626, Surface #121f35, Raised #17263f, Ink #e6ecf6, Muted #a3afc2, Hairline #26364f, Control Border #6f819b.

### Semantic (each always paired with an icon and a word)
- **Observed Green** (#1d6b3a on #e6f3ea): observed data and "verified for this scope".
- **Gap Amber** (#8a5a00 on #fff3d6, line #d9a93f): uncovered interval, ambiguity, flag, counsel item.
- **Alert Red** (#b42318 on #fdecea): no match found, errors only.

### Named Rules
**The One Warning Rule.** Amber is the only warm colour and means "look here: something is missing or unresolved". It never decorates.
**The Colour Is Never Alone Rule.** Every state pairs hue with an icon and a text label, so a greyscale or colour-blind reader loses nothing.
**The Control Boundary Rule.** Any control edge uses Control Border (3:1 or better). Hairline is for dividers that carry no meaning.

## Typography

The English display face is Newsreader. Use its italic cut for a whole phrase in the introductory headline. Keep numbers, forms, navigation, long copy and Thai in Anuphan. The variable WOFF2 files ship locally with SIL OFL 1.1 notices. See the [asset inventory](docs/receipts/MW-SHOWCASE.md).

A first visit opens in English regardless of browser locale. An explicit supported language in the URL takes priority over the saved choice. Both public entries, the manual and the player should honor that choice. The recorded walkthrough demonstrates Thai mode, with a separate English caption track.

### Hierarchy
- **Display** (700, 2.125rem, 1.15): the page title, one per page.
- **Figure** (700, 1.75rem, 1.25): a date or a value that answers the page question. Used at most twice per card.
- **Title** (700, 1.125rem, 1.3): panel titles and key values in a facts box.
- **Body** (400, 1rem, 1.55): reading text, capped near 62 to 72ch.
- **Secondary** (400, 0.9375rem, 1.5): table cells, navigation, buttons.
- **Label** (600, 0.8125rem, 1.4): captions, status and tag text, axis labels, metadata. Never below 0.8125rem.

### Thai typography rules
- Root size 17px when `lang="th"` (16px for English). Line height 1.7 for body, 1.4 for headings, so tone marks and stacked vowels are never clipped.
- No uppercase transforms, no letter-spacing, no italics. Emphasis by weight (600 or 700) only.
- Set `lang` on every language span so line breaking uses dictionary word segmentation. Do not insert manual breaks. `text-wrap: pretty` for paragraphs, `balance` for titles.
- Dates in Thai mode use the Buddhist year (27 พ.ย. 2569). Digits stay Arabic and tabular.
- Source text stays in its original language and is labelled with that language, even inside a Thai screen.
- Leave 10 to 25 percent extra width for Thai labels. Verify with the real fonts by bounding box, not by eye.

### Named Rules
**The Six Sizes Rule.** Only the six sizes above exist. A seventh size is a sign the hierarchy has failed.
**The Tabular Rule.** `font-variant-numeric: tabular-nums` on the body, so figures in a column align without extra markup.

## Layout

Application shell at 1280 by 800 and above. A 56px top bar; below it a 232px module rail (dossier screens only) and a main column. Workbench screens (portfolio, FTO review) drop the rail and use the full width up to 1440px. Page padding 24px (workbench) or 32px (dossier). On a dossier page the main area is a two-column grid: content (flexible) and a 312px side column that holds only "Next actions". Below 1180px the grid collapses to one column and the rail narrows to 200px.

Spacing scale: 4, 8, 12, 16, 24, 32, 48 px. Tight inside groups (8 to 12), generous between panels (24).

**Density budget per screen** (the distill rule): one top bar, no banner stack; one answer card first; at most four rows in a facts box; at most three next actions; at most seven columns in a table; at most six visible nav items per group; at most one primary button per panel. Everything else sits behind a drawer, a `details` control or another screen.

**One disclosure per page.** The sentence "Decision support only. Qualified counsel determines freedom to operate." sits in a persistent bottom bar on every screen and again in a notice on screens that discuss patents.

### Named Rules
**The Answer First Rule.** The first panel under the title answers the page's question in a sentence and two or three figures. Evidence follows, then detail.
**The Rail Is For Places Rule.** The module rail lists places, with a count only where a person must act. It never carries status prose.

## Elevation & Depth

Flat by default. Depth is tonal: Page, Paper and Raised Paper, separated by 1px hairlines. Only the evidence drawer lifts, with `box-shadow: 0 10px 28px rgba(11, 37, 69, .18)` (dark theme `rgba(0, 0, 0, .5)`), a real offset and blur. Keep reading surfaces quiet. The owner approved gradients, particles, luminous motion and a glass video player on 31 December 2026. These effects belong at entry points and transitions. They must preserve legible content, focus and reduced motion.

### Named Rules
**The Flat Until Summoned Rule.** A surface is flat at rest. Only a drawer or popover that interrupts the page may cast a shadow.

## Shapes

Small, formal corners: 3px on controls and tags, 4px on panels. Status labels have no enclosing shape. Borders are full 1px outlines. The incumbent's one-sided accent bars (a 4px amber left border on the disclaimer, a 3px inset stripe on the selected queue row) are retired: use a full border, a tint, or a leading icon.

## Components

### Buttons
- **Shape:** 3px radius, 36px high (32px compact), 700 weight, Secondary size 0.9375rem.
- **Primary:** Register Navy fill, white text (dark theme: Daylight Blue fill, #0c1626 text). One per panel.
- **Secondary:** Paper fill, 1.5px Control Border inset ring, navy text. Hover tints to Selected.
- **Focus:** 2px Reference Blue outline, 2px offset (white on navy surfaces).

### Chips and tags
- **Status label** uses plain text with an optional leading icon. Use ink for ordinary states and amber for gaps. Keep the meaning explicit in the text.
- **Tag** (3px): the role of a figure (Model output, Observed, Gap, Assumption) or the state of a row. Every tag has an icon where state matters and a word always.

### Module rail
Nine places in three groups (Overview; Market, Product Scout, Competitor, Scientific, Regulatory; Patent, FTO Workspace, Decision Studio). Current item: Selected tint, 1px Reference Blue border, navy text. Count badge in Gap Amber only when a person must act.

### Panel
Paper surface, 1px hairline, 4px radius. Head on Raised Paper with a 1.125rem title and a muted meta line. No nested panels.

### Launch window card (signature)
Two dates of equal weight in Figure size: the last supported forecast date on the left and the team's launch target on the right, with an amber text label between them naming the uncovered duration. Below, a track on a shared time axis: navy for the supported span, amber hatching for the uncovered span, tick marks with direct labels. A sentence states that nothing is forecast for the hatched period. A screen-reader table repeats every date.

### Facts box
Ruled definition rows, not tiles: label with a muted sub-label, value in Title size, then a role tag and a citation. A 2px navy rule opens it. Borrowed from the drug facts box format.

### Evidence chip and drawer
An inline citation `[n]` opens a 360px right drawer with title, issuer, retrieved date, locator, SHA-256 and rights. Closes with Esc and returns focus. A matching hash proves byte identity only, and the drawer says so.

### Review table (FTO)
Claim element and original text sit side by side. The original is quoted in Raised Paper with its source language and locator beneath it. Columns: element, original text, our product, reading, state, review. The reading uses only: Matched, Partial, No match found, Not reviewed, Formulation differs. States: Agent draft (dashed outline), Verified for this scope (green), Flagged (amber), Locked (navy), For counsel (outlined). Row actions: Verify, Flag, Lock. Lock requires Verify.

### Agent strip and live table
A strip above the table names the agent, the row in progress and says every row is a draft. Finished rows are solid. The current row types with a caret. Pending rows are shimmer skeletons. A Pause button is always present.

### Data visualization rules
1. Encode by position and length on a common scale. No area, angle, 3D or dual axes.
2. One data hue (navy) plus one comparison tint (#8fa3bf). Amber hatching means "not supported or not covered" and nothing else.
3. Direct labels with values printed at the mark. No legend when two series can be labelled in place. No gridlines for single bars.
4. Every chart has a table equivalent, visible or screen-reader only, and an `aria-label` that names the dates or values.
5. Show the denominator and the date range next to any rate. A cohort result is labelled as a cohort result.
6. No sparkline or ring gauge as a stand-in for content. A trend appears only where admitted dated observations support it, with gaps left blank.

### Motion rules
- One authored moment: the live agent filling a table (caret and shimmer). Otherwise only state transitions: 150ms colour, 200ms drawer slide.
- Easing `cubic-bezier(.16, 1, .3, 1)` from a visible default. No bounce, no entrance choreography, no pulsing status dot.
- `prefers-reduced-motion: reduce` stops the shimmer, the caret and the drawer slide. The static state must read correctly.

### Browser surfaces
Selection tint uses Selected; scrollbars use Control Border on transparent; underline offset 2px with thin default and thick on hover; tabular numerals in all data.

## Do's and Don'ts

### Do:
- **Do** lead each page with one answer panel and move everything else behind a drawer, a `details` control or a second screen.
- **Do** draw unknown and uncovered intervals with Gap Amber hatching and say what is missing in words.
- **Do** pair every colour state with an icon and a word, and every figure with a role tag and a citation.
- **Do** keep source text in its original language and label it.
- **Do** use only the reading words Matched, Partial, No match found, Not reviewed, Formulation differs, For counsel.
- **Do** measure text overflow with the real fonts, in Thai and English, in light and dark.

### Don't:
- **Don't** stack banners above content. One top bar; the legal sentence lives in the bottom bar.
- **Don't** use one-sided accent borders on panels or rows. Keep animated decoration clear of evidence and working tables.
- **Don't** use "clear", "safe", "infringes", "valid", a traffic light, or a generic "verified" badge.
- **Don't** use em dashes or middle dots as separators in UI text, and no uppercase or letter-spacing on Thai.
- **Don't** introduce a third data colour, a seventh type size or a fourth top-level navigation level.
- **Don't** forecast or fill the uncovered interval, and don't present cohort results as the chance for one drug.
