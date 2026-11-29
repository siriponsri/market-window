# Landing page study (MW-LANDING)

Author: Product Owner (Claude Sonnet 5.5). Date: 29 Nov 2026. Decision D47 applies. Prototype: [landing/index.html](landing/index.html), open it from a local static server (for example `python -m http.server` inside `docs/design/landing`). Mode: Persuade (impeccable). Evidence labels: **verified** (observed or measured by me this session), **inference**, **hypothesis**. The page was not tested with users.

Decision summary: build the landing page as live CSS and a little JavaScript, with one scroll-scrubbed moment and two triggered moments. Use HyperFrames for one rendered loop and for the later 90-second demo clip, not for interface motion.

## 1. The two references

Both sites were fetched and loaded in headless Chromium at 1440 px on 29 Nov 2026. I describe patterns only. Nothing is copied and no screenshot is committed.

| Pattern | [t3.codes](https://t3.codes/) | [traycer.ai](https://traycer.ai/) |
|---|---|---|
| Ground and type | Black ground, one large sans headline (76 px, weight 600, tracking -0.03em), verified | Black ground, serif headline (64 px) with a pixel-font accent word, verified |
| Hero | Centred headline, one primary button, six app icons floating around the text, then the product window at life scale below the fold, verified | Left-aligned headline, a grainy teal field, a download button, then a large product screenshot, verified |
| Entrance motion | CSS keyframes only: a 0.7 s rise (16 px) with an ease-out curve, and a 1 s staggered "mark-in" for the floating icons, verified from the stylesheet | Keyframes for enter and exit, ping, pulse, marquee and a gradient sweep; 4 to 6 animations running at any scroll position, verified |
| Continuous motion | A 76 s testimonial marquee and a 1 s blink, verified; icons shift with pointer position through CSS variables, inference from the stylesheet | Marquee of logos and testimonials, verified |
| Scroll behaviour | No scroll-linked animation found: 0 or 1 to 2 animations running at each scroll position, and no `animation-timeline` in the stylesheet, verified | Per-section feature blocks that each pair a heading with a diagram, verified; no `animation-timeline` rules |
| Reduced motion | 4 `prefers-reduced-motion` rules, verified | Not measured |
| Performance | LCP 8.7 s in my unthrottled headless run (a cold GitHub API call and large product image were in flight), CLS 0.011, 25 requests, about 96 KB images, verified once only | LCP 1.0 s, CLS 0.0001, 109 requests, about 1.2 MB of script, 1.2 MB of images, several ad and tracking hosts, verified once only |
| Tone | Playful ("Steal our code (legally)"), inference | Technical and confident, inference |

Taken: motion in the first viewport, the product shown working, one obvious primary action, no animation library. Refused: floating decorative icons, testimonial marquees (we have no customers to quote), banners, tracking hosts, megabytes of script.

Domain reference: [DrugPatentWatch](https://www.drugpatentwatch.com/), a pharma competitor, is a static page of counters, press logos and review badges with no video and three keyframes (verified). A calm animated demonstration would stand out in that genre (inference).

## 2. Concept

Thesis: the page proves the product's central idea, that a forecast must show where evidence ends, by drawing it. The hero is a working instrument at life scale (two dates on one dossier card and the hatched uncovered gap), not a headline over a screenshot.

Own world: a deep ink-navy field with a pale mist ground for the "documents" sections, one amber for gaps and warnings, green and blue only as state colours. Display type is Source Serif 4 (Thai: Noto Serif Thai), body is Sarabun. A formal serif gives the regulatory register that a tech sans would not. All fonts are SIL OFL 1.1 and bundled; the page loads nothing from a CDN.

Divergence from DESIGN.md (written meanwhile by MW-VISUAL2, for the application): the app uses Source Sans 3 and a slightly different token set. The detector reports 36 colour, 36 size, 21 radius and 3 font findings against it, all token drift, none a defect. The landing is a Persuade surface and keeps its serif voice on purpose; the navy `#0B2545` and amber gap carry over. The planner should decide whether to reconcile.

## 3. Motion system

Principles. (1) One authored focal sequence per section, never one identical fade per section. (2) Motion shows work or state: a date being established, a budget being spent, a row being filled. (3) Content is visible without JavaScript for the hero text; animated parts start hidden only when scripts run and motion is allowed. (4) Only transform, opacity, clip-path and background position animate.

| Token | Value | Use |
|---|---|---|
| `--ease` | `cubic-bezier(0.16, 1, 0.3, 1)` | all arrivals |
| `--d-fast` | 150 ms | hover, press |
| `--d-base` | 240 ms | state changes |
| `--d-slow` | 480 ms | row and label arrivals |
| `--d-focal` | 900 to 1000 ms | bar draw, gap wipe |

Choreography.

1. **Hero card, on load, 3.5 s once.** Ticks 0.15 s, evidence bar draws 0.5 to 1.5 s, last supported date marker drops 1.3 s, gap hatch wipes 1.8 to 2.8 s while a counter climbs to 30 months, launch flag slides in 2.5 s, gap label pops 3.1 s. Hatch then drifts slowly and pauses off screen.
2. **Review budget, scroll-scrubbed.** A 250 vh section pins a stage. Scroll progress drives two CSS variables: 100 candidate cells ease from a scrambled order into score order, then a review sweep marks the top 20. At the end the registered recall and precision appear. The grid is labelled an illustration with invented candidates.
3. **Wrong formulation, on enter.** Candidate row and source row rise, a scan line passes between them, a dashed connector and a not-equal mark draw, both formulation words are highlighted, then the pill "Formulation differs. For counsel." arrives. Replay button.
4. **Live agent table, on enter.** A strip with a pulsing dot, a counter, Pause and Replay. Rows are shimmer skeletons, fill one by one, one cell types with a caret, each row gets an evidence chip. The strip ends as "Table filled by agent" with the draft warning.
5. **Rendered loop (HyperFrames)** loads late and plays only while visible; see section 7.

Reduced motion. Under `prefers-reduced-motion: reduce` nothing is hidden or animated: the hero card, the ranked grid with the top 20 reviewed, the flagged row, the full table and the evidence ledger are shown in their final state; the scroll pin is removed; Pause and Replay buttons are hidden; the video does not autoplay and gets native controls. Verified in screenshots and by the overflow run. 

Performance budget and measurement (Lighthouse 12.8.2, headless Chrome 158, simulated Slow 4G and 4x CPU for mobile; one run each, scores vary a few points between runs; the page is served without compression by a local server).

| Budget | Target | Measured, mobile EN | Mobile TH | Desktop EN |
|---|---|---|---|---|
| LCP | 2.5 s or less | 1.9 s | 2.2 s | 0.4 s |
| CLS | 0.1 or less | 0.002 | 0 | 0 |
| TBT | 200 ms or less | 63 ms | 178 ms | 0 ms |
| Performance score | 90 or more | 99 | 96 | 100 |
| Accessibility score | 100 | 96 | 100 | 100 |
| Transfer, first load | 300 KB or less | 126 KiB | 168 KiB | 126 KiB |

Weight: JavaScript 26 KB raw (7.8 KB gzipped), CSS 26 KB raw (6.3 KB gzipped), HTML 21 KB (6.2 KB gzipped), Latin fonts 55 KB, Thai fonts add 43 KB. No library. The one accessibility miss on mobile EN is the hero caption sampled mid fade-in (contrast 1.23 while its opacity was rising); a repeat run scored 100. Fixes made during measurement: contrast on the dimmed registered box (removed the dimming), a 122 KB variable font replaced by a 21 KB static cut, `content-visibility` on four lower sections, the poster image loaded lazily, and Thai text swapped before first paint (it had caused CLS 0.11).

## 4. Content outline (minimal)

| Section | EN | ไทย |
|---|---|---|
| Hero | From market signals to confident product decisions. | จากสัญญาณตลาดสู่การตัดสินใจด้านผลิตภัณฑ์อย่างมั่นใจ |
| Hero lead | Pharmaceutical Opportunity Intelligence. One dated Digital Product Dossier per drug, with the evidence behind every figure. | ข่าวกรองโอกาสทางเภสัชกรรม แฟ้มผลิตภัณฑ์ดิจิทัลหนึ่งฉบับต่อยาหนึ่งตัว พร้อมหลักฐานที่มาของทุกตัวเลข |
| Review budget | Review one in five. See what that budget catches. | ทบทวนหนึ่งในห้า แล้วดูว่างบทบทวนนั้นจับอะไรได้ |
| Formulation | Catch a wrong formulation before it enters the dossier. | จับสูตรตำรับที่ไม่ตรงกัน ก่อนเข้าแฟ้ม |
| Agent table | Watch the agent fill the table. Then verify it. | ดูเอเจนต์เติมตาราง แล้วตรวจสอบโดยบุคคล |
| Modules | Eight modules in one dossier | แปดโมดูลในแฟ้มเดียว |
| Evidence | What has been measured, and what has not. | สิ่งที่วัดได้แล้ว และสิ่งที่ยังไม่ได้วัด |
| Download | Get Market Window. | เริ่มใช้ Market Window |
| Footer | Decision support only. Qualified counsel determines freedom to operate. | เป็นเพียงเครื่องมือสนับสนุนการตัดสินใจ ที่ปรึกษากฎหมายที่มีคุณสมบัติเหมาะสมเป็นผู้กำหนดเสรีภาพในการดำเนินการ |

Full copy is in the page; the Thai is a draft needing a native reviewer.

Registered values appear exactly as registered (recall, precision, H1, H2, Track A). Everything else numeric (2029-03, 2031-09, 30 months, the 100-cell grid, the product and company names, the register date) is invented and carries a "Sample data" label. The page claims no time saving, customers or accuracy beyond the registered results, and says that no user study has been run.

Unsigned installers. A box explains that the first builds are not code-signed, that the warning means the publisher cannot be identified (not that the file was found unsafe), the macOS steps (Privacy and Security, Open Anyway), the Windows steps (SmartScreen, More info, Run anyway), and to compare the SHA-256 checksum. The checksum line is prototype copy and needs a release process. Download buttons point to the repository until installers exist.

## 5. Keeping the tone formal

Serif headlines, navy and mist with one amber, full sentences, no slang, no testimonials or hype numbers, no decorative gradients. Failed results get the same weight as passed ones (H2 has its own row). States carry icon, text and colour. Verdict pills say "for counsel", never a legal conclusion. Motion arrives slowly, with no bounce. No em dashes or middle dots in page text.

## 6. Accessibility

Lighthouse accessibility 96 to 100 (section 3). Skip link, landmarks, one h1, visible focus rings, `aria-pressed` language buttons that update `html lang`, labelled `role="img"` for the timeline and grid, polite live regions for review phase and agent status, a captioned `<table>`, typed text hidden from assistive technology with the final text supplied. Thai uses line-height 1.7 and no uppercase transforms. Not done: screen reader and keyboard walkthrough of every state, and native Thai review.

Bounding-box overflow check with the real bundled fonts (Playwright, 5 widths from 360 to 1440, EN and TH, motion allowed and reduced, after scrolling through all states; report in [checks/overflow-report.json](landing/checks/overflow-report.json)). Result: no horizontal page scroll and no text outside the viewport in any run; one flagged item at 360 px (the chip "Business Decision Studio" against its off-screen section box) was an artefact of `content-visibility` using its estimated size while off screen and did not appear in the reduced-motion run.

## 7. HyperFrames versus CSS, GSAP and Web Animations

HyperFrames 0.9.106 (Apache-2.0) ran here with telemetry off, headless, no sign-in. Environment: Node 24.19, FFmpeg 9.0.2, Chrome 158, 12 cores, only 1.9 GB free memory (the doctor warned). Source: [landing/hyperframes/](landing/hyperframes/). The composition passes `check` with 0 errors and 0 warnings across lint, runtime, layout, motion, contrast and craft. It caught real problems on the way: a caption overflow, text under its 19 px floor, closing lines held under 2 s.

Measured, one 10 s, 1280x720, 30 fps loop (300 frames, no audio):

| Output | Size | Render time (tool) | Wall time incl. launcher |
|---|---|---|---|
| MP4 (H.264) | 696 KB | 36.3 s | 60 s |
| WebM (VP9) | 854 KB | 55.5 s | 64 s |

That is about 3.6 times real time for MP4 on this laptop. A 90 s clip at the same size would take roughly 5 to 6 minutes by linear extrapolation (not measured), and 1080p more.

Page weight impact: the loop adds 0 KB to first load (`preload="none"`, loaded and played only when visible, hidden below 640 px). The poster adds 100 KB and the MP4 696 KB when the viewer reaches it. For comparison, the live CSS and JS version of the hero moment costs about 14 KB gzipped for the whole page.

| Criterion | CSS and Web Animations (live) | GSAP live | HyperFrames render |
|---|---|---|---|
| Determinism | Depends on the device and load | Same | Frame exact, identical every render |
| Interactivity, language, pause | Yes | Yes | None; Thai needs a second render using variables |
| Responsive text | Yes | Yes | No: at 390 px the video is 27% scale, so 20 px text is about 5 px; hidden on phones |
| Weight | Smallest | Adds a library (licence is GSAP's own, not OSI) | Hundreds of KB per 10 s |
| Accessibility | Real text and semantics | Same | Poster, label and native controls only; text is not searchable |
| Best use | Landing and app motion | Complex timelines when needed | Demo clip, social previews, press assets |

Recommendation (hypothesis, from one project): keep landing and app motion in CSS and JS; use HyperFrames for the 90-second demo clip, where determinism and a later Gemini voiceover matter. GSAP inside its compositions is render-time only here and needs a rights entry if anything ships. Not tested: audio, captions, Studio, 1080p, cloud render. Links: [HyperFrames](https://hyperframes.heygen.com/), [source](https://github.com/heygen-com/hyperframes).

## 8. Evidence

Papers (DOIs checked against Crossref on 29 Nov 2026; the publisher links resist scripted fetches, so the Crossref metadata is the check). Each is an external reference; none was tested on Market Window users.

| Paper | Supports | Status |
|---|---|---|
| Chevalier, Riche, Plaisant, Chalbi, Hurter (2016), [Animations 25 Years Later, AVI](https://doi.org/10.1145/2909132.2909255) | Animation roles worth using: show change, relationships and state, and keep motion purposeful. | External reference |
| Heer and Robertson (2007), [Animated Transitions in Statistical Data Graphics, IEEE TVCG](https://doi.org/10.1109/TVCG.2007.70539) | Animated transitions with staging can improve the perception of changes between views. | External reference |
| Tversky, Morrison, Betrancourt (2002), [Animation: can it facilitate?, IJHCS](https://doi.org/10.1006/ijhc.2002.1017) | Warns that animation helps only when it is congruent and apprehensible; supports slow, staged, replayable, labelled motion and the static fallback | External reference |
| Bartram, Ware, Calvert (2003), [Moticons, IJHCS](https://doi.org/10.1016/S1071-5819(03)00021-1) | Motion strongly captures attention and can distract; supports one focal moment, no marquees and pausing off screen | External reference |
| Lindgaard et al. (2006), [Attention web designers, BIT](https://doi.org/10.1080/01449290500330448) | First impressions form in about 50 ms, so the hero must show the product and the tone at once | External reference |

Standards and guidance: [WCAG 2.2, Animation from Interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html), [prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion), [Core Web Vitals](https://web.dev/articles/vitals), [Web Animations](https://www.w3.org/TR/web-animations-1/).

Named comparators: t3.codes and traycer.ai (motion patterns), DrugPatentWatch (pharma genre). Their LCP figures came from one unthrottled run and are not comparable with our throttled mobile figures. Cortellis (Clarivate) refused scripted access and was not observed.

## 9. Limitations and next actions

- Hypotheses, not results: that animation raises comprehension or conversion on this audience. A user study (not yet approved) is the only test.
- Prototype only: download links point to the repository; the web app link is a placeholder; the checksum promise needs a release process.
- The video text is English only; the Thai page shows the English video, noted in its caption.
- No screen reader pass; no real mobile device test; Lighthouse single runs; Windows only.
- The impeccable finish-reviewer and motion-reviewer subagents were not spawned (a nested subagent was not available to me); I audited with the detector, Lighthouse, the overflow script and by looking at captured frames. The planner may run them.
- Next: reconcile tokens with DESIGN.md or record the divergence there, native Thai review, decide hosting, and (if approved) one more HyperFrames pass for a Thai loop.

## 10. Revision 2: more minimal (MW-LANDING2, owner decision D48, 29 Nov 2026)

Owner feedback: the animations are good, but the page was too dense. The page keeps every animation (hero two-dates card, one-in-five budget replay, wrong-formulation catch, live agent table, HyperFrames loop) and the serif display face, and is reduced to one idea per screen, following the t3.codes and traycer.ai pattern of large type, empty space and few words. Method and playbooks: the impeccable distill and quieter references; the detector reports only the known token drift against DESIGN.md plus the false cramped-padding finding on the pinned section.

What changed:
- Six sections became five: hero, review, catch, agent (table, then the loop), and one closing screen (download, then the measured results). The evidence section, the eight-module chips, the install-warning panel and the loop heading are gone as separate blocks.
- Behind a disclosure: why the system shows a warning (with checksum advice), and the recall and precision definitions with the no-benefit-claim limit. Visible by default: the H1 pass (+20.37 pp), "H2 failed", Track A pending, "No user study has been run yet", the disclaimer, the unsigned-installer note and every "Sample data" label.
- Boxes and chrome removed: no card panels, pills, chips, header rule, language box, replay and pause borders, table row rules, or the registered-result box. Status keeps an icon and a word. One filled button style remains; other actions are text links.
- Copy cut to headings of three to six words, one supporting line, and short labels. Registered values (66.85%, 26.62%, +20.37 pp, H2 failed, Track A pending) are unchanged.
- More space: section padding up to 176 px, hero headline up to 76 px, the hero card sits directly on the page.

Measured before and after (same method on both: Chromium headless, reduced motion so the final table state is counted, text of the whole page including collapsed disclosures):

| Measure | Before | After |
|---|---|---|
| Words, English (all text) | 681 | 369 (-46%) |
| Words, English (visible without opening anything) | 681 | 286 (-58%) |
| Words, Thai (Intl.Segmenter, all text) | 887 | 498 (-44%) |
| Words, Thai (visible without opening anything) | 887 | 401 (-55%) |
| Sections | 6 | 5 (plus 2 disclosures) |
| Bordered or filled boxes, first viewport (1440 x 900) | 9 | 4 (CTA, language underline, two chart marks) |
| Bordered or filled boxes, first 1800 px | 15 | 5 |
| Lighthouse 12.8.2, mobile EN: performance, accessibility | 99, 100 | 95, 94, 100 in three runs; 100 (the spread is total blocking time, 0 to 240 ms) |
| Lighthouse, mobile TH | 99, 100 | 98 to 99, 100; CLS 0 after the font fix below |
| Lighthouse, desktop EN and TH | 100, 100 | 100, 100 |
| First load, EN and TH | 126 KiB, 168 KiB | 113 KiB, 155 KiB |
| Overflow, 5 widths x EN and TH x motion allowed and reduced (20 runs) | 0 violations | 0 violations |

One regression found and fixed: the first Thai mobile run showed a layout shift of 0.089 (the download button wrapped when a late Latin weight arrived). The Thai reveal now waits for its fonts (1.5 s cap) and preloads that weight; the shift is 0 in two later runs.

Limits: single browser, one engine, Lighthouse performance varies by a few points between runs; the Thai copy was shortened without a native review; no user test, so "more minimal" is a design judgment checked by counts, not a measured effect on comprehension or conversion. The old 48 s motion video was removed because it showed the previous design; the filmstrip is regenerated. Screenshots in `landing/shots/` are new, plus `landing-en-1440-full-before.png` for comparison.


## 11. Revision 3: sketched instruments (MW-LANDING3, 29 Nov 2026)

Owner feedback after revision 2: the motion and the minimal layout are liked, but the graphics look like illustrations on a presentation slide (flat boxes, small charts and tables on a plain ground). Planner steer the same day: draw them in a sketching style (pen and ink, a draughtsman's or analyst's working notebook), drawn stroke by stroke, formal and precise, not cartoonish. Mode: Persuade. Evidence labels as before: **verified** (measured here), **inference**, **hypothesis**. Nothing was tested with users.

### 11.1 Direction and rationale

Thesis: the product's central idea is that a forecast must show where evidence ends. A hand-drawn instrument says that in its own material: the evidence is shaded in one pen direction, the uncovered gap is cross-hatched in another and in another ink, and a dimension line measures the gap the way a drawing does. The page keeps its dark drafting-paper ground (navy with a CSS grain tile) and the serif display face. Pen colours are the existing ones: pale ink, sky for evidence, amber for the gap, green and amber only for states.

Each signature moment became a full-bleed or close-up drawing instead of a small diagram in a box:

| Moment | Rev 2 | Rev 3 |
|---|---|---|
| Hero | Two dates, a bar and a hatched gap in a 920 px column | One drawing across the whole viewport: a ruled month axis (66 ticks), evidence shaded with back-slanted pen hatching, the end of evidence circled, the gap cross-hatched in amber with a dimension line and a 100 px "30 months", a flag on a pole for the launch. The hatch is drawn twice and the two drafts alternate, so the pencil "boils" slightly while the page rests |
| Review one in five | 100 square cells | 651 drugs (registered cohort) as pencil circles. They start as a drifting scatter across the whole stage, fly to a ranked 31 by 21 matrix (arc paths, short streaks), the top 130 (one in five, registered) are reviewed by a pen line sweeping down the rows, relevant ones are hatched green, and a hand-drawn bracket closes round the queue. Missed relevant drugs get amber double rings. Marks are redrawn from four variants seven times a second |
| Wrong formulation | Two text lines with a connector | A close-up of the source page (graph paper, grain, slight rotation, shadow) with unread lines pencilled in as squiggles, the candidate as a note card laid above it, both words marked with a marker stroke and circled, an arrow between them, a not-equal sign and a double underline, all drawn in pen order. The sheet settles toward the reader as it scrolls into view |
| Agent table | A table on the page and a rendered video loop | The product window drawn as a sketched wireframe (frame, bar, rail, row rules drawn as each row completes), with real text typed into it. Status tags and evidence chips are hand-boxed, skeleton rows are squiggles, a pen follows the caret. The window tilts back and settles flat on scroll |
| Headings and rule | None | A two-stroke amber pen underline under each section heading and a hand-ruled line above the measured results |

Registered values are set in clean type and are never sketched, because sketchiness can read as "provisional" (Boukhelifa et al., below). The sketch is the drawing, not the numbers.

### 11.2 Technique and licences

- Own code, no library: about 14.5 KB gzip of JavaScript in total. A small path generator makes wobbly lines, rough rectangles, overshooting ellipses, hatching and squiggles as SVG path strings with a seeded random source. Each stroke is revealed with `stroke-dashoffset` (`pathLength` 1) in pen order. Rough.js (MIT) was considered and not needed.
- The review field is Canvas 2D: 651 marks from four precomputed `Path2D` variants, glow-free, redrawn only when something moves or every seventh of a second. It runs only while its stage is on screen.
- Paper texture is one inline SVG noise tile in CSS (no image file). No new font. No third-party asset, no CDN. Licences: unchanged, the bundled Source Serif 4, Noto Serif Thai and Sarabun are SIL OFL 1.1 (see `fonts/LICENSES.md`).
- The lower two drawings (formulation, agent window) are built when they come within one screen of the viewport, which keeps first load light. The review stage uses `contain: paint` and a composited canvas.
- The rendered HyperFrames loop was removed from the page. It showed the old flat style and the live agent window replaces it. Its source stays in `hyperframes/` for the later 90 second demo clip and would need a re-render in the sketch style. Files deleted: `media/loop.mp4`, `media/loop-poster.jpg`.
- Reduced motion: nothing is hidden or animated. Every drawing is shown finished, the 651 marks sit in the ranked matrix with the queue reviewed and the bracket drawn, the table is full, the scroll pin and the tilt are removed, and Pause and Replay are hidden.

### 11.3 Evidence

External references, not measured on Market Window users (DOIs checked against Crossref on 29 Nov 2026):

| Source | Supports | Status |
|---|---|---|
| Wood, Kachkaev, Dykes (2012), [Sketchy Rendering for Information Visualization, IEEE TVCG](https://doi.org/10.1109/TVCG.2012.262) | Sketchy rendering of graphics is a usable stylistic choice for visualisation and changes how the viewer reads the work (more informal, draft-like). Supports using it for drawings and keeping registered values in clean type | External reference |
| Boukhelifa, Bezerianos, Isenberg, Fekete (2012), [Evaluating Sketchiness as a Visual Variable for the Depiction of Qualitative Uncertainty, IEEE TVCG](https://doi.org/10.1109/TVCG.2012.220) | Sketchiness works as a variable for showing that something is uncertain or incomplete. Supports hatching and a rougher line for the uncovered gap, and is the reason numbers are not sketched | External reference |
| Chevalier et al. (2016) and Bartram et al. (2003), see section 8 | Purposeful, staged motion; motion captures attention, so one focal sequence per moment and pausing off screen | External reference |

Named comparators: t3.codes and traycer.ai (large product-in-motion pattern, section 1) and Excalidraw (a hand-drawn diagram style in wide use; observed by name only, nothing copied). None of these was tested head to head. Whether a sketched style raises comprehension, trust or conversion for this audience is a hypothesis; the same papers warn it can lower perceived rigour, so a user study (not approved) is the only test.

### 11.4 Measurements (headless Chromium 158 on a shared Windows laptop, local static server without compression; single sessions)

Words. Page text counted with `innerText` after opening disclosures, EN by whitespace and TH by `Intl.Segmenter`. The only text change since revision 2 is the removed loop caption (12 English words; the Thai caption likewise), so rev 3 is lower than rev 2 by that caption. The figures recorded in section 10 (369 and 286 English, 498 and 401 Thai) came from a method I could not reproduce (the same method gives higher numbers for both revisions), so use the delta, not the absolutes.

| Measure | Rev 2 | Rev 3 |
|---|---|---|
| English, all text (opened) | 369 as recorded; 411 by the method below | 399 (segmenter), 381 by whitespace |
| English, visible without opening anything | 286 as recorded; 324 by the method below | 312 (segmenter), 298 by whitespace |
| Thai, all text (segmenter) | 498 as recorded | 499 (not lower by a caption because of the recorded-number mismatch; see note) |
| Thai, visible (segmenter) | 401 as recorded | 402 |

Note: rev 2 by the same method is the rev 3 count plus the loop caption (12 English words). The Thai counts above are within 1 word of the recorded rev 2 numbers even though the Thai loop caption is gone, so the recorded Thai numbers were probably taken with a slightly different scope; this is a limit of the comparison, and the copy itself did not grow. Added copy: none visible. The hidden definitions line is unchanged.

Performance (Lighthouse 12.8.2, simulated Slow 4G and 4x CPU for mobile, three runs EN, two TH, one each desktop):

| Measure | Target | Rev 2 | Rev 3 mobile EN | Rev 3 mobile TH | Rev 3 desktop EN, TH |
|---|---|---|---|---|---|
| Performance | 90 or more | 94 to 100 | 98, 99, 98 | 97, 97 | 100, 100 |
| Accessibility | 100 | 100 | 100 | 100 | 100 |
| CLS | under 0.05 | 0 to 0.002 | 0.0004, 0.006, 0.0004 | 0, 0 | 0.0001, 0 |
| TBT | | 0 to 240 ms | 100, 0, 70 ms | 120, 100 ms | 0, 0 ms |
| LCP | | 1.9 s | 2.1 to 2.2 s | 2.4 s | 0.6 to 0.7 s |
| First-load transfer | | 113 KiB EN, 155 KiB TH | 142 KiB | 184 KiB | 142 KiB, 184 KiB |

Weight: JavaScript 46 KB raw, 14.5 KB gzip (budget 150 KB); CSS 25 KB raw, 6.9 KB gzip; HTML 18 KB raw, 5.1 KB gzip; fonts 104 KB total as before. Earlier runs while other agents were using the machine gave mobile scores from 76 to 97 and one CLS of 0.076; the source of that shift was the instrument container whose CSS height default differed from the script's height, now identical (CLS 0.0004 to 0.006 in the runs above, and 0 shifts in four throttled repeat loads).

Frame timing (rAF deltas in headless Chromium with software rendering, 60 fps = 16.7 ms; this is a conservative proxy for a mid-range laptop with a GPU, not a device test):

| Moment | Desktop 1440 | Mobile 390 |
|---|---|---|
| Hero drawing, 6.5 s | 60.0 fps, p95 16.8 ms | 59.7 fps, p95 16.7 ms |
| Review scrub, 5 s of scrolling | 55 to 58 fps in the quiet runs (p50 16.7 ms, p95 16.8 to 33 ms); 48 fps in a run with other load | 52 to 60 fps |
| Agent window and typing, 8 s | 59.1 fps, p95 16.8 ms | 59.1 fps |

The canvas redraw costs about 3 ms of script per frame (measured), so the remaining cost is compositing. Before `contain: paint` and the composited canvas the same scrub measured 25 to 45 fps in this environment. Measurements on this shared machine vary from run to run, and one first-run frame took 0.5 to 2 s in some passes (first raster); that was not reproduced in the final runs.

Overflow and layout (bounding boxes of all rendered text, EN and TH, motion allowed and reduced, after scrolling every state; report in [checks/overflow-report.json](landing/checks/overflow-report.json)): widths 1440, 1280, 768, 390 and 360, 20 runs, 0 violations. A real overflow was found and fixed at 1280 (the registered numbers were 39 px wider than their column); 1024 and 960 were also checked once (0). Thai wraps the status tags inside the narrow table at 390 and 360 and stays inside the window.

Detector (impeccable): only the known token drift against DESIGN.md plus two advisories for grid and stripe backgrounds, which are deliberate here: the ruled hero sheet and the graph-paper source page are drawing surfaces, and the legend swatch hatch is a 14 px swatch. One advisory about a 5.4 px "months" label was a detector artefact (computed 14 px minimum is now enforced with `max()`).

### 11.5 Assets

New in [landing/shots/](landing/shots/): 1440 and 390 hero and full-page shots, EN and TH (1440 shots are lossy WebP at quality 84 to 88 because grain and hand hatching made PNG over 1.3 MB; 390 shots are palette PNG, all under 600 KB), `landing-review-sequence.webp` (five scroll states of the review moment), `landing-motion.webm` (1.3 MB, 1280 wide, about 32 s: hero drawing, review scrub, formulation catch, agent table), and `landing-en-1440-full-rev2.png` kept for comparison. Full-page shots are taken with reduced motion so every finished drawing is visible, since a pinned scroll scene cannot be shown in one still. The previous filmstrip and the "before" shot of revision 2 were removed.

### 11.6 Limits and next actions

- Hypotheses, not results: that the sketch style raises attention, trust or comprehension. It may also read as informal for a regulatory audience; the planner and owner should judge the full page, and the clean-type rule for registered values is the safeguard.
- Headless software rendering only; no real laptop or phone measurement, no screen reader pass, no native Thai review, Windows only, Lighthouse single sessions.
- The 651 marks and their outcomes are invented (35 relevant in the queue, 17 outside, about 27 percent and 67 percent), labelled "Illustration with invented candidates". Only 651, 130, 66.85 percent and 26.62 percent are registered.
- The impeccable reviewer subagents (finish and motion) were not spawned; the review was by the detector, captured frames, filmstrip and the measurements above.
- HyperFrames: a sketch-style 90 second demo clip is not rendered.
- Next: planner review of the full page against the owner's "stand out" feedback; decide whether to reconcile the landing tokens with DESIGN.md or record the divergence; optional Thai native review.
