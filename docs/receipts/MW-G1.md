# MW-G1 | Freeze the public data pack

29 November 2026

## Decision

**PASS for executor acceptance.** Pack v1 reproduces the public Track A rosters and weighted 12- and 24-month review queues. The default Rust reader verifies bytes, rights, sources and disclosure before it returns any records. The local store switches a verified pack and rolls back to the previous verified pack. The full build is 1,399,928 bytes and is kept in the task scratch directory. The repository deliverables include its manifest and a separate fictional replay fixture of 26,733 bytes in 13 files. Integration and publication await planner review.

[Specification](../../data-pack/SPEC.md), [schema](../../data-pack/schema-v1.json), [verification guide](../../data-pack/VERIFY.md), [full manifest](../../data-pack/track-a-v1.manifest.json).

## Source and byte evidence

The public readout copy supplied for this card is identified as `b78c774`. Its offline checker reported PASS for the exact Zenodo ZIP, ten arm files, freeze, release and lock manifests, and 25 source pins. The pack uses three of the published deterministic arms, B1, M1 and M3. Builder inputs are selected members of the pinned public ZIP. The registry adapter provides baseline NDA links and the roster provides key components. Presentation data stays unknown. The builder independently checks the upstream rights table. Restricted NBER inputs remain recipe-only. [Readout digest inventory](https://github.com/siriponsri/loe-bench-readout/blob/b78c774/docs/loe-bench/freeze-digests.json), [Zenodo release](https://doi.org/10.5281/zenodo.24629100).

| Verified bytes | SHA-256 |
| --- | --- |
| Zenodo ZIP, 15,983,054 bytes | `acb533afb45f34f40d2ece2b97bc72b2b08fc3f6919fd73e1eb7064bf6e8049a` |
| `release.json` | `879d27d9e60fb141d0e46ec2bc17aad3de61938460e678e7178841a8d2ca6d76` |
| `freeze-manifest.json` | `8a78b318a8791649edbee2daab12a4db2d8aa72e33758cd27ae2145a9114c38d` |
| `RIGHTS.csv` | `cfdc47614a26ec741ffdf9d21ed269100ca7ac5aa51831035ad5aee783a9f09c` |
| `identity.json` | `00d821207939472eed783771b3d60dc4a1a2493ec32e591f671a69f0c6b846a9` |
| `roster.jsonl`, both horizons, exact published bytes | `31d35d30854006586bf0e9642e6b4abb5f11def7b3da2138599323292173597c` |
| `B1_predictions.jsonl` | `03512b32026d929e8cdcce2a352bfbdafef0d90473330e7177b6e6ca36346c13` |
| `M1_predictions.jsonl` | `a89086db767ba27e8c15927138c6c2eff2d0b52217679f0bee89c18b9997edd0` |
| `M3_predictions.jsonl` | `cee7d7a4f77dd57424b7420ccb5c7b5c48dda68a067242bebe52fee45598d410` |
| Full pack manifest, all 12 files matched in a second build | `001ad54e1b2395cf86223723e28cd5fb57a12d2539935e1ccf94b907de5064ec` |
| Fictional default manifest | `5fc86cbb59b3ad3c310ab31bba8d0979ef6bfdb9a6b8e516ddffbba7f1756ef7` |
| Separate fictional reveal | `1ca8b4d11b37188aa86ad5e75206768cdeeaad1f5b8ecdefb113a7103e9a3fa0` |

| Horizon and end date | Drugs | M3 slots and weight | Roster slice SHA-256 | Projected forecast SHA-256 | M3 queue SHA-256 |
| --- | ---: | --- | --- | --- | --- |
| 12 months, 2027-11-27 | 651 | 130 at weight 1 | `fdfb57e99f74824f54ee6212f53871183e65e39f00cd766e0b7edaf2d2e7d106` | `edfebc5cfb873715e5f0bdbb374b84fc359b30a7a4ff5f443773036fa178bb09` | `976aaa530ca623d9f0dbe0647aea935fd1a8b3766b9d40cfb3decc872392cf42` |
| 24 months, 2028-11-27 | 651 | 130 at weight 1 | `bc0a7cdd36ec1ae29136a7895a4d844af71e4b232d55262efb05fe708eedb82a` | `65c6435c5bf30fbef4e6eab7221db3b165c132a60817dacddc65834721cee0d0` | `029d4a30864f42c61bbc82a288f7a3f930cdbf128912c8d10dc90f7aa18bee77` |

B1 at 12 months has 124 rows of weight 1 and 25 rows of weight 0.24. B1 at 24 months has 112 rows of weight 1 and 32 rows of weight 0.5625. Each sums to 130 slots. M1 has 130 rows of weight 1 at both horizons. The prospective results remain pending.

## Reproduction and tests

Observed versions were Python 3.12.10, rustc 1.100.1 (`20ddd0171`), Cargo 1.100.1 (`3acc79c0c`), Rustfmt 1.11.0-stable (`20ddd01716`) and jsonschema 4.26.0 for the optional schema audit. The Rust target was `x86_64-pc-windows-gnu`. Python uses the PSF-2.0 standard library. The audit used a preinstalled jsonschema library under MIT. The 21 cached Rust archives matched their source SHA-256 pins in Cargo.lock. Direct dependencies are serde 1.0.229, serde_json 1.0.154 and sha2 0.11.2, each MIT or Apache-2.0. Transitive crates use MIT or Apache-2.0 except memchr 2.8.3 (Unlicense or MIT), unicode-ident 1.0.27 ((MIT or Apache-2.0) and Unicode-3.0) and zmij 1.0.23 (MIT). Cargo.lock SHA-256 is `04305fa330fad299954562cdadca9d2c40da75bc97a39f8b5f68798615a14c76`.

From the Market Window root with Rust on PATH, the build and test commands were as follows. The separate `verify_freeze.py` command ran from the read-only public readout copy.

```powershell
curl.exe -fSL --max-time 90 --output ../_scratch/mw-g1/zenodo-24629100/track-a-release.zip https://zenodo.org/api/records/24629100/files/track-a-release.zip/content
py -3.12 -I scripts/verify_freeze.py ../_scratch/mw-g1/zenodo-24629100/track-a-release.zip
py -3.12 -I data-pack/builder/build.py track-a ../_scratch/mw-g1/zenodo-24629100/track-a-release.zip ../_scratch/mw-g1/track-a-v1-verified --retrieved-on 2026-11-29
py -3.12 -I data-pack/builder/build.py track-a ../_scratch/mw-g1/zenodo-24629100/track-a-release.zip ../_scratch/mw-g1/track-a-v1-repeat --retrieved-on 2026-11-29
py -3.12 -I data-pack/builder/build.py fixture ../_scratch/mw-g1/replay-v1-final
$env:MW_PACK_TEST_TMP = (Resolve-Path ../_scratch/mw-g1).Path
$env:TEMP = $env:MW_PACK_TEST_TMP
$env:TMP = $env:MW_PACK_TEST_TMP
py -3.12 -I data-pack/builder/test_build.py
cargo generate-lockfile --offline --manifest-path crates/mw-pack/Cargo.toml
cargo test --offline --locked --manifest-path crates/mw-pack/Cargo.toml --target-dir ../_scratch/mw-g1/cargo-target
cargo build --offline --locked --manifest-path crates/mw-pack/Cargo.toml --target-dir ../_scratch/mw-g1/cargo-target
```

- **PASS, Python** with 3 tests. The offline unit suite checks ZIP rejection, uniform boundary weights and exact fixture regeneration.
- **PASS, schema** using the optional Draft 2020-12 validation command in [VERIFY.md](../../data-pack/VERIFY.md#run-the-tests). Validated 8 JSON documents and 1,302 roster lines in Track A, 8 JSON documents and 10 roster lines in the fixture default, and the separate reveal document.
- **PASS, Rust** with 8 unit tests and no warnings on the final run. Tests include every default member's byte mutation, manifest mutation, rehashed reveal fields, later evidence, extra files, path keys, changed rights, an incorrect M3 queue, explicit reveal, failed activation and corrupt-target rollback rejection.
- **PASS, CLI** using the exact pin and commands in [VERIFY.md](../../data-pack/VERIFY.md). Ran `verify`, two `activate` calls, `active`, the fictional `reveal`, the rejected Track A `reveal` (exit 1), `rollback` and another `active`. The last two calls returned the original Track A manifest and counts.
- **PASS, formatting** with `rustfmt --edition 2024 --check crates/mw-pack/src/lib.rs crates/mw-pack/src/main.rs` using the extracted formatter on Windows.

## Failures and limits

- **Recovered.** The default Rust toolchain lacked the rustfmt component. The official Rust 1.100.1 Windows GNU component was downloaded in a separate scratch directory and matched SHA-256 `afd648c7ae9855adf942804d8ad41ff31b0d9636e9347c26ea45ea0211400fa2`. The first direct launch lacked the installed toolchain's DLL search path. Prepending the directory reported by `rustup which rustc` allowed the formatter and its check to run. [Official Rust distribution manifest](https://static.rust-lang.org/dist/channel-rust-1.100.1.toml).
- **Recovered.** The first Rust compile found that the output of sha2 0.11.2 does not implement `LowerHex`. Per-byte hexadecimal formatting fixed it. The locked crate then built and passed all tests.
- **Recovered.** The web fetch tool could not load the DOI or public GitHub revision in this session. The Zenodo REST download and the public readout copy supplied the independently checked bytes and pins.
- **BLOCKED, independent NBER terms page fetch.** The page returned HTTP 403 to the web fetch tool. Recipe-only handling follows the pinned release rights table.
- **NOT_RUN.** Real historical G2 cases, client caching and export behavior, macOS and Linux, power-loss recovery and prospectively observed outcomes. Reveal verification in G1 uses the clearly labelled fictional replay.
- **Scope.** The checked producer and reader cover the registered Track A snapshot and the fictional fixture. Ingredients represented only by UNIIs require reviewed name enrichment for a name-first G2 search. The pack contains frozen scores and their provenance, with presentation details unknown in this edition.

## Next action

The planner reviews and commits the card paths. G2 can consume the typed reader and verify the historical-user journey through search, citations and exports. Preserve the full manifest pin and retain a separate acceptance record when real historical payloads are admitted.
