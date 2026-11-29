# Verify and install Market Window pack v1

Run the commands from the Market Window repository root in PowerShell. Use Python 3.12 and Rust with Cargo. The crate declares Rust 1.89 as its minimum. The tested Windows GNU toolchain was Rust and Cargo 1.100.1. The Python reference builder needs only the PSF-2.0 standard library. Rust dependency versions and archive checksums are in [Cargo.lock](../crates/mw-pack/Cargo.lock).

## Rebuild the public pack

Choose a fresh download directory and output directory for each build. This example uses the capture date of the pinned build. If obtaining identical archived bytes later, keep the original date for byte reproduction and record the new download date in the acquisition log.

```powershell
$scratch = '../_scratch/mw-g1'
$download = Join-Path $scratch 'zenodo-24629100'
$zip = Join-Path $download 'track-a-release.zip'
$pack = Join-Path $scratch 'track-a-v1-verified'
New-Item -ItemType Directory -Path $download
curl.exe -fSL --max-time 90 --output $zip https://zenodo.org/api/records/24629100/files/track-a-release.zip/content
py -3.12 -I data-pack/builder/build.py track-a $zip $pack --retrieved-on 2026-11-29
```

The builder checks the public ZIP before opening it. It verifies the release and freeze manifests, admitted member hashes, the release rights table, ordered roster identities, and review weights. The ZIP's SHA-256 is `acb533afb45f34f40d2ece2b97bc72b2b08fc3f6919fd73e1eb7064bf6e8049a`. The published roster SHA-256 is `31d35d30854006586bf0e9642e6b4abb5f11def7b3da2138599323292173597c`. The exact registry snapshot metadata and the forecast input digests are pinned in the release. [External pin inventory](https://github.com/siriponsri/loe-bench-readout/blob/b78c774/docs/loe-bench/freeze-digests.json), [Zenodo release](https://doi.org/10.5281/zenodo.24629100).

```powershell
$pin = '001ad54e1b2395cf86223723e28cd5fb57a12d2539935e1ccf94b907de5064ec'
if ((Get-FileHash data-pack/track-a-v1.manifest.json).Hash -ne $pin) { throw 'Reference manifest mismatch' }
if ((Get-FileHash (Join-Path $pack 'manifest.json')).Hash -ne $pin) { throw 'Rebuilt manifest mismatch' }
$crate = 'crates/mw-pack/Cargo.toml'
$target = Join-Path $scratch 'cargo-target'
cargo build --locked --manifest-path $crate --target-dir $target
$mw = Join-Path $target 'debug/mw-pack.exe'
& $mw verify $pack $pin
```

The expected response is `track-a-20261127`, version `1.0.0`, with 651 drugs and 130 slots at each horizon. Each M3 slot has weight 1. The positive-weight counts for B1 are 149 and 144 because its boundary ties share the same 130-slot capacity. The separate horizon digests below cover consecutive slices of the exact roster stream, including original line terminators. Zenodo publishes one digest over the combined stream. [Reference pack manifest](track-a-v1.manifest.json).

| Window | Roster slice SHA-256 | Projected forecast SHA-256 | M3 queue SHA-256 |
| --- | --- | --- | --- |
| 12 months | `fdfb57e99f74824f54ee6212f53871183e65e39f00cd766e0b7edaf2d2e7d106` | `edfebc5cfb873715e5f0bdbb374b84fc359b30a7a4ff5f443773036fa178bb09` | `976aaa530ca623d9f0dbe0647aea935fd1a8b3766b9d40cfb3decc872392cf42` |
| 24 months | `bc0a7cdd36ec1ae29136a7895a4d844af71e4b232d55262efb05fe708eedb82a` | `65c6435c5bf30fbef4e6eab7221db3b165c132a60817dacddc65834721cee0d0` | `029d4a30864f42c61bbc82a288f7a3f930cdbf128912c8d10dc90f7aa18bee77` |

## Exercise activation, rollback and reveal

Choose a new local store for this exercise. The first activation installs Track A. The second makes a five-drug fictional pack active. Rollback restores the verified Track A manifest.

```powershell
$store = Join-Path $scratch 'store-smoke'
$fixture = 'data-pack/fixtures/replay-v1'
$fixturePin = '5fc86cbb59b3ad3c310ab31bba8d0979ef6bfdb9a6b8e516ddffbba7f1756ef7'
$revealPin = '1ca8b4d11b37188aa86ad5e75206768cdeeaad1f5b8ecdefb113a7103e9a3fa0'
& $mw activate $store $pack $pin
& $mw activate $store "$fixture/default" $fixturePin
& $mw active $store
& $mw reveal "$fixture/default" $fixturePin "$fixture/reveal.json" $revealPin 'FICTIONAL SAMPLE 1' 12
& $mw reveal $pack $pin "$fixture/reveal.json" $revealPin 'FICTIONAL SAMPLE 1' 12
& $mw rollback $store
& $mw active $store
```

The explicit fictional reveal returns one event. The same request on Track A exits 1. All other commands above exit 0.

## Rebuild the named Track A edition

