# Visual study 2: refine the incumbent look (MW-VISUAL2)

Author: Product Owner (Claude Sonnet 5.5). Date: 29 Nov 2026. Status: design study for the PRD, not the product build. Decisions D45 to D47 apply. Skill: impeccable 4.12.0 (pinned, Apache-2.0). Files: [PRODUCT.md](../../PRODUCT.md), [DESIGN.md](../../DESIGN.md), [prototypes](prototypes/), [screenshots](shots/).

**Method banner.** ⚠️ DEGRADED: single-context. This was a delegated run, so the critique's Assessment A (design review) and B (detector and browser evidence) ran in one context by one agent, with A written before the detector output was read. No human interview was possible, so PRODUCT.md marks inferred facts. All scores below are self-assessed and untested with users.

**Decision.** The owner judged the existing look better than direction A and B. This study therefore follows "refinement preserves": it keeps the incumbent navy, off-white, hairline panels, chips, inline references and the Source Sans 3 with Noto Sans Thai pairing, and uses **distill** as the main move. The new look extends that identity to the dossier, portfolio and FTO review surfaces.

## 1. Critique of the existing look

Target: the static app and landing page in the patent-to-pilot repository, screenshotted headless at 1440 and 1280 px ([before, 1440](shots/before-demo-1440-th.png), [before, 1280](shots/before-demo-1280-th.png), [header stack](shots/before-header-stack-1440.png)).

**What earns its place.** Navy headings and bar give a regulator's-register tone. The off-white page with white, hairline panels is calm. Chips and inline `[n]` references make evidence feel attached to claims. Tabular numerals align every figure. Noto Sans Thai sits well beside Source Sans 3. None of this changes.

**What makes it feel heavy.** At 1440 by 900 the first screen holds a top bar, an amber notice, a mode bar, a facts line, a three-column workspace (queue, dossier, sources), a disclaimer box, seven tabs and a four-tile KPI strip. The dossier title starts 244 px down. The first viewport carries 550 words in 13 distinct font sizes (14 declared in the CSS). At 1280 px the tabs wrap. The detector found two one-sided accent bars (the 4px amber disclaimer border and the 3px selected-row stripe). The UX audit measured an empty-search border at 2.52:1 and English chrome inside Thai mode. The KPI strip is the hero-metric template: four equal tiles with no stated question.

### Design health score (Nielsen, 0 to 4)

| # | Heuristic | Before | After | Reason for the change |
|---|---|---|---|---|
| 1 | Visibility of system status | 3 | 3 | Dated headers kept. Agent strip and row counters added. |
| 2 | Match with the real world | 2 | 3 | Jargon (M3, B1, Track A t0) moved behind a details control; chrome translated. |
| 3 | User control and freedom | 3 | 3 | Pause, close, verify, flag, lock added. No undo yet. |
| 4 | Consistency and standards | 3 | 3 | One token set. Two side stripes removed. |
| 5 | Error prevention | 2 | 3 | Lock needs verify. Ambiguous and unmatched rows stay visible. No verdict words. |
| 6 | Recognition rather than recall | 2 | 3 | Module rail replaces wrapping tabs. Original text sits beside the claim element. |
| 7 | Flexibility and efficiency | 3 | 3 | Not designed here. Carried over. |
| 8 | Aesthetic and minimalist design | 2 | 3 | One bar, one answer card, six type sizes. FTO table still dense. |
| 9 | Error recovery | 2 | 2 | Not designed here. Carried over. |
| 10 | Help and documentation | 2 | 2 | Not designed here. Carried over. |
| **Total** | | **24/40, Acceptable** | **28/40, Good (edge)** | Gains come from 2, 5, 6 and 8. |

Cognitive load checklist: before, five failures (single focus, chunking, one thing at a time, minimal choices, progressive disclosure), so high. After, one borderline item (nine rail items, grouped 1, 5 and 3 so no group exceeds five), so low. Personas used: Alex (impatient analyst) and Sam (accessibility). Sam's red flags in the old look: weak control border, white-on-white focus ring on the selected language button. Both are fixed in the tokens.

## 2. What was distilled, and why

| Before | After | Why |
|---|---|---|
| Notice, mode bar and disclaimer stacked above content | One top bar. The legal sentence lives in a bottom bar on every screen and in a notice on the FTO page. | One disclosure per page, placed where the decision is made. |
| Queue, dossier and sources as three permanent columns | Rail and main on dossier screens. Sources open in a drawer. The queue becomes its own Scout screen. | Overview first, details on demand. |
| Seven wrapping tabs | Nine places in a rail, grouped 1, 5 and 3, count badges only where a person must act | Matches the owner's eight modules without wrapping at 1280. |
| Four equal KPI tiles | A launch window card, then a four-row facts box | The page answers one question first. |
| 13 to 14 font sizes | Six sizes, three weights | A seventh size means the hierarchy failed. |
| One-sided accent bars | Full border, tint and icon | Detector warning and craft floor. |
| Control border #9aa4b2 (2.52:1) | #7a8596 (3.73:1 on white, 3.42:1 on the page) | WCAG 2.2 1.4.11. |
| English chrome in Thai mode | Every label in both languages, source text kept in its original language | Thai is first-class. |

