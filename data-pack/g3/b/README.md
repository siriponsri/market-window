# G3B data and reader contract

`modules.json`, `captured-observations.json`, `us-products.json` and `thai.json` use schema `mw-g3b/1`. Each entry carries a module, exact dossier `drugId`, `availableOn` (ISO date), row, source references and open tasks. Readers scope rows, locators and tasks to the requested drug, evidence cutoff and one territory. Use `ALL` for a cross-country comparison. Use a current evidence cutoff for the current dossier. The G2 forecast origin remains independent. The fixture drug is `FICTIONAL SAMPLE 1`. Its evidence becomes available on 2025-12-31. All fixture references carry `synthetic: true`.

| Module | Row kinds and fields |
| --- | --- |
| Market | `market-point` has `country`, `measure`, `unit`, `channel`, `period`, `coverage`, `lastObservation` and nullable `value`. A null amount breaks the chart. Keep state, NDC, channel, measure and unit in separate series keys. `reported` includes genuine zero. `suppressed`, `missing-quarter` and `after-observation` are separate. Awards additionally carry `allocation`, `tenderValue`, `itemPrice`, pack, quantity and currency. |
| Competitor | `presentation` has authority, form, route, strength, registration date and nullable launch date. `company-role` groups the original name by country and recorded role, linked to presentation IDs. `pipeline-lead` gives the sponsor and trial ID. `alias-proposal` remains open for reviewer confirmation. |
| Regulatory | Each row carries country, authority, document edition, status, kind, form and route. Thai registration and BE waiver use null for unresolved. ASEAN guidance carries its own jurisdiction and an adoption-evidence task. |

Competitor reads return `view.counts` with `presentations`, `holder`, `manufacturer`, `sponsor`, `applicant` and `recorded-assignee`. Counts follow the selected territory and cutoff. A presentation is distinct by country and ID. A company counts once per country and role for its exact original name. A sponsor counts once per country, original name and trial ID. The alias proposal stays unconfirmed and preserves the original spellings.

Every projected row carries `sourceRefs`, and the view supplies their union in `sources`. The optional fields `coverageState`, `license`, `termsUrl`, `issuer` and `capturedAt` are carried through the regulatory export. `CAPTURED-SCOPED` labels checked publisher responses. The full HSA catalogue capture is labelled `CAPTURED-SCOPED`, and its digest identifies [the coverage record](source-coverage.json). Fixture references use `NOT_RUN` for live acquisition, and the simulated source outage uses `SOURCE-UNAVAILABLE`. The Market row uses lowercase `coverage: "source-unavailable"`, with a null value and a 2026-06-30 evidence date. HSA registrations map to Track A keys. An exact single-moiety ingredient wording keeps its row. A wording with a counter-ion or the word EQV counts when every part resolves through `thai.base()` to the same drug, so an ester or a combination stays out unless its own wording is a name of that drug. FDA PSG index rows use the source-specific key `B:FDA:METFORMIN` pending dossier linkage, because the pack has no metformin drug. The full FDA index was captured on 24 December 2026 with one plain request (`acquire.py`, source `psg-index`, 2,489 rows). Every other row of that index is admitted when its single-ingredient wording names exactly one pack drug, and it carries one verification task per drug. A missing row proves nothing. e-GP FY2568 remains outside this sidecar.

For a regulatory export preview call `runLocalAction({module:"regulatory",action:"exportReferral",payload:{drugId,territory,cutoff,release}})` with the verified sidecar edition ID or base digest as `release`. The action reads the pinned members and returns only allowlisted evidence. The caller's notes or contact fields never enter the export.

`us-products.json` lists the US products of the pack's drugs from the FDA Orange Book. `us_products.py` finds a drug through its own application numbers, then takes every product with exactly the same ingredient text. Combinations, other salts and most biological products are therefore left out, and a missing generic proves nothing. Its `presentation` rows add `originalName` (trade name), `ingredient`, `application`, `marketingStatus` (`prescription`, `over-the-counter` or `discontinued`) and `notWithdrawnForSafety`. `registrationDate` is null for products that FDA dates only as approved before 1982. Its `company-role` rows carry the role `applicant`. Two of the 651 drugs have no US product in the file.

