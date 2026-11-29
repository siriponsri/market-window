# MW-G3-DATA-TH receipt

## Decision

Local G3 review inputs are ready under D54 and D53 A06. Start G3a with the synthetic fixtures and the released Track A pack. Use the Thai reference manifest for G3b review. The G3 app adapters, real Scout confirmation, and external publication remain separate actions. No Git, provider, paid API, or GPU operation ran.

## Evidence

| Check | Result |
| --- | --- |
| FDA establishment projection | PASS. 160 modern manufacturers and 591 modern importers after the organisation-only filter. Source counts were 174 and 603. Records describe sites and can repeat an organisation. |
| e-GP projections | PASS for the parts tested. FY 2568 part 1 presented 511,606 source rows and retained 41,032 before project deduplication. FY 2567 part 1 presented 514,112 source rows and retained 62. Final table has 40,276 project leads including 1,741 single-moiety candidates across the two years, 11 ambiguous, 344 conflict and 38,180 unknown. Observed lexical leads span 54 released moiety keys. All real project allocations and Scout confirmations are unset. |
| Price and trade | PASS. Six selected price facts map to three single-moiety keys while keeping presentation fields. Six Customs inputs yielded 12 complete annual code/direction pairs for 3003 and 3004 in 2023 to 2025. All trade ingredient joins remain unknown. |
| Disease burden | PASS for the Thailand WDI fallback. Two observations, 2011 and 2024. BMA automated access was disallowed by its publisher's robots policy. |
| Synthetic pack | PASS. Three fictional organisations, six portfolios/presentations across four roster moieties and three Studio cases. Base gives THB 100,000 revenue, 40,000 contribution, 15,000 net, 75% simple ROI and 625 break-even tablets. All objects in fixture files carry `synthetic: true`. |
| Integrity and reproducibility | PASS. Two independent reference builds produced identical five output digests and mapping counts. The verifier checked 19 retained input and output files. Five Python fixture, privacy-pattern, projection and arithmetic tests passed. No exact fictional company name appeared in the acquired FDA names or indexed public searches. |

Local reference manifest: [reference snapshot](../../local-data/thai-reference-3a3e71da9676/manifest.json). The raw aggregate acquisitions, organisation/award projections and factual price transcriptions are under `local-data/`. Input and projection digests are available in each acquisition manifest. The reference folder is generated and ignored.

```powershell
py -3 -I data-pack/thai/recipes/build_reference.py --manifest local-data/thai-e581d7a43f7b/manifest.json local-data/thai-748a641e2eed/manifest.json local-data/thai-prices-manual/manifest.json
py -3 -I data-pack/thai/recipes/build_reference.py --verify-only --manifest local-data/thai-reference-3a3e71da9676/manifest.json
py -3 -I data-pack/thai/test_thai_pack.py
```

## Attempts and limitations

- FY 2568 part 10 had a different schema and no usable signature dates under this rule. Its empty projection is a probe, with its manifest in `local-data/thai-fa0d85190c10/`. Part 1 uses different column names and Thai month abbreviations. The corrected parser admitted signed records and a rerun reproduced counts. FY 2567 part 1 yielded far fewer qualifying rows; neither selected part measures nationwide procurement or absence of a purchase.
- The first privacy-pattern audit matched the detector's own honorific literals and a substring of the Thai name of GPO. The corrected rule excludes the organisation-name substring while still detecting the honorific. Final reference tables were rebuilt from fresh identical source streams after the correction.
- Both e-GP catalogue entries leave the exact Attribution version unspecified. FDA and Customs list “Open Data Common” with no licence URL. Keep these observations local. No individual winner, ID number, address, full tender title, or original privacy-bearing source file is retained.
- The direct NDI price PDF timed out. The NCI mirror supplied publicly viewable facts, but the direct mirror request returned 404, so those rows have only a transcript digest. The Nakornping and CGD source PDFs were hashed in memory. DMSIC and HDC timed out in the public access checks. The latest NLEM notice is linked for review. Thai product-level registration, patent status and BE waiver remain unresolved. [Source survey](../research/THAI-OPEN-DATA-G3.md).
- DBD returned 403. Public search and FDA collision checks had no exact hit within their scope. Name clearance across the complete registry was not run.

## Next action

Planner reviews the local reference snapshot and approves the synthetic input contracts before dispatch. G3a loads the fixtures from [the data pack](../../data-pack/thai/README.md). G3b keeps procurement project values, reference prices, trade and prevalence separate with their coverage and units. A04 permits fixture-only role confirmation. Real matches require presentation, jurisdiction, fiscal-year scope and a dated source review.
