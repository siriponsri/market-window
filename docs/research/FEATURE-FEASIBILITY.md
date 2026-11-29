# Which drug deserves the next review slot?

**MW-FEAT | Co-planner proposal | 29 November 2026 | For owner and planner review**

A Thai generic manufacturer considering a tablet for 2029 needs three answers before committing to development. Which US approval window has evidence? Which facts apply to this presentation in Thailand? Which missing record warrants a specialist's time? Start the Digital Product Dossier with those questions. Let BD record a decision to investigate, defer or refer, and let regulatory staff reopen it when a source changes.

## What the research establishes

The registered M3 ranked drugs for **first final US generic approval**. At the 24-month horizon, historical annual cutoffs covered 4,639 drug-cutoff rows, 771 drugs and 368 event rows. With 924 review slots (20% capacity rounded down per cutoff), recall was 66.85% and precision 26.62%. H1 passed against label-only B1 (+20.37 percentage points recall, 95% interval +14.37 to +26.16). H2 failed against M1 (+1.36 points, interval -2.20 to +3.01). H3 is descriptive. The tested LLM arm L1e achieved 12.36% recall. These are measured head-to-head results for one historical task. The LLM never forecasts. Prospective outcomes, Thai launch timing and the value of a review slot to a firm are unmeasured. Evidence locators and snapshot hashes are in the [card receipt](../receipts/MW-FEAT.md).

C4 found no estimable full national Medicaid ingredient totals. C4b's entry-adjusted forecasts worsened reimbursement MAE against carry-forward on both paired endpoints. The mapped subset is retrospective, with unverified historical vintages. EVP built six development dossier fragments, found family leads for 17/17 selected US grants, and verified Thai patent status and Thai registration in 0/6 cases each. C10 user study is **NOT_RUN**. No measured benefit, time saving or vendor comparison follows from those counts.

## Sources and release rights

The short names below identify the exact inputs in the module proposals. “Unknown” calls for a dated source request. A missing country or drug row stays unknown. An open licence permits specified uses of content. Product publication also requires the edition, exact locator, attribution and content digest for the rows actually used.

| Source | Geographic scope, access and update cadence | Commercial use and redistribution decision |
|---|---|---|
| [Orange Book][ob] and [FDA shortages][short] | US only. Orange Book API/monthly and bulk ZIP for approved drug products, applicants, listed patents and exclusivities. Shortage API/daily, with dated status and presentation. | Use openFDA fields under public domain/CC0 unless excepted. Commercial copying and redistribution permitted for covered fields. Preserve FDA edition and distinguish applicant-supplied listings. [openFDA licence][fdalic] |
| [CMS State Drug Utilization Data][cms] | US Medicaid outpatient prescriptions and reimbursement. Quarterly observations in bulk annual files with revisions and suppression. | C4 records the US government-works basis. Use government-produced facts and aggregates with attribution. Do not assume a blanket international licence for third-party material on federal sites. [Federal policy][fed] |
| [Thai e-GP contracts, FY 2568][egp] | Thailand. Annual fiscal-year extract, bulk CSV and keyed REST API. Catalogue says no refresh after collection. Project ID, title, winner and agreed amount. | Catalogue states Creative Commons Attributions. Commercial reuse and redistribution with credit under BY, version unspecified. Pin terms before packaging. Project totals seldom identify quantity or a single medicine. |
| [World Bank / IDF diabetes prevalence][wdi] | US, Thailand and other ASEAN countries where reported. Country-period CSV/XML/Excel, by Atlas edition. Age denominator 20 to 79. | This indicator explicitly carries CC BY 4.0. Commercial reuse and redistribution with attribution, licence and change notice. Use only for relevant indications. |
| [Thai FDA manufacturing licensees][thm] and [NDI][ndi] | Thailand. Licensees via catalogue/CSV/XLS, refresh unknown. NDI product records via manual web lookup, cadence unknown. NDI timed out during this check. | Licensee catalogue says “Open Data Common”, exact instrument unresolved. NDI reuse and redistribution unknown. Link or request the official record. Hold both out of commercial redistribution until terms are resolved. |
| [Singapore HSA therapeutic products][sg] | Singapore only. CSV and catalogue API, updated every six months. Licence number, holder, manufacturer, ingredient, route, form and strength. | Singapore Open Data Licence 1.0 permits attributed commercial use and distribution subject to its exclusions and sublicensing terms. Include dataset, source, access date and licence. [Licence][sglic] |
| [ChEMBL][chem] | International chemistry and bioactivity by molecule, target and assay. API and release dumps. Versioned releases without a fixed interval assumed here. | CC BY-SA 3.0 permits commercial redistribution with credit and share-alike for adaptations. Distribute an attributable extract with its own licence notice. |
| [ClinicalTrials.gov][ct] | International registered studies including sites in the US, Thailand and other ASEAN countries. API v2/exports. Use each record's last update, refresh interval unconfirmed here. | NLM terms apply across formats. Sponsor materials may have third-party copyright. Use identifiers and linked factual metadata, credit source and date. No blanket commercial republication of narrative or attachments. [Terms][ctlic] |
| [FDA product-specific guidances][psg] and [ASEAN pharmaceutical guidelines][asean] | US guidance by ingredient/form/route, ASEAN regional guidance by edition. Web documents/PDF, event-driven revisions. Local adoption requires country authority evidence. | Link to edition and section. Federal works policy applies to FDA-authored content. ASEAN commercial and redistribution rights unverified. No bundled regional PDFs. |
| [Google Patents Public Data, IFI/Google][gpat] and [Thai DIP search][dip] | BigQuery table with international bibliography and US full text. Cadence unverified. TH/ASEAN family coverage incomplete. Thai register is a manual route, cadence unknown, HTTP 403 during check. | Named Google table CC BY 4.0 allows commercial redistribution with credit and indication of changes. Check underlying text notices before shipping claim extracts. DIP use/redistribution unverified. No automated fallback through [PATENTSCOPE][wipo], whose service restricts automated queries. |