Measured effect on the first 1440 by 900 viewport in Thai: 550 words to 356, 129 text runs to 72, 13 font sizes to 6, dossier title from 244 px to 111 px ([before and after crop](shots/after-header-stack-1440.png), [after, 1440](shots/after-dossier-1440-th.png)). The new page has no queue or source column, so the content differs; the numbers show density, not equal content.

**What did not get simpler.** The FTO review table has six columns by design (claim element and original text must sit side by side). Nine rail items is more than the old seven tabs. Both were accepted because the owner's eight modules and the review task demand them.

## 3. How each signature moment is shown

1. **Two dates on one card** ([dossier-overview](prototypes/dossier-overview.html)). The Launch window card sets "Last supported US forecast date, 27 Nov 2028" and "Team launch target, 1 Mar 2029" at equal weight, with a dashed amber pill, "About 3 months with no forecast", between them. A time track repeats the same fact by position: navy for the supported span, amber hatching for the uncovered span. The text under it says nothing is forecast there and Thai demand is unknown.
2. **One review slot in five** ([portfolio-scout](prototypes/portfolio-scout.html)). The Review budget panel prints the registered values as paired horizontal bars: events found 66.85% against 46.48% for drug age alone, and reviewed entries with an event 26.62% against 18.51%. Below them, +20.37 pp (95% CI +14.37 to +26.16, H1 passed) and the sentence that this is a cohort result, not the chance for one drug. Each portfolio row says "Inside budget" or "Outside budget" beside its rank (130 of 651 entries fit the budget).
3. **The wrong-formulation catch** ([fto-review](prototypes/fto-review.html)). Row E quotes the court order in its original English with "ophthalmic solution 0.5%" highlighted beside the tablet claim element. The reading says "Formulation differs. The order concerns eye drops. It is not used as support for the tablet." The state is Flagged (icon, word, amber). The hand-off draft below keeps the tablet source, excludes the order and asks the DIP for the Thai national-phase record. Row F stays "No match found" and says it is not a finding about any Thai right.
4. **A live agent filling a table** (portfolio-scout). An agent strip above the table names the agent, the row in progress and says every row is a draft. Rows 1 to 8 are solid, row 9 types with a caret, rows 10 to 12 are skeletons, and a Pause button is always present. FTO rows C and D carry the dashed "Agent draft" state until a person verifies them. Reduced-motion users see the same static state.

## 4. Evidence and competitors

Each pattern below is an **external reference**: none was tested on Market Window users, so every claim that it helps readers is an **untested hypothesis**. The only measured result on these screens is the registered LOE-Bench numbers, which are a cohort result on historical data. Paper metadata was checked through Crossref and PubMed on 29 Nov 2026. DOI pages for the ACM and Journal of Vision papers block scripted requests, so those were verified by metadata, not by page load.

