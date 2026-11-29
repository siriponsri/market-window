# Market Window visual direction (MW-VISUAL)

Author: Product Owner (Claude Sonnet 5.5). Date: 29 Nov 2026. Status: design study for the PRD, not the product build. Decisions D45 and D46 apply. Concepts: [direction-a.html](concepts/direction-a.html), [direction-b.html](concepts/direction-b.html). All data on the concepts is labelled sample data, except the registered values (recall 66.85%, precision 26.62% at one review in five, H1 +20.37 pp), which are quoted exactly from the LOE-Bench registration.

## 1. Why the reference screens read as formal, modern and impressive

I studied the eight owner screenshots (third-party, not copied here). Six patterns recur.

1. **One dominant number per tile.** The market dashboard and the RIMS overview lead with a large figure, a small label and one line of context. 
2. **A strict card grid on a quiet ground.** White panels with a hairline border and soft shadow sit on a pale tinted background. Panel titles are all one size and weight, so structure comes from spacing, not decoration.
3. **Colour carries meaning, not mood.** The claim chart uses green and orange chips for coverage. The workbench uses a heat scale in the table. Colour is spent where a decision is needed.
4. **Chips and pills as the unit of state.** Synapse uses grey topic chips and a toggle for alerts. The claim chart uses lettered element chips. Small, repeated objects make dense screens scannable.
5. **Charts are direct-labelled.** The bar and growth chart prints the value on each bar. The scenario summary uses a tooltip card. Few gridlines, no 3D.
6. **Time is drawn as a spatial axis.** The patent family view places filings on a dated axis with arrows between them. A date becomes a position, not a string.

Faults we avoid: the market dashboard's five pastel hues carry no meaning, the workbench has weak hierarchy, and the RIMS screen mixes many panel styles.

## 2. Design principles

1. **The dossier is the product.** One drug, one dated, versioned page. Chat is an input method, never the surface.
2. **Evidence travels with every number.** Every figure or row can carry an evidence chip with source and date. Unsourced values do not appear.
3. **Show the gap.** The model abstains beyond its last supported date. The window panel draws that gap as a hatched band and never fills it with a guess.
4. **State is never colour alone.** Verification states and claim coverage use an icon, a text label and a colour.
5. **Agent work is visibly provisional.** Agent rows are drafts until a person verifies them. The interface shows who did what and when.
6. **No legal conclusions on screen.** Wording is limited to "matched", "partial", "no match found", "not reviewed", "for counsel". Every page carries the sentence "Decision support only. Qualified counsel determines freedom to operate."
7. **Thai first-class.** Thai and English ship together, with line-height and width allowance for Thai (see section 5).
8. **Restraint.** One accent, one warning colour (amber, for the gap and counsel items), neutral otherwise. No em dashes or middle dots in UI text.

## 3. Two candidate directions

### Direction A: regulatory-grade navy and white

Calm and print-friendly. A solid navy header, white cards with a navy top rule, a tab row beneath. It suits an IS2 committee and counsel, and it translates directly to the PDF dossier. Light is the default; a dark theme is available.

| Token | Light | Dark |
|---|---|---|
| Background | #F3F5F9 | #0A1424 |
| Surface | #FFFFFF | #101C32 |
| Line | #DCE2EC | #24334F |
| Ink / head | #1B2740 / #0B2545 | #E5ECF8 / #FFFFFF |
| Muted text | #66748C | #8E9DB8 |
| Accent | #1F5FBF | #6FA3F0 |
| Gap and warning | #B05A00 on #FFF4E2 | #F2B15E on #2A1E0D |
| Verified | #17693F on #E6F4EC | #6FD3A0 on #0F2A20 |

Typography: **IBM Plex Sans Thai** (SIL OFL 1.1, Thai and Latin in one family) as the primary face, with IBM Plex Sans (OFL 1.1) for Latin. Sizes: page title 30 px, tile value 26 px, panel title 15 px, body 13 to 14 px, meta 11 to 12 px. Tabular numerals everywhere a figure is compared.