Three exclusions matter for an openly distributable product. [IHME GBD 2021][gbd] free tools grant noncommercial use. [DrugBank][drugbank] requires permission for commercial product use. [Lens API][lens] limits trial access and requires a separate arrangement for commercial integration. Do not bundle their data, embeddings or extracts on free terms. A provider key authorizes model access only.

## Eight modules and proposed acceptance goals

Each **goal** below is a proposed, hand-checkable acceptance test. “Built” describes a predecessor artifact. Each paper and competitor is an external reference for the named workflow. All new interactions and business benefits are hypotheses.

### 1. Market Intelligence

**Job.** BD needs to distinguish observed purchasing activity, shortage and disease burden before claiming an opportunity. Must show the last observed period, unit, payer and country. Compute historical mapped Medicaid prescription and reimbursement series, deduplicate e-GP contracts by project ID, show matching tender titles for human confirmation, and give FDA shortages and WDI prevalence separate rows. The LLM can explain why a reimbursed US prescription, a Thai contract award and a person with diabetes have different denominators. No open national Thai ingredient-level sales series was verified. Accept the firm's own units and net prices with channel, period and coverage, kept private. Later add item-level tender prices only with pack, quantity and currency. C4/C4b measured the limitations. [US price and competition study][prices] informs price definitions. [IQVIA MIDAS][iqvia] is the sales measurement comparator.

**Goal.** In a fixture with two copies of one award, one multi-drug tender and one suppressed quarter, count the award once, leave the multi-drug amount unallocated and show a gap in the series. Withhold national sales estimates.

### 2. Product Scout AI

The open-data route for this module is the monthly US Orange Book plus the approved, dated M3 release. Load an immutable public queue snapshot at its issue date. Model release cadence and downstream rights for each packaged input require confirmation from its manifest. Offer the official release as a reference until the selected snapshot's redistribution terms are established.

**Job.** BD must allocate a fixed number of review slots among drugs to make, develop or sell. Must match each candidate to a released M3 key, origin and horizon, preserve ambiguous matches, and offer the separate preference ordering below. Sources are the released M3 roster derived from US evidence, e-GP and the firm's capabilities. The LLM can draft a cited rationale and a question for the next reviewer. A 2029 target beyond the final supported horizon gets an uncovered interval. M3 is measured, the preference ordering is a hypothesis. Later evaluate it on independently specified decision outcomes. [Hu et al.][hu] studied first US application submission, a distinct endpoint. [Cortellis Product Selector][cort] supplies a candidate-selection comparator.

