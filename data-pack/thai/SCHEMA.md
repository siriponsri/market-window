# Thai data add-on format v1

JSON uses UTF-8. Files ending in `.jsonl` contain one object per line. Observed source rows and fixtures have different entrypoints. Every fixture object, including nested records, carries `synthetic: true`. Observed tables omit that marker. Use separate readers for the two inputs.

## Manifests

Each acquisition manifest has `schema_version: 1` and `entries`. Acquired entries have `id`, `status: "acquired"`, `publisher`, `url`, `period`, `retrieved_at_utc`, `licence`, `licence_url` when known, `path`, `size_bytes` and `sha256`. Paths are relative to the manifest. Failed entries have `status: "blocked"` and `error`. For streamed projections, `source_sha256` and `source_size_bytes` describe the unstored upstream response. Source and artifact locators resolve text as received. The projection digest verifies retained bytes independently of the source digest.

For price transcriptions, create `entries.json` as an array of the acquired fields above, prior to adding the size and digest. Include `projection: "manual-price"`, `source_sha256: null`, and `source_capture: "viewed, factual transcription; source bytes not retained"`. Put each source in its own subdirectory. Each JSONL object has these fields.

| Field | Meaning |
| --- | --- |
| `price_type` | `official_reference`, `hospital_reference` or `programme_supplier_offer`. |
| `ingredient`, `salt`, `strength_mg`, `form`, `route` | Source presentation. Set salt to null when unreported. |
| `price_thb`, `currency`, `price_unit` | Exact decimal as a string, currency THB, and price basis tablet, capsule, or pack. |
| `pack_units`, `quantity` | Pack size and quantity in dosage units when reported. Null means unknown. |
| `period`, `locator` | Applicable source date or edition and exact row, section and page where available. |

## Reference projections

Each final row has a `source` object with `source_id`, `publisher`, `edition`, `url`, `locator`, `source_sha256` and `artifact_sha256`. Price rows can have a null source digest for a manual public-view transcription. The builder verifies projection bytes against their manifest, preserving concrete source locators for review.

- **Licensees** carry `role`, `licence_type`, `organisation_th`, nullable `organisation_en`, and nullable `province_th`. A row represents a source site record. One organisation can have multiple sites.
- **Awards** carry `project_id`, `territory`, `fiscal_year_be`, `signed_date_source`, nullable `agreed_project_thb` as an exact decimal string, scoped claim-safe title fragment, gated organisation names, `matches`, `match_state`, `confirmed`, and `occurrences`. Exact repetitions count once. Any retained fields that disagree lead to `conflict`, with source locators in `conflicting_sources` and project total withheld. `ingredient_allocated_thb` is always null. Candidate means one known roster moiety was found in a scoped title. Ambiguous means multiple known moieties or identities. Unknown can include titles with no admitted alias. Known matches can still omit other drugs. A candidate match requires separate presentation and reviewer checks before Scout can count it. The source-row locator counts CSV physical line endings starting with the header.
- **Prices** add nullable `match` and `match_state` to the transcription fields. The join uses the exact source ingredient name and single-moiety roster ID. Form, route, strength and salt travel as independent attributes.
- **Trade** contains `year` (Gregorian), `hs_code`, `direction`, `territory`, `currency`, observed months and observed THB value. Annual value is null without 12 months. Any mapping from grouped HS value to active ingredient is unknown.
- **Diabetes** has observed `year`, `territory`, `value`, `unit` and `measure`. Missing years remain gaps. The denominator is age 20 to 79.