### Direction B: deep intelligence, dark-capable

A left icon rail, soft gradient glows, rounded 14 px cards, a gradient accent from blue to violet, and a view switch between the Dossier and the Product Scout portfolio board. Dark is the default; light is available. It suits a live working session and the 90-second demo clip.

| Token | Light | Dark |
|---|---|---|
| Background | #F2F4FA | #070B17 |
| Surface | #FFFFFF | #0F1630 |
| Line | #E0E5F2 | #222C52 |
| Ink / head | #1A2036 / #0E1530 | #E7ECFB / #FFFFFF |
| Muted text | #626C8B | #8F9BC2 |
| Accent | #3257E8 (to #7A5AF8) | #5CC8F2 (to #9A85FF) |
| Gap and warning | #B45A00 on #FFF3DF | #F6B65F on #2B1F0B |
| Verified | #0F7A4B on #E3F6EC | #6FE0A8 on #0C2A22 |

Typography: **Inter** (OFL 1.1) for Latin with **Anuphan** (OFL 1.1, Thai) as the paired Thai face. Fallback stack in both directions: Leelawadee UI, Noto Sans Thai (OFL 1.1), Segoe UI. **Sarabun** (OFL 1.1) suits print reports.

### Recommendation

Use **A's structure for the PDF dossier and for counsel-facing pages, and B's shell for the working application**. The two share one token system, so this is a theme switch, not two products. This is a judgement, not a tested result.

## 4. Grid, layout and data visualisation

- **Grid.** 12 columns, 16 px gutter, content width 1344 px (A) or the stage beside a 72 px rail (B). Row pairs 7+5 or 8+4, then 7+5 or 6+6, then a full-width strip. Below 1180 px every panel stacks.
- **Hierarchy.** Level 1: dossier title and the KPI row. Level 2: market window. Level 3: evidence panels. Level 4: scenario strip. The window panel is the largest and sits first because it is the product's central question.
- **Chart rules.** Direct labels, a single accent, hatching for "not supported", no 3D, no gradient fills inside the data area, no dual axes without a stated reason (the dashboard reference uses one; we avoid it).
- **Timeline.** Patent bars run from filing to the recorded term end. A diamond marks the priority date. A dashed vertical line marks the user's target launch year. Pending families use diagonal hatching.

## 5. Component inventory