Use the same verified Zenodo ZIP as above. The FDA latest URL may advance. The builder accepts the archived 4 August 2026 bytes by hash. For the captured edition, the downloaded ZIP was 20,344,194 bytes and its name member was 83,140,887 bytes. The ZIP SHA-256 is `c63082f452eed6a172bc90a9a09ef54e298373edfca790c82237997b5edf874e`. The member SHA-256 is `8269172c761da300aa26f3a0e4718d961771058dc9fe880ee0c92b317e62fb59`. Preserve a verified copy of the edition for later reproducibility. [FDA archive](https://precision.fda.gov/uniisearch/archive), [FDA UNII rights](https://open.fda.gov/data/unii/).

```powershell
$g2 = '../_scratch/mw-g2-data'
$g2Target = Join-Path $g2 'cargo-target'
cargo build --offline --locked --manifest-path $crate --target-dir $g2Target
$mw = Join-Path $g2Target 'debug/mw-pack.exe'
$namesDownload = Join-Path $g2 'unii-names'
New-Item -ItemType Directory -Path $namesDownload
$namesZip = Join-Path $namesDownload 'UNIIs.zip'
curl.exe -fsSL --output $namesZip https://precision.fda.gov/uniisearch/archive/latest/UNIIs.zip
$named = Join-Path $g2 'track-a-v1-named'
py -3.12 -I data-pack/builder/build.py track-a $zip $named --retrieved-on 2026-11-29 --unii-names $namesZip --unii-retrieved-on 2026-11-29
$namedPin = '1d805449d78fb10eef478d269bd50ec0b5f73ef38f02df88fc769b11fc1f688a'
if ((Get-FileHash (Join-Path $named 'manifest.json')).Hash -ne $namedPin) { throw 'Named manifest mismatch' }
& $mw verify $named $namedPin
& $mw search $named $namedPin 'Ozempic'
```

The named edition verifies as `track-a-20261127` version `1.1.0`, with 651 display names, 639 FDA UNII records and 5,002 retained synonyms. The other 28 identities use roster names. The first result for `Ozempic` is `U:53AXN4NNHX` (`SEMAGLUTIDE`). The complete edition is 1,715,960 bytes. `names.json` has SHA-256 `91d6043be99b260088ebe6b33a25a464c5581123b82fd9fd1fc2c1b70e8c2ad0`. Both horizons retain the exact roster, score and queue digests above. [Named edition manifest](track-a-v1-names.manifest.json).

## Verify the historical replay

The replay fixture contains a 1 January 2014 default and one explicit reveal per drug. Use a fresh destination to reproduce it. The optional archive check verifies exactly 44 source row locators against the original archived Orange Book.

```powershell
$history = 'data-pack/fixtures/historical-replay-v1'
$replayPin = '78cf25b6bd2f487c0f1b2cdeb8a9c00d481106414f25ced98f7f0b18535b8646'
$obDownload = Join-Path $g2 'orange-book-wayback'
New-Item -ItemType Directory -Path $obDownload
$ob = Join-Path $obDownload 'UCM163762.zip'
$obUrl = 'https://web.archive.org/web/20130906105914id_/http://www.fda.gov/downloads/Drugs/InformationOnDrugs/UCM163762.zip'
curl.exe -fsSL --output $ob $obUrl
py -3.12 -I data-pack/builder/build.py replay "$g2/replay-ob-verified" --orange-book $ob
& $mw verify "$history/default" $replayPin
& $mw case "$history/default" $replayPin 'U:A8910SQJ1U'
$soliPin = '9fc3933568c057c83cb9eb816e7a960fe8c913dfb6b81a7e77fc21dacc07af40'
& $mw reveal "$history/default" $replayPin "$history/reveals/A8910SQJ1U.json" $soliPin 'U:A8910SQJ1U' 24
```

The default case command resolves two date-eligible Orange Book claims to a single source. The explicit reveal returns one later result for the selected case. The replay fixture is 21,696 bytes. Use the pins below for additional reveal requests.

| Stable drug ID | Reveal SHA-256 |
| --- | --- |
| `U:A8910SQJ1U` | `9fc3933568c057c83cb9eb816e7a960fe8c913dfb6b81a7e77fc21dacc07af40` |
| `U:AZV954TZ9N` | `4469879eaf2d75d7f7a6cc98f4ad41af0a396be11f8af4dc71a9d010e7f08fe5` |
| `U:U188XYD42P` | `f71991333f2d9b73919c0396f6b1d9ad0e0d82ef5b81dbf86383306788c2fd4c` |

## Run all adapter checks

The repository tests used Python 3.12.10, rustc and Cargo 1.100.1 on Windows GNU and jsonschema 4.26.0 for the optional schema check. The G2 run passed 5 Python tests and 11 Rust tests, including the full-roster name test below. Use `--include-ignored` with a rebuilt named pack to run all 10 sample name queries. Schema audit checks both Track A editions, both replay defaults and the four explicit reveals. The build has no Python package dependency. The audit imports the separately installed MIT-licensed `jsonschema`.

```powershell
$env:MW_PACK_TEST_TMP = (Resolve-Path $g2).Path
$env:MW_PACK_NAMED_TRACK_A = (Resolve-Path $named).Path
$env:TEMP = $env:MW_PACK_TEST_TMP
$env:TMP = $env:MW_PACK_TEST_TMP
py -3.12 -I data-pack/builder/test_build.py
cargo test --offline --locked --manifest-path $crate --target-dir $g2Target -- --include-ignored
$revealPaths = @(Get-ChildItem "$history/reveals/*.json" | Select-Object -ExpandProperty FullName)
py -3.12 -I data-pack/builder/audit_schema.py $pack $named "$fixture/default" "$history/default" --fictional-reveal "$fixture/reveal.json" --historical-reveal @revealPaths
```

To check installation with the new kind, activate the named pack in a fresh store, activate the historical default, then roll back. The returned active manifest must be `$namedPin`. The store installs only the files inside the historical default. Build failures, test corrections and client acceptance limits are recorded in the [MW-G2-DATA receipt](../docs/receipts/MW-G2-DATA.md).