`thai.json` holds two Thai notices, matched to the pack's drugs by name. `reference-price` rows in Market carry the median prices that Thai state agencies use when they buy: `originalName`, `form`, `strength`, `pack`, `value` and `currency` (`THB`, VAT included), with the announcement date as `period`. They are not sales or demand. `essential-medicine` rows in Regulatory carry the hospital list of the National List of Essential Medicines 2569, with `status` `basic`, `supplemental`, `exclusive`, `restricted-1` or `restricted-2`. The list does not prove a Thai registration, so those fields stay null. The list repeats a product for each use, so rows with the same name, form and class become one row with every place as a source. `thai.py` compares names after it removes counter-ion words. It leaves out combinations, esters and names that two drugs share, so a missing row proves nothing. It stops if a price is not on exactly one page of the Gazette PDF. Both notices come from the Royal Gazette. Section 7 of the [Thai Copyright Act B.E. 2537](https://www.wipo.int/wipolex/en/text/129762) says that notifications of government units are not copyright works.

`medicaid.json` (schema `mw-g3b-medicaid/1`) holds national US Medicaid use for 322 drugs by quarter, from the CMS State Drug Utilization Data. Both readers expand it into `market-point` rows with `measure` `national-prescriptions` or `national-reimbursement`, `channel` `FFSU+MCOU` and `packages`. The rules were fixed before the totals were computed:

- `medicaid.py` reads only the CMS national rows (state `XX`) and adds both payment types.
- A package code counts when every FDA application number that labelers reported for it belongs to one drug of the pack. Applications come from the pack and from Orange Book products with exactly the same ingredient text. Generics therefore count, and combinations do not.
- CMS withholds some small values. They are never estimated. A quarter with only withheld rows is `suppressed`, and a quarter without rows is `missing-quarter`. A total can therefore be lower than the true use.
- The series ends at 2026-Q1. Managed-care prescriptions in 2026-Q2 were about 14% below the earlier quarters, which looks like incomplete reporting.
- Amounts are whole US dollars. CMS says they include dispensing fees and are not reduced by rebates.

These rows describe US Medicaid only. They are not total US sales, Thai demand or a forecast.

The public keyed Orange Book extract is `orange-book.json` with schema `mw-orange-book-slice/1`. Tables `products`, `patents` and `exclusivities` map strings such as `N:206316:001` to arrays of records. Products carry `drugId`, source ingredient, dosage form and route, strength, applicant and approval date. Patent and exclusivity arrays carry FDA columns for listing numbers, codes and dates. Each row has the exact text-file line. A missing key in an ancillary table means no row in this extract. The snapshot cannot establish historic availability, present legal status or a Thai fact.

Run from the repository root.

```powershell
py -3.12 -B data-pack/g3/b/orange.py
py -3.12 -B data-pack/g3/b/admit.py PACK_DIR
py -3.12 -B data-pack/g3/b/us_products.py ORANGE_BOOK_ZIP PACK_DIR --edition 2026-12-11 --captured 2026-12-23
py -3.12 -B data-pack/g3/b/thai.py 111371.pdf 139596.pdf app/public/thai/median-prices-20261116.json PACK_DIR --captured 2026-12-24
py -3.12 -B data-pack/g3/b/medicaid.py local-data/medicaid ORANGE_BOOK_ZIP PACK_DIR --last 2026-Q1 --edition 2026-11-24 --products-edition 2026-Q3 --captured 2026-12-24
py -3.12 -B data-pack/g3/b/build_g3b.py
py -3.12 -B -m pytest -q -p no:cacheprovider data-pack/g3/b
```

Refresh recipes and reuse decisions appear in the receipt. Raw captures remain under ignored `local-data/g3b/`. Live HSA census admission requires the pinned `local-data/track-a-v1-names/` files. The sidecar validator must check both the lane and the shared release pins before passing members to either reader.