| Component | Purpose | Source of the pattern (competitor) |
|---|---|---|
| KPI tile | One number, one label, one line of context, optional evidence chip | [Data Intelligence DMI360 market dashboard](https://www.datamintelligence.com) (large value tiles); we drop the gradients |
| Evidence chip | Source name plus date on any figure or row; tap to open the passage | Elicit supporting quotes ([blog](https://elicit.com/blog/systematic-review)); Harvey Review Tables source links ([page](https://www.harvey.ai/platform/review-tables)) |
| Verification state pill | Verified, Agent draft, For counsel, Not started, each with icon and text | Harvey Review Tables verify, flag and lock model (same page) |
| Window gauge and window track | Target launch, last supported date, uncovered gap in months | No direct competitor. Original to Market Window; abstention comes from LOE-Bench (untested with users) |
| Patent family timeline | Priority, filing and term end per family against the target year | The family timeline in the owner reference (tool not identified in the screenshot); [Synapse by PatSnap](https://synapse.patsnap.com) chips for family status |
| Claim element chart | Lettered chips with coverage icon for each claim element and candidate | The claim chart in the owner reference (tool not identified); PatSnap Eureka FTO flow ([vendor blog](https://eureka.patsnap.com/resources/blog/rd-blog/ai-freedom-to-operate-analysis-patsnap-eureka/)) |
| FTO checklist | Items with owner, date and state; progress meter | Harvey Review Tables |
| Scenario table and strip | Launch scenarios side by side with deterministic outputs | Portfolio scenario comparison in the owner reference (tool not identified) |
| Watchlist alert | Toggle plus recent alerts; each dossier is watched automatically | "Set Alert" toggle in [Synapse by PatSnap](https://synapse.patsnap.com); DrugPatentWatch and Cortellis alerts (secondary sources) |
| Portfolio board | Ranked candidates in stage columns with a mini window bar | Kanban board pattern; the registered ranking supplies the order. Registration and submission tracking tiles resemble [AmpleLogic RIMS](https://www.amplelogic.com) |
| Live agent strip | Agent progress, current row and pause control | ChatGPT deep research progress ([FAQ](https://help.openai.com/en/articles/10500283-deep-research-faq)); Harvey Review Tables agent-built tables |

## 6. Motion and the "live agent filling a table" moment

Motion shows work in progress and nothing else. Direction B demonstrates it on the competitor table.

1. The user asks, or opens a dossier. An **agent strip** appears above the table with a pulsing dot, "Agent is filling this table", the row count and a Pause button.
2. Completed rows are solid and carry their evidence chips. The **current row types** its value with a blinking caret. **Pending rows are shimmer skeletons.**
3. Every row remains a draft until a person verifies it. The strip says so.
4. When the run ends, the strip collapses to a quiet line ("Updated by agent, 2026-11-28") and the dossier version increments.

Timing: pulse 1.6 s, caret 1 s, shimmer 1.4 s. All animation stops under `prefers-reduced-motion`; the static state still reads correctly (the screenshots show it).

## 7. Accessibility and Thai typography

- Verification and coverage states use icon, label and colour. Chips have text alternatives.
- Thai labels need extra width, so panels use wrapping labels and Thai disables uppercase transforms.
- Body line-height is 1.5 so Thai tone marks are not clipped.
- Focus rings are a 2 px accent outline. Contrast was designed for AA but has **not** been measured with a tool (limitation).

## 8. Evidence base (planner evidence rule)

Primary papers and their use. Each is an external reference. None was tested on Market Window users, so every design claim here is an untested hypothesis until a user study is approved and run.

| Paper | Supports | Status |
|---|---|---|
| Cleveland and McGill (1984), [Graphical Perception, JASA](https://doi.org/10.1080/01621459.1984.10478080) | Position and length encode quantities more accurately than area or colour. We encode the window and family timelines by position and length | External reference |
| Bateman et al. (2010), [Useful Junk? CHI](https://doi.org/10.1145/1753326.1753716) | Embellishment did not harm comprehension and aided memorability, so a restrained visual identity is safe; chart junk is not required for impact | External reference |
| Sarikaya et al. (2019), [What Do We Talk About When We Talk About Dashboards? IEEE TVCG](https://doi.org/10.1109/TVCG.2018.2864903) | Dashboard genres and the need for a clear purpose per page. Supports the dossier as a decision dashboard with a single central question | External reference |
| Lindgaard et al. (2006), [Attention web designers: you have 50 milliseconds, BIT](https://doi.org/10.1080/01449290500330448) | First visual impressions form quickly and track perceived appeal, motivating the "dominant number" tiles and a calm header | External reference |
| Reinecke and Gajos (2014), [Quantifying Visual Preferences Around the World, CHI](https://doi.org/10.1145/2556288.2557052) | Visual complexity and colourfulness drive appeal and vary by region and age; supports a low-colour system for an international, formal audience | External reference |

No measured head-to-head result exists between Market Window and any competitor on any component. Hypothesis to test: users state the launch gap and open FTO items faster and with fewer errors than on a competitor screen. No such study is approved.

## 9. Licences and constraints

| Font | Licence |
|---|---|
| IBM Plex Sans Thai, IBM Plex Sans | SIL Open Font License 1.1 |
| Inter | SIL Open Font License 1.1 |
| Anuphan | SIL Open Font License 1.1 |
| Noto Sans Thai | SIL Open Font License 1.1 |
| Sarabun | SIL Open Font License 1.1 |

The concepts link these fonts from Google Fonts and fall back to system fonts offline. Production should self-host them. No third-party logos, screenshots or text are included.