**Goal.** Replay the scoring example below, one ambiguous ingredient and one out-of-horizon request. Return all input rows in import order with a separate rank field or a reason for abstention. Changing a preference must leave the released M3 result intact.

### 3. Competitor Intelligence

**Job.** A portfolio lead wants to know who holds a registration, who manufactures a presentation and what competitor activity has actually been observed. Must join Orange Book or HSA by jurisdiction, product identifier, form and strength. Count distinct holders separately from manufacturers. Trial registry sponsor and intervention fields can identify pipeline leads. The LLM proposes alias matches for confirmation and summarizes evidence behind each lead. A Thai site licence alone cannot identify the maker of a particular tablet. Approval date and commercial entry date have separate fields. Later add verified launch records and site-specific supply histories. New joins are hypotheses. [FTC entry and competition study][ftc] motivates counting participants. [Cortellis Product Intelligence][cort] compares manufacturer and portfolio lookup.

**Goal.** Two strengths, one holder, two named manufacturers and one trial sponsor yield two presentations, one holder, two observed manufacturers and one separately labelled pipeline lead. A missing launch date stays blank.

### 4. Scientific Intelligence

**Job.** R&D needs to decide which technical question to investigate before commissioning a formulation study. Must resolve ingredient, salt, strength, route and form from HSA or Orange Book. Link ChEMBL target/assay and trial identifier, design, endpoints and posted results where available. Keep assay units, route and population attached. The LLM drafts a bilingual mechanism summary and identifies formulation differences for a scientist to review. A trial listing alone gives no efficacy result. No open source establishes this plant's ability to manufacture the proposed product. Collect its own equipment and stability evidence privately. Later add reviewed comparability assessments. Hypothesis. [ChEMBL database research][chemp] motivates assay-level provenance. [DrugBank][drugbank] provides a drug-information workflow comparator.

**Goal.** For a salt/base pair, different administration routes and a trial without results, preserve both identities and routes, emit no efficacy estimate and route technical feasibility to the scientist.

### 5. Regulatory Intelligence

**Job.** Regulatory staff need a country-specific registration and bioequivalence (BE) checklist. Must link NDI/HSA local product identity, ASEAN guideline edition and applicable national authority text. Record US PSG draft/final status and match route and form. The LLM extracts cited requirements, proposes a Thai gloss and drafts a question when local implementation is missing. An ASEAN guideline or US PSG alone cannot establish a Thai waiver or pathway. EVP built referral fields, local automated qualification is unmeasured. Later extend one country at a time with effective and superseded editions. [Davit et al.][be] compared actual BE study results. [Cortellis Regulatory Intelligence][cri] compares jurisdiction-specific requirements lookup.

**Goal.** Given one US PSG, one Singapore registration and a Thai case missing local authority evidence, produce separate country records, preserve the PSG status, and leave Thai registration and waiver determination unresolved.

### 6. Patent Intelligence

**Job.** An analyst needs a traceable reading list from ingredient and presentation to patents, families, listed expiry and assignee of record. Must join Orange Book listing IDs to Google bibliographic identifiers, preserve national publication/kind codes, priority links, applicant names and dates. Distinguish recorded assignee from current rights holder. LLM-assisted synonym suggestions and, later, semantic retrieval on rights-cleared claim text generate candidates for review. Keep the actual queries and source spans. EVP built family leads. Search recall, current ownership and completeness are unmeasured. [Durvasula et al.][historical] reconstructed historical Orange Book links. [Cortellis][cort] compares family and constraint-date lookup.

**Goal.** Replay the 17 historical leads with their US grants and six case-level Thai unknowns. One superseding edition must create a dated difference while preserving the previous listing.

### 7. FTO Workspace

**Job.** Counsel's time is scarce. Must prepare a **counsel referral and outstanding evidence report**. Put each target feature beside the original claim number, dependency chain, exact passage, jurisdiction, status event and source date. The FTO Prep Agent drafts a reading checklist and Thai evidence request. Reviewers can flag a mismatch, assign the next check and approve transmission themselves. Use Orange Book, Google identifiers, a rights-cleared patent text and an official local record when available. No automated clearance, infringement, validity or traffic-light risk verdict. Later evaluate element extraction with human readers. EVP built six fragments. [First-generics cohort][stays] distinguishes court events, approval and launch. [Patsnap Eureka][patsnap] compares feature-to-claim review.

