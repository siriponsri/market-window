# Lane C source notices

Decision support only. Qualified counsel determines freedom to operate.

| Member | Attribution and rights | Changes and exclusions |
|---|---|---|
| `patent.json` | Patent-to-Pilot EVP development replay, with primary facts credited to the US FDA, US patent publications, Google Patents and the named registries. FDA-authored structured facts follow the FDA website policy. Patent and search facts retain publisher and locator. | Six pinned fragments reduced to US grant identifiers, priority references, dated listing fields and recorded search dispositions. The extract excludes patent prose, inventor names, judgment text and evaluation records. Registry URLs are references. |
| `patent-editions.json`, `fto-fixture.json`, `scientific-fixture.json` | Market Window, Apache-2.0 for original fictional examples. | Synthetic spans are identified on every affected row. The FTO comparison cites the US court order and FDA letter as link-only public sources and retains factual presentation scope. |
| `orange-book.json`, when admitted | US Food and Drug Administration, Orange Book. FDA-published structured facts. Applicant-supplied fields retain their listing provenance. | Exact keyed presentations, patent listings and exclusivity rows. The release date reflects acquisition of the source edition. |
| `chembl.json`, when admitted | ChEMBL, European Molecular Biology Laboratory, European Bioinformatics Institute. CC BY-SA 3.0. The official ChEMBL 37 SQLite archive supplies the projection. The extract and adaptations retain the same licence. | Separate extract of molecule hierarchy, activity, assay and target facts. Values, relation operators and units retain their source representation. No source assay narrative or efficacy estimates. |
| `trials.json`, when admitted | ClinicalTrials.gov, U.S. National Library of Medicine. Registry factual fields with attribution and original record links under its Terms and Conditions. | Bounded field projection. Narrative, attachments, personal fields and results content excluded. Endpoint entries keep kind, ordinal and a locator, plus a time window when it has a simple factual form. |
| `patent-bq.json`, when admitted | Google and IFI CLAIMS Patent Services, Google Patents Public Datasets, CC BY 4.0. | Exact Q1 grant matches and scoped Q2 bibliographic facts only. Exclude sampled Q0 rows from evidence, text, names of individuals and any unverified Thai national-status claim. |

[ChEMBL data downloads and rights](https://www.ebi.ac.uk/chembl/downloads) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) · [ClinicalTrials.gov terms](https://clinicaltrials.gov/terms-conditions) · [FDA website policies](https://www.fda.gov/about-fda/about-website/website-policies) · [Google Patents Public Datasets](https://github.com/google/patents-public-data/blob/master/tables/dataset_Google%20Patents%20Public%20Datasets.md) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

## Build and read

Run from the Market Window root. The first command reads the six named predecessor development fragments and checks the EVP receipt and file hashes.

```powershell
py -3.12 -B data-pack/g3/c/build_replay.py C:/Users/User/Desktop/myProject/_worktrees/ptp-loe-bench
py -3.12 -B data-pack/g3/c/build_fixtures.py
```

The sidecar manifest lists only admitted JSON members. The current dossier projects the sidecar's observation date through G3A. An explicit earlier evidence cutoff reproduces the prior row where an edition exists. Use the direct development module routes under the installed Track A release with key `U:U188XYD42P` for the Scientific, Patent and FTO fixtures. Thai, patent and trial searches remain scoped to the named sources and capture dates.

For FTO actions provide `{ rowId, revision, role }`. Use the returned revision and the local role labels `Patent analyst`, `Regulatory affairs` or `Counsel`. Referral export and explicit removal require the row and revision. Each export is a local preview. The unchanged fixture dependencies retain the same revision between snapshots.

## Lane C row contract

| Module | Row kinds and available fields |
| --- | --- |
| Scientific | "molecule" and "assay" preserve molecule and parent IDs, assay, target and document IDs, standard type, relation, value and unit. "presentation" carries independent FDA identity, form, route and strength when "scientificReference" is true. "trial" carries design, population, endpoint metadata and "hasResults". The technical feasibility task belongs to R&D. |
| Patent | "usGrant" carries US publication, kind, dated listings and "family.thaiLookupId". "thaiLookup" has search scope and separate Thai patent and registration statuses. "listedConstraintRevision" includes "supersedes" only in the revised edition. FDA listing and exclusivity rows are scoped to the associated US presentation. |
| FTO | "claimReview", "scopeCheck" and "thaiReview" carry territory, intended act, route and feature, documented sources, dated status and per-row "reviewAction". "revision" is required for actions on a row. The row statuses distinguish unreviewed, verified, locked, reopened, rejected, parent-missing and unresolved. |

## Reader metadata

Lane C uses the same coverage values as lane B. Each source reference carries the fields "license", "termsUrl" and "coverageState". Unverified licence and terms fields are null. "CAPTURED-SCOPED" identifies an admitted capture, including the offline ChEMBL archive and pinned development facts. "NOT_RUN" identifies fictional evidence, and "SOURCE-UNAVAILABLE" identifies a blocked source documented in the replay.

Scientific reports "memberCoverage" keyed by the logical member filename "trials.json". Its fields are "asOf", "issuer", "coverageState" and "termsUrl". The offline edition reports "PENDING-EVENING". An admitted registry extract reports "CAPTURED-SCOPED" from its own capture date, including a scoped response that yields zero matching rows. A cutoff before the recorded assessment omits the coverage entry.

FTO task IDs remain "review/<rowId>". The record includes an English "label" for existing consumers and a stable localization key in "labelKey". Keys are "fto.parent-missing", "fto.rejected", "fto.unresolved", "fto.reopened", "fto.unreviewed" and "fto.verified". Referral previews return the same task identity and key.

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
