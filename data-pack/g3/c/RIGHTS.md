# Lane C source notices

Decision support only. Qualified counsel determines freedom to operate.

| Member | Attribution and rights | Changes and exclusions |
|---|---|---|
| `patent.json` | Patent-to-Pilot EVP development replay, with primary facts credited to the US FDA, US patent publications, Google Patents and the named registries. FDA-authored structured facts follow the FDA website policy. Patent and search facts retain publisher and locator. | Six pinned fragments reduced to US grant identifiers, priority references, dated listing fields and recorded search dispositions. The extract excludes patent prose, inventor names, judgment text and evaluation records. Registry URLs are references. |
| `patent-editions.json`, `fto-fixture.json`, `scientific-fixture.json` | Market Window, Apache-2.0 for original fictional examples. | Synthetic spans are identified on every affected row. The FTO comparison cites the US court order and FDA letter as link-only public sources and retains factual presentation scope. |
| `fto.json` | Listing facts: US Food and Drug Administration, Orange Book. Claim text: Google Patents Public Data by IFI CLAIMS Patent Services and Google, CC BY 4.0, read through the `patgr-data/us-patent-claims` index on Hugging Face at a pinned commit. | One row for each pack drug and unexpired listed US patent. The claim is the first independent claim, cut at 600 characters and marked when longer. Drawings are replaced with "[drawing]". No other patent prose, inventor names or legal judgment. Patents without a claim in the index have no claim text. |
| `orange-book.json`, when admitted | US Food and Drug Administration, Orange Book. FDA-published structured facts. Applicant-supplied fields retain their listing provenance. | Exact keyed presentations, patent listings and exclusivity rows. The release date reflects acquisition of the source edition. |
| `us-listings.json` | US Food and Drug Administration, Orange Book. FDA-published structured facts that applicants submit. | Every patent and exclusivity line of the pack drugs' own US applications, including dates that have passed and patents with a delisting request. Products share a row only when FDA gives them the same date, flags and use codes. Each source reference names the exact file lines. |
| `chembl.json`, when admitted | ChEMBL, European Molecular Biology Laboratory, European Bioinformatics Institute. CC BY-SA 3.0. The official ChEMBL 37 SQLite archive supplies the projection. The extract and adaptations retain the same licence. | Separate extract of molecule hierarchy, activity, assay and target facts. Values, relation operators and units retain their source representation. No source assay narrative or efficacy estimates. |
| `trials.json`, when admitted | ClinicalTrials.gov, U.S. National Library of Medicine. Registry factual fields with attribution and original record links under its Terms and Conditions. | Bounded field projection. Narrative, attachments, personal fields and results content excluded. Endpoint entries keep kind, ordinal and a locator, plus a time window when it has a simple factual form. |
| `trials-pack.json` | ClinicalTrials.gov, U.S. National Library of Medicine, under its Terms and Conditions. The page shows the date on which the registry processed the data and links every study to its record. Market Window claims no ownership of the registry data. | Modified: a selection of interventional studies matched by drug name, at most five bioequivalence or bioavailability studies and three Phase 3 studies for each drug, reduced to codes, numbers, dates, ages, condition terms and institutional sponsor names. Titles, narrative, outcomes, contacts and individual sponsor names are left out. The terms ask users to keep the data current, so refresh this member or remove it. |
| `mechanisms.json` | ChEMBL, European Molecular Biology Laboratory, European Bioinformatics Institute. CC BY-SA 3.0. This extract keeps the same licence. | Modified: ChEMBL 37 records read through its public API, limited to the parent molecule of each matched approved drug and its mechanisms of action. References and comments are left out. |
| `patent-bq.json`, when admitted | Google and IFI CLAIMS Patent Services, Google Patents Public Datasets, CC BY 4.0. | Exact Q1 grant matches and scoped Q2 bibliographic facts only. Exclude sampled Q0 rows from evidence, text, names of individuals and any unverified Thai national-status claim. |