**Goal.** Replay the moxifloxacin tablet case with an ophthalmic order. Exclude that order as support for the tablet, preserve its provenance, and export a named reviewer, registry search task and unresolved Thai status. A missing parent claim blocks an element summary.

### 8. Business Decision Studio

**Job.** The investment committee needs to see which assumption changes its decision. Must accept user-entered units, net price, variable unit cost, one-time investment, fixed costs, currency and period. Calculate revenue, contribution, net profit, break-even and ROI on a stated investment denominator. e-GP and CMS supply labelled historical context only. The Launch Scenario Assistant explains differences between scenarios and drafts the proposal from saved values. No open company-specific Thai volumes, cost structure or margins were verified. Later add user-specified cash flows and discounting. Scenario arithmetic is proposed. C4b measured forecast failure. [Conrad and Lutter][conrad] measured US price variation with producer count. [Evaluate Sales+][evaluate] compares assumption-driven modelling.

**Goal.** For one period with 1,000 units at THB 100, variable cost 60/unit, fixed cost 5,000 and investment 20,000, obtain revenue 100,000, net profit after investment 15,000, simple ROI 75% and break-even 625 units. Missing units or mixed currencies without an explicit conversion block the result. Zero investment makes ROI undefined.

For this one-period cash scenario, break-even units are (fixed cost + investment) divided by (net price less variable unit cost), rounded up. A nonpositive unit contribution cannot recover a positive fixed outlay. The committee can compare a delayed launch with the base case by changing the number of selling months and entering units for each month. Display both versions and their assumptions together.

## Dossier structure and review flow

Keep one stable dossier ID per drug, with separate product presentations and jurisdiction-specific records. **Overview** shows intended launch country/year, supported US horizon, last observed demand period, next action and responsible person. **Market & competitors** holds modules 1 and 3. **Candidate rationale** links module 2 to its portfolio run. **Science & registration** holds modules 4 and 5 in separate country and presentation panels. **Patent history** and **Counsel referral** hold modules 6 and 7. **Decision & scenarios** stores module 8 assumptions and the signed business decision. **Sources & revisions** opens from every tab.

Each claim stores ID, statement or typed value/unit, drug/presentation, jurisdiction, event date, as-of date and role (observed, model output, assumption or draft). Attach source ID, issuer, version, retrieved time, exact row/page/claim span, SHA-256 of source bytes, rights and original language. Link derivations to input IDs and method version. Record verification state (unreviewed, verified for this scope, disputed, unknown or inapplicable), reason, reviewer and timestamp. A hash verifies byte identity. A reviewer checks that the cited passage supports the statement. A revision reopens dependent statements and preserves earlier decisions. [ReproZip][repro] supports recording reproducible dependencies. [ALCE][alce] evaluates citation support. [Patsnap][patsnap] provides a review-workspace comparator.

The **portfolio** preserves imported rows and unresolved identities. The **Scout board** allocates review slots and links to the dossier. The **watchlist** shows changed source rows and affected decisions since the user's prior review. Put AI actions on the relevant evidence row: explain a window, compare two scenarios, extract a claim, draft a referral. Users review drafts before inclusion. Web, desktop, MCP and A2A should read the same release digest and claim IDs. Public dossiers work without a key. BYOK activates optional drafting with user-selected evidence. Private business inputs stay local unless explicitly selected for that provider.

**Dossier acceptance.** Open one released case in Thai and English, export it and request it through both agent interfaces. Match the release digest, jurisdiction, horizon, native rank, evidence IDs and mandatory legal disclaimer on every surface. Revise one source row and confirm that the watchlist reopens the affected decision, keeps the original sign-off and leaves an unrelated dossier untouched.

## A transparent Scout ordering

Show **registered US window rank** beside **team review priority**. For a common eligible M3 roster, origin and horizon, let W be its within-roster percentile from 0 to 1 (highest score = 1, tied scores receive mean rank, singleton undefined). T is 1 for a reviewer-confirmed matching Thai procurement project in a selected fiscal-year extract, 0 for a completed search with no confirmed match, unknown for incomplete searches. F is 1 or 0 for a team-confirmed match to its stated manufacturing capability or a documented mismatch. This is a preference for investigation, with no calibrated probability attached.

