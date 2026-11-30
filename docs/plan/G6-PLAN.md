# G6 plan | Release five accessible document types

G6 closes after G3 and G4. On 30 November 2026 the owner authorized MW-G6-PREP against released G1/G2 data and the available G3 seed fixtures. The 10 preparation editions are drafts. The Product Owner builds the app entry points when the dependencies are ready. The planner reviews the final bytes and release evidence. [PRD §7 and §10](../prd/PRD-v2.md#7-five-documents-and-their-release-gate), [document system](../design/DOCUMENT-SYSTEM.md), [handoff](../../HANDOFF.md).

## Dispatch cards

| Proposed card | Owner | Write map | Acceptance |
|---|---|---|---|
| MW-G6-PREP | Codex Sol high | `documents/**`, this plan, `docs/receipts/MW-G6-PREP.md` | Deterministic G1/G2 render with admitted seeds, both forced profiles, bilingual extraction and pagination checks. |
| MW-G6-DATA | Codex Sol high | `documents/**`, narrowly assigned Rust/TypeScript export boundary and parity tests, own receipt. Confirm exact paths at dispatch. | Use the same selected G3/G4 projection as the app. Carry admitted sources, scope, status, remaining tasks and draft provenance into immutable data passed to the renderer. |
| MW-G6-UI | Product Owner | Assigned Svelte views, `app/src/lib/i18n.ts`, own receipt. Confirm exact paths at dispatch with G6-DATA. | Preview/download from Dossier and historical replay, FTO Workspace, and Portfolio. Open letter draft from referral or regulatory action with one route selected. Open proposal from Business Decision Studio. Show language, edition, scope, review state and attachment selection before export. |
| MW-G6-VERIFY | Codex Sol high, planner review | Assigned acceptance tests, scratch evidence bundle, own receipt. | Both profiles, content and screen parity, and human accessibility checks on final delivery bytes. Reconcile attachment and signature revisions when supplied. |

Use a stable export request containing release pin, cutoff, horizon, mode, selected stable drug or portfolio ID, locale and edition. Carry explicit replay reveal state on the app boundary. Projects with local assumptions use the desktop-local workflow with attachment allowlists. The default historical export opens only the default projection. Route-specific letter drafts use one addressee and blank signer fields. The preparation CLI is an offline renderer for approved inputs and the default historical dossier. Release wiring, confidential input, signed output and the explicit reveal export belong to later cards. External research supports attribution and reproducible input capture. Product evidence still comes from the tests below. [Rashkin et al., attribution evaluation](https://aclanthology.org/2023.cl-4.2/), [ReproZip](https://www.usenix.org/conference/tapp13/technical-sessions/presentation/chirigati), [Harvey Review Tables](https://www.harvey.ai/platform/review-tables).

## Release fixtures

| Type | Preparation fixture | Release evidence after dependencies |
|---|---|---|
| Digital Product Dossier | Edoxaban from the named Track A pack. M3 calibrated display and exact forecast locator. Default moxifloxacin historical view with archive-only citations. | G3 module and screen/PDF parity for top ten per horizon plus a boundary or unknown case. Compare date, mode, evidence IDs and missing fields. Verify replay default never leaks later locators and that explicit reveal is labelled. |
| FTO evidence pack | Thai Edoxaban scope and open tasks with an explicit missing comparison. | G3/G4 formulation conflict and parent dependency. Include admitted original claim text, dated acts and search, reviewer comments and evidence gaps. A flagged formulation cannot support a claim in the export. |
| Hand-off letter | One selected route per edition. Fictional private-company sender. Blank signature. | DIP, Thai FDA and counsel independently tested in Thai and English. Verify addressee and enclosure isolation, correct recipient verification, sender review state and G4 draft provenance. |
| Product Investment Proposal | Edoxaban's dated fictional THB base, downside and delayed scenarios from G3A. Recompute from saved assumptions. | Verify calculations and the saved local decision owner, milestones, stop conditions, approval and draft provenance where relevant. Test confidentiality and cancellation. |
| Portfolio screening report | All 130 selected rows in the 24-month 651-drug public roster, with repeated headers. Exercise the 12-month edition separately. | Reconcile screen and export by stable ID and weight. Exercise boundary ties, local unmatched rows, pending decisions, deferrals and owners. |

Format references support fixture design. They establish no measured head-to-head, user benefit or agency acceptance.

| Workflow or check | Primary evidence and named reference |
|---|---|
| Dossier and prospective US context | The first-generics cohort supplies the US approval endpoint context. ICH M4 CTD benchmarks the navigation and source hierarchy. [First-generics cohort](https://pubmed.ncbi.nlm.nih.gov/33982425/), [ICH M4](https://database.ich.org/sites/default/files/M4_R4__Guideline.pdf) |
| FTO and hand-off | Attribution experiments support checking that cited evidence supports the exact statement. WIPO and MedsPaL benchmark scope and medicine/territory lookups. The DIP and Thai FDA forms benchmark route separation. [Rashkin et al.](https://aclanthology.org/2023.cl-4.2/), [WIPO public-domain workflow](https://www.wipo.int/edocs/pubdocs/en/wipo_pub_1062.pdf), [MPP MedsPaL](https://medicinespatentpool.org/what-we-do/medspal), [DIP forms](https://ipthailand.go.th/th/patent-007.html), [Thai FDA forms](https://drug.fda.moph.go.th/gen-form) |
| Investment and portfolio comparisons | Drug Facts Box trials support testing comparable summary tables. The Five Case Model benchmarks options and affordability. LOE-Bench Track A benchmarks the exact queue and review capacity. [Schwartz et al.](https://pubmed.ncbi.nlm.nih.gov/19221371/), [Five Case Model](https://www.gov.uk/government/publications/guidance-on-developing-business-cases/guidance-on-developing-business-cases-for-projects-and-programmes), [Track A release](https://doi.org/10.5281/zenodo.24629100) |
| PDF and Thai shaping | HarfBuzz's documented glyph-to-character mapping explains the need for independent extraction checks. The W3C Thai Layout Requirements and the veraPDF machine profiles benchmark Thai layout and dual conformance respectively. [Hosny](https://www.tug.org/TUGboat/tb40-1/tb124hosny-harfbuzz.pdf), [W3C Thai Layout Requirements](https://www.w3.org/TR/2024/DNOTE-thai-lreq-20240430/), [veraPDF](https://docs.verapdf.org/cli/validation/) |

Keep the PRD claim register in force. Report pending outcomes and the exact US endpoint with any M3 estimate. Show denominators and equal-budget context if historical benchmark rates are added later. Resolve missing or unavailable evidence to an explicit state. Every FTO-related document carries the standing disclaimer. [Claim register](../prd/PRD-v2.md#claim-register-for-screens-exports-agent-responses-and-publicity).

## PDF and manual release checks

Use PDF/A-2u for Unicode-backed archival text on PDF 1.7. Evidence manifests travel alongside the document, so arbitrary embedded attachments under PDF/A-3 bring no requirement for this workflow. Use PDF/UA-1 on the same bytes. Run veraPDF with `--flavour 2u` and `--flavour ua1` and retain the complete machine reports. Revalidate the actual bytes after signing or processing. [PDF Association dual conformance guidance](https://pdfa.org/resource/conforming-to-both-pdf-a-and-pdf-ua-best-practice-guide/).

Manual checks are **NOT_RUN** in MW-G6-PREP. For release, record viewer, platform, assistive technology and version, fixture, exact PDF SHA-256 and the observed result for each item.

1. Open all editions with a screen reader, for example NVDA with Acrobat on Windows. Verify title and opening language. Navigate headings and confirm reading order against print and the app.
2. Hear representative Thai/English switches, digits, Thai personal-name-length synthetic text and mixed-script dosages. Search for Thai words with tone marks and sara am, then copy them into a plain-text editor and compare the spelling and combining marks.
3. Use the keyboard to traverse links, headings and any editable fields. Read link names, their destinations and focus order. Confirm no keyboard trap and that forum or archival links identify their evidence.
4. Navigate table cells by row and column. Verify associations after page breaks, repeated headings, units, rank and weight. Hear figure alternatives and confirm that the same numbers are available as text.
5. Review each rendered page at print size. Inspect Thai mark placement, clipping, row breaks, white space, legibility in greyscale and page numbering. Verify draft and signer state, route and enclosure list. Confirm headings and first relevant rows stay together.
6. Reconcile the issue and cutoff dates, selected identifiers, evidence IDs, draft provenance and unavailable states across both languages. Archive the machine reports, manual results and final digest manifest with the exact approved editions.

The planner closes G6 once later cards meet the release fixtures and these checks. A preparation PASS covers its specified data and test conditions.
