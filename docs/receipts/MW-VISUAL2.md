# Receipt: MW-VISUAL2 (visual study 2, refine the incumbent look)

Owner of the card: Product Owner (Claude Sonnet 5.5, medium). Date: 29 Nov 2026. Decisions D45 to D47. No git command was run in this repository; the planner commits after review.

## Decision

Follow the owner's judgement that the existing look is better and only too dense. Use impeccable's "refinement preserves" rule with **distill** as the main move. Keep navy #0b2545, off-white page, hairline 4px panels, chips, inline references and Source Sans 3 with Noto Sans Thai. Replace the banner stack, three-column workspace, seven wrapping tabs and four KPI tiles with one top bar, a module rail, one answer card and a facts box, and move sources into a drawer. Both earlier concepts (direction A and B) are not carried forward.

## Evidence

- **Skill.** impeccable 4.12.0, pinned copy under `.claude/skills/impeccable/` (see `docs/receipts/SKILL-IMPECCABLE.md`). Playbooks read: init, document, critique and its rubric, distill, typeset, layout, visualize and craft-floor, plus the Operate mode note in SKILL.md. The Windows launcher `impeccable.cmd context` ran (no PRODUCT.md existed). A human interview was impossible in a delegated run, so PRODUCT.md was written from the brief and marks inferred facts. The critique ran as a degraded single-context pass and says so in its banner.
- **Commands run.** `impeccable.cmd context`; `impeccable.cmd detect --json` on the old demo (2 findings, both one-sided accent bars) and on the prototypes (first run: cramped chip padding, pulsing dot, hatch advisory; after fixes: 0 warnings, 3 advisories for the intentional hatch). `src/verify.py` (Playwright, headless Chromium, loopback server): 21 renders, 0 text overflow, 0 text overlap, 0 text contrast below WCAG 2.2 AA, fonts loaded. A separate headless interaction test confirmed verify, lock, drawer with Esc, language switch, theme switch and pause, with no console errors.
- **Measured.** First 1440 by 900 viewport in Thai, before and after: words 550 to 356, text runs 129 to 72, font sizes 13 to 6, dossier title from 244 px to 111 px. Control border 3.73:1 on white and 3.42:1 on the page (was 2.52:1); dark 4.15:1 and 4.57:1. Nielsen score 24/40 before, 28/40 after (self-assessed).
- **Papers verified** by Crossref or PubMed metadata on 29 Nov 2026: Cleveland and McGill 1984, Rosenholtz et al. 2007, Shneiderman 1996, Sarikaya et al. 2019, Amershi et al. 2019, Lindgaard et al. 2006, Schwartz, Woloshin and Welch 2009. Competitor links return HTTP 200 (Cortellis, Harvey, Elicit, OpenAI help). The Cortellis page content is script-rendered and was not read; it is cited as UXREV-P1 documents it.
- **Registered values quoted exactly:** recall 66.85%, precision 26.62% at one review in five, age baseline 46.48% and 18.51%, H1 +20.37 pp (95% CI +14.37 to +26.16), 651 drugs and 130 in the review budget. Everything else is labelled sample data with fictional drug, company, patent and order names.
- **Fonts and licences.** Source Sans 3 and Noto Sans Thai, SIL OFL 1.1, copied unchanged from the incumbent demo. SHA-256 digests are in the earlier UIBUILD receipt (patent-to-pilot `docs/loe-bench/receipts/UIBUILD.md`). OFL texts are beside the woff2 files.

## Files written

- `PRODUCT.md`, `DESIGN.md` (repository root).
- `docs/design/VISUAL-STUDY-2.md` (2,390 words).
- `docs/design/prototypes/`: `dossier-overview.html`, `portfolio-scout.html`, `fto-review.html`, `mw.css`, `mw.js`, `fonts/` (3 woff2 and 2 OFL texts), `src/build.py` (generator, standard library only), `src/verify.py` (screenshots and checks).
- `docs/design/shots/`: 21 prototype renders (3 pages, 1440 and 1280, EN and TH, plus dark at 1440 EN, 1440 TH and 1280 TH), `before-demo-{1440,1280}-th.png`, `after-dossier-{1440,1280}-th.png`, `before-header-stack-1440.png`, `after-header-stack-1440.png`. Largest PNG 124 KB.
- This receipt.

## Limitation

- Self-assessed, single-context critique with no user test and no screen-reader pass. Visual preference is the owner's opinion, not a measured result. No claim of user benefit or time saving is made.
- Prototypes are static HTML with plain JavaScript, not Svelte components. The drawer, row states and agent strip are illustrative.
- The text overlap check does not detect text touching a non-text mark; that was caught by looking. Gradient backgrounds are skipped by the pixel contrast check.
- The `detect` advisory on the hatched uncovered interval is kept on purpose (data encoding with a table equivalent).
- Not done: `.impeccable/design.json` sidecar, impeccable hooks (left off; a `CONTEXT_STALE` notice about the missing hook was reported but not acted on), macOS WebKit check, audit and polish on a running app (no app exists yet).
- The old demo was served from the read-only patent-to-pilot repository to take the before shots; the temporary server was stopped.

## Next action

Planner: review the prototypes and the study against the PRD scope; decide the rail grouping and whether the FTO table drops a column at 1280. Product Owner after the PRD: build the shell, launch window card, facts box, evidence drawer and review table as Svelte components from the DESIGN.md tokens, then run `audit` and `polish` on the running app and plan a small user study on the two signature tasks (the two-dates card and the formulation flag).