Illustrative weights: priority = 100 × (0.50W + 0.25T + 0.25F). W = 0.80, T = 1 and F = 0 gives **65/100**. With T unknown the interval is **40 to 65**. Place incomplete rows in a needs-evidence list with bounds. Keep unscored or ambiguous M3 identities outside the composite. Sort complete rows by descending points then stable dossier ID. Preserve native M3 ranks across all views. Store the roster, horizon, query scope, signal dates, source IDs and weights with the run. Show each contribution and the reorder under alternative user weights summing to one. Publish no accuracy claim for this overlay. Compare it prospectively with the unchanged M3 queue and manual selection under equal review capacity and predefined outcomes before making one. [Hu et al.][hu] and [Cortellis][cort] provide the external forecasting and selection references.

For reproducibility, W = (ascending midrank minus one) / (eligible roster size minus one). Use only evidence available by the decision date. In a replay, a Thai contract published later remains unavailable. T measures success finding a documented project within the declared search scope. A zero still permits purchases outside that scope. Keep a distinct preference profile for selling versus manufacturing before extending F to distributors.

[ob]: https://www.fda.gov/drugs/drug-approvals-and-databases/orange-book-data-files
[short]: https://open.fda.gov/apis/drug/drugshortages/
[fdalic]: https://open.fda.gov/license/
[cms]: https://www.medicaid.gov/medicaid/prescription-drugs/state-drug-utilization-data
[fed]: https://www.usa.gov/government-copyright
[egp]: https://data.go.th/dataset/egp-contact-2568
[wdi]: https://data.worldbank.org/indicator/SH.STA.DIAB.ZS
[thm]: https://data.go.th/th/dataset/drug-manufacturing-licensee
[ndi]: https://ndi.fda.moph.go.th/drug_info
[sg]: https://data.gov.sg/datasets/d_767279312753558cbf19d48344577084/view
[sglic]: https://data.gov.sg/open-data-licence
[chem]: https://www.ebi.ac.uk/chembldb/
[ct]: https://clinicaltrials.gov/data-api/api
[ctlic]: https://clinicaltrials.gov/terms-conditions
[psg]: https://www.fda.gov/drugs/guidances-drugs/product-specific-guidances-generic-drug-development
[asean]: https://asean.org/our-communities/economic-community/standards-technical-regulations-and-conformity-assessment-procedures/key-documents-publications/
[gpat]: https://github.com/google/patents-public-data/blob/master/tables/dataset_Google%20Patents%20Public%20Datasets.md
[dip]: https://patentsearch.ipthailand.go.th/
[wipo]: https://www.wipo.int/en/web/patentscope/data/terms_patentscope
[gbd]: https://www.healthdata.org/sites/default/files/2024-05/IHME_GBD_2021_DATA_TOOLS_GUIDE_Y2024M05D28_0.PDF
[drugbank]: https://trust.drugbank.com/drugbank-trust-center/drugbank-terms-of-service
[lens]: https://support.lens.org/knowledge-base/lens-patent-and-scholar-api/
[prices]: https://pubmed.ncbi.nlm.nih.gov/34904207/
[iqvia]: https://www.iqvia.com/solutions/commercialization/data-and-information-management/midas
[hu]: https://pubmed.ncbi.nlm.nih.gov/31009066/
[cort]: https://clarivate.com/life-sciences-healthcare/manufacturing-supply-chain-intelligence/product-intelligence-analytics/
[ftc]: https://www.ftc.gov/reports/generic-drug-industry-dynamics
[chemp]: https://academic.oup.com/nar/article/52/D1/D1180/7337608
[be]: https://pubmed.ncbi.nlm.nih.gov/19776300/
[cri]: https://clarivate.com/life-sciences-healthcare/lp/cortellis-regulatory-intelligence-solutions/
[historical]: https://pubmed.ncbi.nlm.nih.gov/38130474/
[stays]: https://pubmed.ncbi.nlm.nih.gov/33982425/
[patsnap]: https://eureka.patsnap.com/freedom-to-operate?start_from=eureka_landingpage
[conrad]: https://www.fda.gov/media/133509/download?attachment=
[evaluate]: https://www.evaluate.com/solutions/pharmaceutical-forecasting-software/sales-forecasting-software/
[repro]: https://www.usenix.org/conference/tapp13/technical-sessions/presentation/chirigati
[alce]: https://aclanthology.org/2023.emnlp-main.398/