[ChEMBL data downloads and rights](https://www.ebi.ac.uk/chembl/downloads) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) · [ClinicalTrials.gov terms](https://clinicaltrials.gov/terms-conditions) · [FDA website policies](https://www.fda.gov/about-fda/about-website/website-policies) · [Google Patents Public Datasets](https://github.com/google/patents-public-data/blob/master/tables/dataset_Google%20Patents%20Public%20Datasets.md) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

## Build and read

Run from the Market Window root. The first command reads the six named predecessor development fragments and checks the EVP receipt and file hashes.

```powershell
py -3.12 -B data-pack/g3/c/build_replay.py <ptp-loe-bench worktree>
py -3.12 -B data-pack/g3/c/build_fixtures.py
```

The sidecar manifest lists only admitted JSON members. The current dossier projects the sidecar's observation date through G3A. An explicit earlier evidence cutoff reproduces the prior row where an edition exists. Use the direct development module routes under the installed Track A release with key `U:U188XYD42P` for the Scientific and Patent fixtures. The FTO fixture opens only with the sample pack. Thai, patent and trial searches remain scoped to the named sources and capture dates.

For FTO actions provide `{ rowId, revision, role }`. Use the returned revision and the local role labels `Patent analyst`, `Regulatory affairs` or `Counsel`. Referral export and explicit removal require the row and revision. Each export is a local preview. The unchanged fixture dependencies retain the same revision between snapshots.

## Lane C row contract

| Module | Row kinds and available fields |
| --- | --- |
| Scientific | "molecule" and "assay" preserve molecule and parent IDs, assay, target and document IDs, standard type, relation, value and unit. "presentation" carries independent FDA identity, form, route and strength when "scientificReference" is true. "mechanism" carries the mechanism, action type and target ID recorded by ChEMBL. "trial" carries design, population, endpoint metadata and "hasResults". A trial from `trials-pack.json` also carries "group" ("be" or "phase3"), "groupTotal" for all matched studies of that group, "processed" for the registry date and "registry" for the admitted facts. The technical feasibility task belongs to R&D. |
| Patent | "usGrant" carries US publication, kind, dated listings and "family.thaiLookupId". "thaiLookup" has search scope and separate Thai patent and registration statuses. "listedConstraintRevision" includes "supersedes" only in the revised edition. FDA listing and exclusivity rows are scoped to the associated US presentation, or to one US application and its product numbers in `us-listings.json`. Both kinds also appear in the Thai view with territory "US". |
| FTO | "claimReview", "scopeCheck" and "thaiReview" carry territory, intended act, route and feature, documented sources, dated status and per-row "reviewAction". "revision" is required for actions on a row. The row statuses distinguish unreviewed, verified, locked, reopened, rejected, parent-missing, claim-missing and unresolved. The real rows in `fto.json` serve the Track A packs. The fictional rows serve only the sample pack. |

## Reader metadata

Lane C uses the same coverage values as lane B. Each source reference carries the fields "license", "termsUrl" and "coverageState". Unverified licence and terms fields are null. "CAPTURED-SCOPED" identifies an admitted capture, including the offline ChEMBL archive and pinned development facts. "NOT_RUN" identifies fictional evidence, and "SOURCE-UNAVAILABLE" identifies a blocked source documented in the replay.

Scientific reports "memberCoverage" keyed by the logical member filename "trials.json". Its fields are "asOf", "issuer", "coverageState" and "termsUrl". The offline edition reports "PENDING-EVENING". An admitted registry extract reports "CAPTURED-SCOPED" from its own capture date, including a scoped response that yields zero matching rows. A cutoff before the recorded assessment omits the coverage entry.

FTO task IDs remain "review/<rowId>". The record includes an English "label" for existing consumers and a stable localization key in "labelKey". Keys are "fto.parent-missing", "fto.claim-missing", "fto.rejected", "fto.unresolved", "fto.reopened", "fto.unreviewed" and "fto.verified". Referral previews return the same task identity and key.

## FTO rebuild

The row rule is in the header of `build_fto.py`. The Orange Book archive comes from the FDA download page. The capture needs `zstandard`, keeps its records in ignored `local-data/fto/` and resumes from what is on disk.

```powershell
py -3.12 -B data-pack/g3/c/acquire_fto.py <orange-book.zip> <pack> local-data/fto/claims.jsonl --revision <dataset commit> --as-of <date>
py -3.12 -B data-pack/g3/c/build_fto.py <orange-book.zip> <pack> local-data/fto/claims.jsonl data-pack/g3/c/fto.json --as-of <date> --orange-book-edition <date> --base-digest <digest> --claims-revision <dataset commit>
py -3.12 -B data-pack/g3/c/check_fto.py local-data/fto/claims.jsonl <folder of USPTO claims files> --report local-data/fto/check.json
```

The check compares the captured claims with the USPTO release of PatentsView claims (DOI 10.5281/zenodo.15062183), which ends with 2024. A new Orange Book edition changes the revision of every US row, so it reopens every verified row. After a rebuild, assign a new sidecar revision and update the hashes in the lane manifest, the root manifest and `app/pins.json`.

## US listings rebuild

The listings come from the same Orange Book archive as the FTO rows. Rebuild both from one edition.

```powershell
py -3.12 -B data-pack/g3/c/us_listings.py <orange-book.zip> <pack> --edition <date> --captured <date>
```

## Studies and mechanisms rebuild

The selection rules are in the header of `science_pack.py`. The raw pages stay in ignored `local-data/g3c/science-pack/`. To refresh, capture into an empty folder. The script stops if the registry changes during the capture.

```powershell
py -3.12 -B data-pack/g3/c/science_pack.py local-data/g3c/science-pack <pack> --capture
py -3.12 -B data-pack/g3/c/build_fixtures.py --revision <next> --as-of <date>
```

## Refresh the studies

One command refreshes `trials-pack.json`. Capture the registry into a new empty folder outside Git. The command rebuilds the candidate in that folder, compares it with the committed file and prints the report. It does not change the repository. Add `--apply` only after reading the report. It replaces the committed file and updates only the manifest entry of that file. Add `--allow-drop` when the capture really lists fewer studies. `--check` prints the age of the committed data in days and exits 1 when it is older than 30 days, with no network.

```powershell
py -3.12 -B data-pack/g3/c/refresh_studies.py --check
py -3.12 -B data-pack/g3/c/refresh_studies.py --work local-data/studies-refresh-YYYYMMDD --pack <pack>
py -3.12 -B data-pack/g3/c/refresh_studies.py --work local-data/studies-refresh-YYYYMMDD --pack <pack> --apply
```

After `--apply`, run `local-data/pin.py`, stage the two changed files, run the lane tests and follow the release steps. A failed capture removes its work folder. The candidate keeps only factual registry fields, never contacts or names of private persons.

## ChEMBL 37 offline rebuild

Run the bounded extractor against an approved local mirror of the official archive. It verifies the published SHA-256, checks destination free space, extracts only the SQLite member and deletes that extracted member after projecting two molecules. The extract records the query and parameter hashes and coverage. The SQL is in the extractor.

```powershell
py -3.12 -B data-pack/g3/c/extract_chembl37.py <path-to-chembl_37_sqlite.tar.gz>
py -3.12 -B data-pack/g3/c/build_fixtures.py --revision 3
```

After subsequent admissions, assign a new sidecar revision and assembly date, then update the shared pin through A-BE.

## PENDING-EVENING

Run each acquisition separately. Repeat with the same capture label to resume previously verified responses. Candidate outputs stay in ignored `local-data/g3c/`. Source review precedes adding any candidate to the sidecar.

```powershell
py -3.12 -B data-pack/g3/c/acquire_science.py --capture g3c-evening
& ../_scratch/mw-provider-venv/Scripts/python.exe -B data-pack/g3/c/bigquery_patents.py
```

The default BigQuery command fetches metadata and dry-runs Q0, Q1 and Q2 with the cache disabled. It writes redacted metadata, exact statements, parameters and digests under `local-data/g3c/bigquery/`. Q2's initial bindings are a typed empty array until there are confirmed Q1 family IDs. With an independently verified remaining free allowance, supply `--verified-free-bytes` and the exact verified integer number of bytes. The script requires that the per-job maximum also fits the remaining aggregate so that an estimate change cannot exceed the envelope. It stops on an uncertain dispatch. Use `--reconcile` to fetch the existing job by its recorded ID. A missing or unsettled job continues to reserve its slot and bytes.

Import a reviewed B-BE slice by pin from the sibling receipt. Rebuild the manifest using the current revision options.

```powershell
py -3.12 -B data-pack/g3/c/import_orange_book.py data-pack/g3/b/orange-book.json --sha256 <reviewed-slice-sha256>
py -3.12 -B data-pack/g3/c/build_fixtures.py --revision 3
```
