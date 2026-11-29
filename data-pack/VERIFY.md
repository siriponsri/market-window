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

## Run the tests

Use `--offline` for Cargo when the locked crates are already cached. The Python fixture tests require only the checked-in fixture and the standard library.

```powershell
$env:MW_PACK_TEST_TMP = (Resolve-Path $scratch).Path
$env:TEMP = $env:MW_PACK_TEST_TMP
$env:TMP = $env:MW_PACK_TEST_TMP
py -3.12 -I data-pack/builder/test_build.py
cargo test --offline --locked --manifest-path $crate --target-dir $target
```

The Python tests cover a wrong ZIP, a boundary tie and regeneration of every fixture byte. The Rust tests mutate every default member and the manifest, then verify rejection. They also cover nested reveal fields and later sources under recomputed manifests, unexpected entries, unapproved rights, invalid queue rows, wrong reveal scopes, failed activation, rollback and a corrupt previous pack. [Card receipt and recorded results](../docs/receipts/MW-G1.md).

The optional schema audit used jsonschema 4.26.0 (MIT) from the test environment. It is separate from the builder's dependencies.

```powershell
@'
import json, sys
from pathlib import Path
from jsonschema import Draft202012Validator, FormatChecker

schema = json.loads(Path("data-pack/schema-v1.json").read_bytes())
Draft202012Validator.check_schema(schema)
documents = {
    "manifest.json": "Manifest", "pack.json": "Metadata", "rights.json": "Rights",
    "identities.json": "Identities", "forecast-12.json": "Forecast",
    "forecast-24.json": "Forecast", "queue-12.json": "Queue", "queue-24.json": "Queue",
}

def verify(raw, definition):
    validator = Draft202012Validator(
        {**schema, "$ref": "#/$defs/" + definition}, format_checker=FormatChecker()
    )
    validator.validate(json.loads(raw))

for root in map(Path, sys.argv[1:]):
    for name, definition in documents.items():
        verify((root / name).read_bytes(), definition)
    rows = (root / "roster.jsonl").read_bytes().splitlines()
    for row in rows:
        verify(row, "RosterRow")
    print(f"PASS {root.name}: {len(documents)} JSON documents and {len(rows)} roster lines")
verify(Path("data-pack/fixtures/replay-v1/reveal.json").read_bytes(), "Reveal")
print("PASS separate fictional reveal")
'@ | py -3.12 -I - $pack "$fixture/default"
```
