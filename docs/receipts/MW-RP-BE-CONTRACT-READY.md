# MW-RP-BE contract ready

Frozen `mw-research/1.0.0`. The UI can read `Backend.research.read({baseDigest, asOf, binding})`. Import wire types from `app/src/lib/research/index.ts`. The Rust counterpart is `app/crates/mw-app-core/src/research.rs`.

Use [current](../../data-pack/research/fixtures/FIXTURE-pane.json) and [stale](../../data-pack/research/fixtures/FIXTURE-stale-pane.json) examples for UI work. Both examples contain fictional values. Resolve `field.scopeId` and `field.traceId` by ID. Trace source and receipt each carry their own locator and SHA-256. A withheld or stale field can have an explicit missing-support trace. Use `binding: null` for general evidence, and pass the full locally selected case binding for case evidence. General evidence retains its own scope. A stale response withholds case values and clears the current header.

The installed current edition uses `RESEARCH_EDITION_AS_OF` from the research index with the selected base's `manifest_sha256`. The G2 forecast cutoff predates this edition and yields an unavailable pane. An explicit historical date remains supported. Use `NonNullable<Status>` for chip props after the UI checks the field status. See the [implementation receipt](MW-RP-BE.md) for runtime evidence.
