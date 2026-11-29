# Thai open data for G3

Survey date 29 November 2026, Bangkok. D54 gives Thai public sources priority. D53 A06 limits this run to local use. The source tables complement the frozen US Track A roster and answer different questions. A contract value describes a project, an HS total describes trade, and a reference price describes a published benchmark or programme.

## Source survey

“Attribution” below is the publisher's displayed label. The two e-GP editions name Creative Commons Attribution. Their catalogues give no version link, and the FY 2568 and FY 2567 CKAN records returned a null `license_url`. Another DGA dataset explicitly names 4.0, which does not establish that version for e-GP. CC BY normally permits attributed commercial redistribution. For each unresolved instrument, commercial redistribution remains unverified. [DGA explicit 4.0 example][dga-ex], [CC BY 4.0][cc].

| Publisher and resource | Format, scope and cadence | Licence and attributed commercial redistribution | Personal-data risk and G3 verdict |
| --- | --- | --- | --- |
| Thai FDA Drug Division, [manufacturers][fda-m] | XLSX/CSV, modern and traditional production licensees, national catalogue snapshot maintained Aug 2026. Cadence unknown. | “Open Data Common”; exact instrument and commercial redistribution unverified. | Site names can contain individuals and fields include licence IDs and location. Local modern-drug organisation projection acquired. |
| Thai FDA Drug Division, [importers][fda-i] | XLSX/CSV, modern and traditional drug import licensees, national catalogue snapshot maintained Aug 2026. Cadence unknown. | “Open Data Common”; exact instrument and commercial redistribution unverified. | Same risk and projection. Province is the licensed site province. The selected files have no dedicated English-name column. |
| Thai FDA [NDI registry][ndi] and [drug policy notices][shortages] | Registry HTML by product; no product-level catalogue bulk file identified. Shortage notices are event-driven HTML/PDF, including Aug 2026 stockpile reporting guidance. Monthly stock reporting is distinct from public release. | No open redistribution terms verified. Internal stock submissions are restricted by the notice. | Registry and notices may include contacts. Reference links. Use individual regulator-confirmed records where available; preserve unknown product registration, BE waiver, and shortage coverage. |
| DGA/CGD [e-GP FY 2568][egp] | Ten project CSV parts, no scheduled refresh after collection, and a REST service requiring API key registration. | “Creative Commons Attributions”; `license_url` null. Exact version and commercial redistribution unverified. | IDs, winners and project titles may identify people. Local streamed projection from part 1. Part 10 returned no rows with a usable signature date. National FY coverage remains incomplete. |
| DGA/CGD [FY 2567 projects][egp67] and [FY 2558 to 2568 summaries][summary] | Eleven FY 2567 bulk parts and keyed service; frozen collect. Annual summary CSV by agency, not an ingredient-level award feed. | “Creative Commons Attributions”; exact version and commercial redistribution unverified. | Project CSV can include identifiers and individual winners. Summary lower risk. FY 2567 part 1 acquired and projected locally. The older summary did not feed ingredient-level outputs. |
| MOPH [DMSIC][dms] | Price-reference and normal hospital purchasing-price search menus reported in earlier feasibility check. Current fetch timed out; dates, cadence and bulk export unverified. | Unknown; commercial redistribution unverified. | Item prices are low risk; contact fields may occur. No acquisition. Use the dated committee PDF and hospital facts below. |
| National Drug System Development Committee / Thai FDA [reference price notices][price], including [NCI mirror][nci] | PDF and public search tables by dated amendment. 25 Aug 2025 notice published 18 Sep 2025 lists form, strength and VAT-inclusive price unit. | Public official material with no dataset licence asserted; commercial redistribution unverified. | Public PDFs may contain staff names. Three Norfloxacin price facts transcribed locally. NDI host timed out on direct fetch; mirror opened in the public source view, while its direct request returned 404. |
| Thai FDA / National Drug Policy Division [NLEM][nlem] | Official HTML and PDF, 12 Feb 2026 edition gazetted 30 Mar 2026, amended by notice. Earlier catalogue XLS was dated 2013 in the E5 check. | Current edition open redistribution terms unverified. Historical catalogue generic attribution label; exact version unverified. | Product-level clinical list is low risk; signed notices include staff. Use dated links for local review. No latest-edition mapping staged. |
| Thai Customs [imports][imports] and [exports][exports] | National HS4 CSV/XLSX. Full 2023, 2024 and 2025 calendar files, monthly publication. | “Open Data Common”; exact instrument and commercial redistribution unverified. | Low risk aggregate. Six source files acquired. Annual 3003/3004 values are trade context with no active-moiety allocation. |
| Thai FDA [drug production and trade values][prod] | Aggregate XLS/XLSX. Production and import 2014 to 2023, export 2019 to 2023; stated annual. | “License not specified”; commercial redistribution unverified. | Low risk aggregate. Link only. Customs provides the acquired trade series. |
| MOPH [HDC][hdc], BMA [diabetes control][bma], World Bank/IDF [prevalence][wdi] | HDC dashboard timed out. BMA CSV contains 2024 monthly hospital, age and sex counts; direct resource is disallowed by robots. World Bank JSON gives national indicator observations by IDF edition. | HDC unknown; BMA “Open Data Common” exact instrument unverified; WDI indicator CC BY 4.0 permits attributed commercial redistribution with change notice. | HDC raw health records out of scope. BMA may include small cells. WDI aggregate acquired after Thai routes blocked; age 20 to 79 denominator. |
| Government Pharmaceutical Organization [institutional site][gpo] and [public VMI notices][vmi] | HTML, product and pack details in selected programme notices; ad hoc dates. Procurement channel and E-Ordering are distinct workflows; no reusable bulk GPO product list verified. | No open licence identified; commercial redistribution unverified. | Contact fields, accounts or staff names may occur. Institutional context only. GPO is neither a fictional company nor a confirmed counterparty in any fixture. |
| SET/Thai SEC filing route and [T.Man issuer report index][tman-report], [issuer financial highlights][tman-fin] | HTML and periodic PDF, quarterly reports and annual 56-1 One Report; 2023 to 2025 annual plus interim 2026 financial highlights. MEGA and JSP reviewed as comparable mixed portfolios. | Public disclosures, no general open file licence verified. Commercial redistribution unverified. Link to sources and use sparse aggregate facts locally. | Directors and staff may be present. No filings copied. Use revenue and cost-of-sales aggregates only as scale context. |
| NHSO [FY 2568 annual report][nhso] and CGD [Lenvatinib circular][cgd] | PDF. NHSO table 2-14 annual E(2) access for FY 2564 to 2568; CGD programme circular effective Feb 2023, event-driven. | Public reports, no dataset redistribution terms verified. | Use aggregate NHSO denominators and CGD factual pricing only. Two offered-price facts transcribed locally. These price fields are distinct from reimbursement limits. |
| Nakornping Hospital [reference form][nkp] | PDF, July 2024, point-in-time tender reference with past purchase source and quantity. | No open dataset licence; commercial redistribution unverified. | Signed staff section excluded. One Edoxaban price fact transcribed locally. Tender quantity is a scale anchor, with no claim about capacity or demand. |
| Thai DIP [patent register][dip] | HTML form; direct request returned 403. Earlier E5 found a public schema and hosted data behind a challenge. | Unspecified. | Mixed inventor/applicant identities. No acquisition. Keep a dated manual search task for the relevant jurisdiction. |