| Pattern | Primary paper | Named competitor or benchmark it borrows from | Status |
|---|---|---|---|
| Distilled screens, fewer simultaneous elements | Rosenholtz, Li and Nakano (2007), [Measuring visual clutter](https://doi.org/10.1167/7.2.17), J Vision: clutter measures relate to search performance, which supports removing banners and columns | Cortellis [Drugs to Watch](https://clarivate.com/drugs-to-watch/drugs-to-watch-listing/xarelto/), cited in UXREV-P1 as the one-drug constraint-date example (this run confirmed the link loads but could not read its script-rendered content) | External reference, untested here |
| Overview first, evidence in a drawer | Shneiderman (1996), [The eyes have it](https://www.cs.umd.edu/users/ben/papers/Shneiderman1996eyes.pdf), IEEE VL: overview first, details on demand | Elicit shows [supporting quotations per extraction cell](https://support.elicit.com/en/articles/14759154-systematic-reviews-in-elicit) | External reference, untested here |
| One question per dashboard page | Sarikaya, Correll, Bartram et al. (2019), [What do we talk about when we talk about dashboards?](https://doi.org/10.1109/TVCG.2018.2864903), IEEE TVCG: dashboards differ by purpose, so each page needs one | Cortellis constraint dates on a drug page, as documented in UXREV-P1 | External reference, untested here |
| Window track and paired bars encoded by position and length | Cleveland and McGill (1984), [Graphical perception](https://doi.org/10.1080/01621459.1984.10478080), JASA: position on a common scale is judged most accurately | UXREV-P1 documents Cortellis constraint-date forecasts. No uncovered interval is documented there, so the hatched gap is treated as original to Market Window (not a verified absence) | External reference. Gap display untested |
| Facts box instead of metric tiles | Schwartz, Woloshin and Welch (2009), [Using a drug facts box to communicate drug benefits and harms](https://pubmed.ncbi.nlm.nih.gov/19221371/), Ann Intern Med: a ruled benefits and harms box improved comprehension in two randomized trials | The format itself, not a software competitor | Measured in that paper for patients. Not tested for BD staff |
| Draft state, flag, lock, correction | Amershi et al. (2019), [Guidelines for Human-AI Interaction](https://doi.org/10.1145/3290605.3300233), CHI (G9 efficient correction, G10 scope services when in doubt, G11 explain why) | Harvey [review tables](https://www.harvey.ai/platform/review-tables) support cited, locked and incrementally reviewed cells | External reference, untested here |
| Agent progress above a table | Amershi et al. (2019), G1 (make clear what the system can do) and G2 (how well) | ChatGPT deep research [shows progress and editable plans](https://help.openai.com/en/articles/10500283-deep-research-in-chatgpt) | External reference, untested here |
| Calm, formal first impression | Lindgaard, Fernandes, Dudek and Brown (2006), [Attention web designers: you have 50 milliseconds](https://doi.org/10.1080/01449290500330448), BIT: appeal is judged in the first moments | The incumbent look itself, which the owner prefers | External reference. The owner preference is an opinion, not a test |

No paper here proves a time saving, an accuracy gain or a benefit for pharma users. The registered numbers describe the forecast model, not the interface.

## 5. Typography

Fonts stay Source Sans 3 and Noto Sans Thai (both SIL OFL 1.1; woff2 files and licence texts are bundled in `prototypes/fonts/`, digests recorded in the earlier UIBUILD receipt). The Thai root size is 17px against 16px for English, with body leading 1.7 and heading leading 1.4. Thai never uses uppercase, letter-spacing or italics, and dates use the Buddhist year. The first verification run found Thai timeline labels touching their tick lines; the track was made taller and the Thai leading raised, and the check was re-run clean. Details are in DESIGN.md.

## 6. Verification

Commands, all run headless against a local loopback server:

- `impeccable context` (launcher worked; no PRODUCT.md existed, so init was applied from the brief).
- `impeccable detect --json` on the old demo: 2 findings (both one-sided accent bars). On the prototypes after fixes: 0 warnings and 3 advisories. The advisory is the repeating-gradient hatch. It is kept deliberately, because hatching encodes "not covered" and has a table equivalent. Earlier runs flagged cramped chip padding and a pulsing status dot; chip padding was raised to 4px by 12px and the pulse was removed.
- `src/verify.py`: 3 pages by 7 combinations (1440 and 1280 px, EN and TH, light and dark) = 21 renders. For each: real fonts confirmed loaded, no page-level horizontal overflow, no text outside its block, no text rectangles overlapping another element's text, text contrast at least 4.5:1 (3:1 for large text) computed from rendered colours, targets at least 24 by 24 px. Result: 0 issues in 21 renders. Largest PNG 124 KB.
- Control boundary: #7a8596 gives 3.73:1 on white and 3.42:1 on the page; dark theme 4.15:1 and 4.57:1.
- I looked at the 1440 EN, 1280 TH and dark FTO renders, and the before and after crops.

## 7. Limitations

- Self-assessed, single-context critique, no user test, no screen-reader pass. The drawer, row states and agent strip are static prototypes in plain JavaScript, not Svelte components.
- The overlap check measures text against text. It does not catch a label touching a non-text mark; that was found by looking, which is why the timeline was re-spaced.
- The pixel contrast check skips gradient backgrounds (the hatch and shimmer carry no text).
- The old demo was screenshotted from the patent-to-pilot repository, which stays read-only. Its `fonts.css` embeds data URIs, so the before shots use the same fonts.
- Sample data only. The drug, company, patent and court order are fictional. Only 66.85%, 26.62%, 46.48%, 18.51%, +20.37 pp, 651 and 130 are registered values.
- Tauri on macOS (WebKit) was not tested.

## 8. Next action

Planner: review the three prototypes against the PRD scope and decide the module rail grouping and whether the FTO table loses a column at 1280. Product Owner, once the PRD is agreed: build the shell, launch window card, facts box, drawer and review table as Svelte components from these tokens, then run `audit` and `polish` on the running app and a user study on the two signature tasks.
