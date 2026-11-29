# Product

<!-- impeccable:product-schema 1 -->

<!-- Written by the Product Owner (MW-VISUAL2) from the explicit brief, decisions D45 to D47 and the repository. No interview was possible in a delegated run, so facts below that the brief did not state are marked "inferred" and need owner confirmation. -->

## Platform

web

## Stack

Tauri v2 desktop shell with a TypeScript and Svelte front end (owner decision D47). The web build shares the same front end. Static HTML prototypes in `docs/design/prototypes/` are design studies, not the product build.

## Users

- **Business development lead** in a Thai generic or biosimilar company. Decides which drugs deserve a scarce review slot and when a launch window may close. Reads Thai first and English second (inferred).
- **FTO evaluator or patent analyst.** Prepares a counsel referral: reads original claim text, checks sources and escalates open questions. Time is scarce and every claim must trace to a document.
- **Investment committee and counsel (readers).** See the dossier and the referral. They need dated evidence, visible gaps and no unsupported conclusion.
- **Regulatory and R&D staff** (secondary). Use country-specific registration and formulation modules.

## Product Purpose

Market Window is "Pharmaceutical Opportunity Intelligence. From market signals to confident product decisions." It builds one dated, source-traced **Digital Product Dossier** per drug and a portfolio view that allocates a fixed number of review slots. It is not a chatbot. Eight modules sit inside a dossier: Market, Product Scout AI, Competitor, Scientific, Regulatory, Patent, FTO Workspace and Business Decision Studio.

Success means a reader can see, within seconds, what is known, what is dated, what is missing and who must check next. The registered model ranks; the language model reads, explains and drafts; a person verifies.

## Positioning

A neighbouring product could not truthfully copy these: the forecast abstains beyond its last supported date and draws the uncovered interval; every number carries a dated source; agent output stays a draft until a named person verifies it; the benchmark behind the ranking is registered and public (LOE-Bench, H1 PASS +20.37 pp, recall 66.85% and precision 26.62% at one review in five).

## Operating Context

Desktop application on Windows and macOS at 1280 by 800 and larger (D47 and the stack study). Thai and English ship together. Users read formal documents, export PDF dossiers, hand referrals to counsel and sometimes present on a projector. Public bring-your-own-key AI use, or use through MCP or A2A (D45). The deterministic answer works without a key.

## Capabilities and Constraints

- Open data only. The LLM never forecasts. No LLM output is ground truth.
- **No legal conclusions on screen.** Allowed reading words: matched, partial, no match found, not reviewed, for counsel. Never "clear", "safe", "infringes", "valid" or a traffic-light risk. Every page carries "Decision support only. Qualified counsel determines freedom to operate."
- No user-benefit or time-saving claims until a user study is approved and run.
- Em dashes and middle dots used as separators stay out of UI text. En dashes in numeric ranges are fine.
- Registered values are quoted exactly: recall 66.85%, precision 26.62% at one review in five; H1 +20.37 pp (95% CI +14.37 to +26.16).
- Open decision: which of the eight modules ship in the first release (PRD pending).

## Brand Commitments

- Name **Market Window** (D46). The earlier working name "Market Window Dossier" survives in the incumbent static app.
- The owner judged the **existing look** better than two redesign concepts: navy headings, off-white panels, hairline borders, chips and inline numbered references, Source Sans 3 with Noto Sans Thai. The owner's complaint is density, not identity (D47). Refinement preserves this identity.
- Formal, modern and impressive, in the register of a regulatory agency's reader rather than a startup dashboard (inferred from the incumbent look and the owner's rejection of direction A and B).

## Evidence on Hand

- Incumbent static app and landing page in the patent-to-pilot repository (`product/demo`, `product/site`), read-only there.
- UX audit `docs/research/UX-AUDIT.md`, feature study `docs/research/FEATURE-FEASIBILITY.md`, signature moments in UXREV-P1 (two dates on one card, one-in-five review budget, wrong-formulation catch, live agent filling a table).
- No user study exists. No real customer, logo, testimonial or Thai market figure exists; the design studies use fictional drug and company names and label sample data.

## Product Principles

1. **The dossier is the product.** One drug, one dated page. Chat is an input, never the surface.
2. **Show the gap.** Unknown and uncovered intervals are drawn, never filled with a guess.
3. **Evidence travels with the number.** A figure without a dated source does not appear.
4. **Draft until a person checks.** Agent rows are visibly provisional; sign-off belongs to a named reviewer.
5. **One question per screen.** Distil first: a reader sees the answer, then the evidence, then the detail.

## Accessibility & Inclusion

WCAG 2.2 AA minimum, including 1.4.11 control boundaries (3:1), 2.4.7 visible focus and 2.5.8 target size. State is never colour alone (icon, text label and colour). Thai is first-class: tone-mark safe line height, no uppercase transform, source text kept in its original language. Light and dark themes, reduced-motion support, keyboard operation of every control.