## Use by module

| Module | Source and expected handling |
| --- | --- |
| Market | Local e-GP, hospital price facts, HS4 series and Thailand diabetes prevalence in separate measures. Preserve coverage and last observation. Real project values remain unallocated to ingredients. Keep country, basis and dated source visible. |
| Product Scout | Frozen Track A identities and rank; local Thai procurement candidate matches can open review tasks. A04 synthetic role provides positive review examples. An incomplete real search yields unknown T regardless of lexical hits. |
| Competitor | Modern Thai establishment roles and site provinces. Product-specific holder, manufacturer and launch need dated presentation evidence. Public filings supply aggregate business context. |
| Scientific | Keep active moiety, salt, strength and route independent. Thai product or reference price can identify a presentation for follow-up. Use G3c's scientific adapter to verify assays and trials. |
| Regulatory | Use current NLEM notice as list context, with Thai FDA official evidence required for national registration and waivers. FDA establishment licence and PIC/S authority membership do not resolve the product status. |
| Patent | Inherited public development family leads from G3c. Thai register reference remains an open verification task. |
| FTO Workspace | Match the intended presentation and Thai jurisdiction, preserve source locators and route unresolved national status to counsel. |
| Business Decision Studio | Use labelled private synthetic assumptions for quantities, revenue, variable costs and capacity. Source signals inform scale and channel. The PRD base/downside/delayed cases are arithmetic checks. |

