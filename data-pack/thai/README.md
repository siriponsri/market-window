# Market Window Thai data pack

This add-on provides fictional Thai generic-company inputs for G3 and builds source-linked local reference tables. The released Track A identity and rank inputs remain in pack v1. [Pack v1 build instructions](../VERIFY.md).

## Rebuild

Run from the repository root with Python 3.12 or later. Prepare the existing named Track A 1.1.0 pack using the named-pack steps in [VERIFY.md](../VERIFY.md#rebuild-the-named-track-a-edition). Place its `identities.json`, `names.json` and `roster.jsonl` in `local-data/track-a-v1-names/`. Each member is checked against the released manifest.

```powershell
py -3 -I data-pack/thai/test_thai_pack.py
py -3 -I data-pack/thai/recipes/fetch.py
py -3 -I data-pack/thai/recipes/fetch.py --include egp-2568-part-1
```

Each invocation prints its fresh `local-data/thai-*/` directory. The default fetch covers annual Customs data, modern FDA licensees and the World Bank indicator. The separate procurement part exceeds 600 MB on the wire. The recipe streams it without persisting the unfiltered source. The input payload size/hash and the retained projection size/hash are separate fields. The historical part and the FY 2568 part 10 probe are opt-in. Requests are anonymous HTTPS, at most one per second with stricter host delays where applicable. A blocked source is recorded in the run manifest and causes a nonzero exit. The reference build can consume the acquired entries from that run.

The optional price file is a manual factual projection. For reconstruction, create a fresh directory under `local-data/`. From the [survey's cited notices](../../docs/research/THAI-OPEN-DATA-G3.md), transcribe just the listed presentation and price facts into one JSONL per notice. Use the row and manifest fields in [SCHEMA.md](SCHEMA.md) and seal the local payload. Use the optional --hash-source-pdfs flag to hash accessible PDFs in memory without retaining them. The local run contains these transcriptions. Review a fresh transcription against the document's original edition before using it.

```powershell
py -3 -I data-pack/thai/recipes/seal_transcriptions.py local-data/thai-prices-manual/entries.json
```

Pass the manifests from the runs you want to combine. For the original local run, copy the exact command from the [receipt](../../docs/receipts/MW-G3-DATA-TH.md). To rerun with newly acquired data, replace the input manifests with the paths printed by your fetches.

```powershell
py -3 -I data-pack/thai/recipes/build_reference.py --manifest $acquisitionManifest $awardManifest $priceManifest
py -3 -I data-pack/thai/recipes/build_reference.py --verify-only --manifest $referenceManifest
```

## Use the output

| File | Intended use |
| --- | --- |
| `fixtures/companies.json`, `portfolios.json` | Three fictional companies with six presentations over four released moieties. Plant scopes, sales, pricing and costs are scenario inputs. |
| `fixtures/portfolio-import.json`, `scout.json`, `procurement.json` | Import states, duplicate and ambiguous project cases, and A04 role-only confirmation. The Scout examples stage a confirmed match and an incomplete search. |
| `fixtures/studio.json` | Base, downside and delayed assumptions, with expected arithmetic. |
| `local-data/thai-reference-*/licensees.jsonl` | Licensed site name, organisation role, licence type and province. English name is null when unreported. |
| `awards.jsonl` | Procurement project leads with literal matched spans and match methods. Keep values at project level. Unknown and ambiguous rows stay outside confirmed Scout inputs. |
| `prices.jsonl`, `trade.jsonl`, `diabetes.jsonl` | Source-linked local price facts, four-digit calendar trade totals and Thailand prevalence context. Each measure retains its own unit and period. |

## Rights

- FDA modern licence and Customs HS4 catalogue label: “Open Data Common.” Local reference only. The exact instrument and commercial redistribution remain unresolved.
- DGA and CGD e-GP catalogue label: “Creative Commons Attributions.” Both annual editions return no version URL. Local reference only pending exact attribution and version terms. Avoid treating sampled project records as full national coverage.
- World Bank/IDF diabetes prevalence: CC BY 4.0 indicator. Attribution, licence and change notice apply to commercial redistribution. D53 A06 keeps this run local. [Indicator](https://data.worldbank.org/indicator/SH.STA.DIAB.ZS), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Committee, hospital and CGD price facts: exact source locator, explicit historical period, local factual transcription. Document licences were unverified. Only the factual projections are staged locally.
- GSRS and Track A identity fields use the admitted upstream release rights. [Pack rights](../SPEC.md#evidence-and-rights).
- Fixture names, prices, claims and outcomes are synthetic for local acceptance. No genuine captured company sales or plant certificate is in the fixture bundle. [Survey and source-specific limits](../../docs/research/THAI-OPEN-DATA-G3.md).
