# MW-G2-DATA | Historical replay and name lookup

29 November 2026

## Decision

**PASS for the data adapter.** The replay ships a closed historical default and three separately pinned reveals. The named Track A edition enables keyless search over the 651 released identities. G2 application and client acceptance belongs to MW-G2-UI and planner review. [Specification](../../data-pack/SPEC.md), [reproduction commands and pins](../../data-pack/VERIFY.md).

## Historical evidence and selection

Use the 24-month US development window beginning 1 January 2014. The endpoint is the first observed final original ANDA within the development window. The EVP selection compared native M3 ranks against 108 review slots in a 544-drug development roster. Each selected key is documented in the EVP receipt and the demo registry. The miss is the case named in PRD v1 R6. [EVP case table](https://github.com/siriponsri/patent-to-pilot/blob/HEAD/docs/loe-bench/receipts/EVP.md#deterministic-demo-selection), [Demo registry](https://github.com/siriponsri/patent-to-pilot/blob/HEAD/docs/product/DEMO_MOLECULES.json), [PRD v1](https://github.com/siriponsri/patent-to-pilot/blob/HEAD/docs/product/prd/PRD-MWD-v1.md).

| Case | Explicit result | Rank / slots | Observed date | Later documentary reference |
| --- | --- | ---: | --- | --- |
| Solifenacin `U:A8910SQJ1U` | Miss | 143 / 108 | 2014-04-02 | [FDA ANDA 091464](https://www.accessdata.fda.gov/drugsatfda_docs/appletter/2014/091464Orig1s000ltr.pdf), pp. 1-2 |
| Gadolinium contrast-agent group `U:AZV954TZ9N` | False alarm | 1 / 108 | None observed in-window | EVP receipt, line 15. This benchmark key spans six contrast-agent ingredients. |
| Moxifloxacin `U:U188XYD42P` | Catch | 6 / 108 | 2014-02-18 | [FDA ANDA 077437](https://www.accessdata.fda.gov/drugsatfda_docs/appletter/2014/077437Orig1s000ltr.pdf), pp. 1 and 5 |

The approved development set contains three other documented cases, Argatroban, Aripiprazole and Bimatoprost. They were omitted because Moxifloxacin fills the catch role and reproduces the earlier References-tab leakage test. Candidates without documented development or demo status were excluded from consideration. The only historical files consulted were the selected demo records, evidence fragments and card references. Protected TEST data was outside the input inventory.

The default contains two claims per case, archived product listings and one listed U.S. patent. Forty-four locators resolve against the independently downloaded Orange Book archive captured 6 September 2013. Later-dated development results, FDA letters, citation IDs and all derived counts from those sources are confined to the selected reveal. FDA letters are linked metadata; the pack carries no PDF bytes. The Solifenacin approval date comes from the EVP endpoint table. The downloaded four-page FDA copy references an appended signature page, and the public copy ends before that page. Its `published_on` records the earlier documented public capture in 2026. Moxifloxacin's five-page copy contains an approval signature date on page 5. [Orange Book data rights](https://open.fda.gov/data/orangebook/), [FDA website terms](https://www.fda.gov/about-fda/about-website/website-policies#linking).

## Sources and output pins

| Source or output | Edition, scope or count | SHA-256 |
| --- | --- | --- |
| Orange Book `UCM163762.zip` | 2013-08-30 edition, capture 2013-09-06, 592,082 bytes, FDA public domain and CC0 terms. Retrieved again on 2026-11-29. | `ef3480d71564c919864dad734464306880b34355d09aa16675aaf86786f34c6e` |
| EVP receipt | 2026-11-28 record, excised facts at lines 11, 15 and 16. Retrieved 2026-11-29. Apache-2.0 predecessor attribution. | `b2000fb76206725f1cf8807f3c39754688789d641f4618c765ccf6cc8dfc4887` |
| FDA Solifenacin letter | 32,764 bytes and four pages, retrieved 2026-11-29. Government-authored letter reference. | `62a111c32073c208e94dc3c921347a247187b2b0df7796903de4ebd96d3ee4ab` |
| FDA Moxifloxacin letter | 57,855 bytes and five pages, retrieved 2026-11-29. Government-authored letter reference. | `29d55b9f74ad75cd05048411a41a91d421c083b19fb073c530914353e227c44e` |
| FDA GSRS names ZIP and member | 2026-08-04 edition, retrieved 2026-11-29. 20,344,194 ZIP bytes and 83,140,887 member bytes. | ZIP `c63082f452eed6a172bc90a9a09ef54e298373edfca790c82237997b5edf874e`, member `8269172c761da300aa26f3a0e4718d961771058dc9fe880ee0c92b317e62fb59` |
| Track A 1.0.0 | 1,399,928 bytes, 12 files byte-identical to G1. | `001ad54e1b2395cf86223723e28cd5fb57a12d2539935e1ccf94b907de5064ec` |
| Track A 1.1.0 | 1,715,960 bytes, 13 files byte-identical across two builds. Full builds in task scratch. | `1d805449d78fb10eef478d269bd50ec0b5f73ef38f02df88fc769b11fc1f688a` |
| Replay default | 21,696 bytes across the complete eight-file fixture including its three separate reveals. | `78cf25b6bd2f487c0f1b2cdeb8a9c00d481106414f25ced98f7f0b18535b8646` |

The FDA terms identify the UNII data as Public Domain and CC0. The builder joins exact unchanged roster UNIIs, chooses the FDA `DISPLAY_NAME` and keeps 5,002 official, common and trade synonyms with their original row locators. Coverage is 639/639 distinct UNII components in 623 roster identities. The 28 name-key-only identities retain their released names. Thai display names are outside this edition and have no verified open naming source for this card. [UNII dataset and terms](https://open.fda.gov/data/unii/), [FDA download index](https://precision.fda.gov/uniisearch/archive).

## Verification

- **PASS** Python 3.12.10, 5 tests. Run `py -3.12 -I data-pack/builder/test_build.py`. Both fixture editions regenerate byte for byte. Both wrong-archive checks fail before parsing.
- **PASS** Rust/Cargo 1.100.1 Windows GNU, 11 tests including the rebuilt Track A test. Run `cargo test --offline --locked --manifest-path crates/mw-pack/Cargo.toml --target-dir ../_scratch/mw-g2-data/cargo-target -- --include-ignored` with the environment in the verification guide. All 10 sample searches returned the expected first identity. Wrong reveal pin, drug and horizon rejected. Original tamper and rollback checks passed, including a rehashed locator carrying the former leak and a corrupted rollback target.
- **PASS** Draft 2020-12 audit with jsonschema 4.26.0. Counts were 1,310 and 1,311 JSON documents or roster lines for original and named Track A, 18 for the fictional default, 4 for the historical default and 4 separately supplied reveal objects.
- **PASS** CLI verified both Track A editions and the historical pack. Search returned `SEMAGLUTIDE` for `Ozempic`. Each `case` produced only the admitted default fields and source; each explicit `reveal` produced the table result. Track A reveal rejected with exit 1. Activation of named Track A and the historical default succeeded, and rollback restored the exact named Track A pin.
- **PASS** Recorded Orange Book reconciliation with `build.py replay --orange-book` and isolated Python. Confirmed both FDA PDFs by digest and inspected their referenced pages with the preinstalled PyMuPDF package. The distribution reports version `2.0` via Python package metadata.
- **Recovered** The first extended Track A manifest mistakenly indexed its previous manifest. Sealing excludes the manifest itself, and the rebuilt pack passed the Rust reader and exact-byte repeat. Fixed a Python test editing escape and added the new rights IDs to the schema after the first audit rejected them. Subsequent suites passed. The archive URL first returned HTTP 403 through web fetch; direct HTTPS retrieval succeeded.
- **NOT_RUN** Desktop/web UI reveal, caching, keyboard and export parity; user observation; non-Windows execution. This card verifies the data boundary and CLI. It supplies no Thai display labels or production approval outcome.

## Integration handoff

The planner reviews and commits the scoped files. For named Track A, consume the full edition from task scratch using its checked-in manifest, then join `names.json` by UNII or call the verified Rust lookup. For historical replay, expose only `fixtures/historical-replay-v1/default` to initial client views. Deliver a selected `reveals/<UNII>.json` only on the distinct reveal action, with release, drug and horizon binding. Neither reveal JSON nor the combined build recipe belongs in the default frontend asset collection. [Pack consumer contract](../../data-pack/SPEC.md#historical-replay).