## Fixture calibration

Each range below is an explicit **synthetic design assumption** for test cases. Real aggregates set orders of magnitude or provide context. They cannot identify factory utilisation, unit-cost breakdowns or national ingredient sales.

| Fixture calibration ID | Anchor and assumed range |
| --- | --- |
| `edoxaban-hospital`, `edoxaban-strength-extrapolation` | Nakornping's 2024 reference is THB 2,666.44 per 28 units, about THB 95.23 per 60 mg tablet. Its 33,600-tablet line gives a tender scale. The fictional product books 2.5 to 5 equivalent tender lots per presentation. It assumes THB 44 to 64 per tablet across the two strengths. The 30 mg price extrapolates from the 60 mg comparison. [Nakornping reference form][nkp]. |
| `norfloxacin-official-reference` | The dated committee reference lists THB 0.60 per 100 mg tablet. The fixture assumes THB 0.52 net and 2.4 million units across hospital and pharmacy contracts, with annual volume a modelling choice. [NCI mirror][nci]. |
| `alogliptin-combo-comparator` | The SSO schedule lists a THB 37 cap per tablet for alogliptin 25 mg plus pioglitazone 15 mg. THB 18 is a synthetic single-ingredient test price at a deliberately lower level. No comparable tender price was confirmed; development-stage sales are zero by fixture design. [SSO schedule][sso]. |
| `lenvatinib-cgd` | Historical programme offer THB 1,075.35 to 2,033 per capsule, across 4 and 10 mg, with packs of 60. The development scenarios assume THB 480 to 920 per unit and zero actual fixture-period sales. A hospital notice with 1,200 capsules gives a specialist procurement scale. [CGD circular][cgd], [Khon Kaen Hospital notice][kkh]. |
| Variable cost and domestic sales | T.Man reported FY 2024 cost of sales around 51% of sales. That is group accounting. The synthetic SKU variable costs are intentionally varied, about 53% to 65% of fictional net prices. Compute each booked local sale as units times net price. No company financials were used as SKU records. [Issuer FY 2024 disclosure][tman2024]. |
| Capacity, capability and channel | Fictional annual line slots of 9 to 18 million tablets or 480,000 specialist capsules deliberately exceed the sample portfolio. The absolute scale is an assumption, informed by hospital tenders ranging from 1,200 specialist capsules to multi-million oral-tablet supply. A published company presentation reports hospitals as 81.7% of FY 2568 national market value, used only to choose a hospital-led demo. PIC/S lists Thai FDA as a participating authority. Fixture GMP scopes are fictional. [Hospital tenders][kkh-tenders], [Issuer market context on SET][tman-market], [PIC/S authority list][pics]. |
| `prd-arithmetic` | Use the required 1,000-unit, THB 100 base and copy its assumptions into downside and delay variants. The base is fixed by PRD acceptance, including investment and fixed costs. [PRD section 4](../prd/PRD-v2.md#4-module-requirements-and-acceptance-cases). |

Screened the three coined Thai and English names in indexed public searches and against the acquired modern FDA organisation names. No exact collision was found in that scope. The DBD DataWarehouse endpoint returned 403, so an exhaustive registration check remains open. Both UI names and data IDs identify the organisations as fictional. [DBD DataWarehouse][dbd].

[dga-ex]: https://data.go.th/en/dataset/citizeninfo_location_mar2563
[cc]: https://creativecommons.org/licenses/by/4.0/
[fda-m]: https://data.go.th/en/dataset/drug-manufacturing-licensee
[fda-i]: https://data.go.th/en/dataset/drug-import-licensee
[ndi]: https://ndi.fda.moph.go.th/drug_info
[shortages]: https://ndi.fda.moph.go.th/ndi_news
[egp]: https://data.go.th/en/dataset/egp-contact-2568
[egp67]: https://data.go.th/en/dataset/cdg-contract-2567
[summary]: https://data.go.th/en/dataset/summary_cgdcontract
[dms]: https://dmsic.moph.go.th/
[price]: https://ndi.fda.moph.go.th/ndi_news_detail/index/403
[nci]: https://www.nci.go.th/th/New_web2024/service/%E0%B8%88%E0%B8%B1%E0%B8%94%E0%B8%8B%E0%B8%B7%E0%B9%89%E0%B8%AD%E0%B9%80%E0%B8%A0%E0%B8%AA%E0%B8%B1%E0%B8%8A/%E0%B8%9E%E0%B8%A3%E0%B8%9A/%E0%B8%9E%E0%B8%A3%E0%B8%9A%20%E0%B8%82%E0%B9%89%E0%B8%AD%E0%B8%A1%E0%B8%B9%E0%B8%A5%E0%B8%82%E0%B9%88%E0%B8%B2%E0%B8%A7%E0%B8%AA%E0%B8%B2%E0%B8%A3/%E0%B8%9B%E0%B8%A3%E0%B8%B0%E0%B8%81%E0%B8%B2%E0%B8%A8%E0%B8%84%E0%B8%93%E0%B8%B0%E0%B8%81%E0%B8%A3%E0%B8%A3%E0%B8%A1%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%9E%E0%B8%B1%E0%B8%92%E0%B8%99%E0%B8%B2%E0%B8%A3%E0%B8%B0%E0%B8%9A%E0%B8%9A%E0%B8%A2%E0%B8%B2%E0%B9%81%E0%B8%AB%E0%B9%88%E0%B8%87%E0%B8%8A%E0%B8%B2%E0%B8%95%E0%B8%B4_%E0%B9%80%E0%B8%A3%E0%B8%B7%E0%B9%88%E0%B8%AD%E0%B8%87_%E0%B8%81%E0%B8%B3%E0%B8%AB%E0%B8%99%E0%B8%94%E0%B8%A3%E0%B8%B2%E0%B8%84%E0%B8%B2%E0%B8%81%E0%B8%A5%E0%B8%B2%E0%B8%87%E0%B8%A2%E0%B8%B2.pdf
[nlem]: https://ndi.fda.moph.go.th/ndi_news_detail/index/418
[imports]: https://data.go.th/dataset/ctm_06_05
[exports]: https://data.go.th/dataset/ctm_06_06
[prod]: https://data.go.th/dataset/report-manufacture-drug
[hdc]: https://hdc.moph.go.th/center/public/main
[bma]: https://data.go.th/dataset/diabetes_control_status
[wdi]: https://data.worldbank.org/indicator/SH.STA.DIAB.ZS?locations=TH
[gpo]: https://www.gpo.or.th/
[vmi]: https://scm.gpo.or.th/vmi_next/nhso/ntp1
[tman-report]: https://investor.tmanpharmaceutical.com/en/downloads/yearly-report
[tman-fin]: https://investor.tmanpharmaceutical.com/en/financial-information/financial-highlights
[nhso]: https://media.nhso.go.th/assets/portals/1/files/%E0%B8%A3%E0%B8%B2%E0%B8%A2%E0%B8%87%E0%B8%B2%E0%B8%99%E0%B8%9B%E0%B8%A3%E0%B8%B0%E0%B8%88%E0%B8%B3%E0%B8%9B%E0%B8%B5%E0%B8%87%E0%B8%9A2568.pdf
[cgd]: https://www.cgd.go.th/cs/Satellite?blobcol=urldata&blobkey=id&blobtable=MungoBlobs&blobwhere=1438182623916&ssbinary=true
[nkp]: https://www.nkp-hospital.go.th/th/adminst/nafiles/2024-07-03-142345N.pdf
[dip]: https://patentsearch.ipthailand.go.th/
[sso]: https://www.sso.go.th/wpr/Upload/sso/2026-09-303616.pdf
[kkh]: https://www.kkh.go.th/tender/%E0%B8%9B%E0%B8%A3%E0%B8%B0%E0%B8%81%E0%B8%B2%E0%B8%A8%E0%B8%9C%E0%B8%B9%E0%B9%89%E0%B8%8A%E0%B8%99%E0%B8%B0%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%9B%E0%B8%A3%E0%B8%B0%E0%B8%81%E0%B8%A7%E0%B8%94-1148/
[kkh-tenders]: https://www.kkh.go.th/tender_category/announce-tender-result/
[tman2024]: https://investor.tmanpharmaceutical.com/storage/content/shareholder-info/shareholders-meeting/agm-2025/20250320-tman-agm-2025-invitaion-en.pdf
[tman-market]: https://weblink.set.or.th/dat/news/202611/1872NWS161120260657572310T.pdf
[pics]: https://picscheme.org/en/members
[dbd]: https://datawarehouse.dbd.go.th/
