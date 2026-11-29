"""Build a prospective pack, historical replay or fictional fixture."""

import argparse
from csv import DictReader
from datetime import date
from hashlib import file_digest, sha256
from io import TextIOWrapper
from itertools import groupby
import json
import re
from math import isfinite
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile


DOI = "https://doi.org/10.5281/zenodo.24629100"
RELEASE = "track-a-20261127"
CUTOFF = "2026-11-27"
PUBLISHED = "2026-11-28"
ARCHIVE_SHA = "acb533afb45f34f40d2ece2b97bc72b2b08fc3f6919fd73e1eb7064bf6e8049a"
RELEASE_SHA = "879d27d9e60fb141d0e46ec2bc17aad3de61938460e678e7178841a8d2ca6d76"
FREEZE_SHA = "8a78b318a8791649edbee2daab12a4db2d8aa72e33758cd27ae2145a9114c38d"
HORIZONS = (12, 24)
ARMS = ("b1", "m1", "m3")
MEMBERS = {
    "roster": "roster.jsonl",
    "identity": "identity.json",
    **{arm: f"{arm.upper()}_predictions.jsonl" for arm in ARMS},
}
NOTICES = ("LICENSE", "NOTICE", "SOURCE-RECIPES.md")
UNII_EDITION = "2026-08-04"
UNII_MEMBER = "UNII_Names_4Aug2026.txt"
UNII_ZIP_SHA = "c63082f452eed6a172bc90a9a09ef54e298373edfca790c82237997b5edf874e"
UNII_MEMBER_SHA = "8269172c761da300aa26f3a0e4718d961771058dc9fe880ee0c92b317e62fb59"
UNII_URL = "https://precision.fda.gov/uniisearch/archive/latest/UNIIs.zip"
UNII_TERMS = "https://open.fda.gov/data/unii/"
APACHE = "https://www.apache.org/licenses/LICENSE-2.0"
REPLAY_RECIPE = Path(__file__).resolve().parents[1] / "replay-input-v1.json"


def require(ok, detail):
    if not ok:
        raise ValueError(detail)


def digest(raw):
    return sha256(raw).hexdigest()


def encode(value):
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"),
                       allow_nan=False) + "\n").encode("utf-8")


def release_inputs(archive):
    with archive.open("rb") as stream:
        require(file_digest(stream, "sha256").hexdigest() == ARCHIVE_SHA, "Zenodo ZIP SHA-256 mismatch")
        stream.seek(0)
        with ZipFile(stream) as bundle:
            require(len(bundle.namelist()) == len(set(bundle.namelist())), "Duplicate ZIP members")
            release_bytes = bundle.read("release.json")
            require(digest(release_bytes) == RELEASE_SHA, "release.json SHA-256 mismatch")
            release = json.loads(release_bytes)
            require(release["freeze"] == "frozen" and release["t0"] == CUTOFF, "Wrong release")
            raw = {name: bundle.read(name)
                   for name in (*MEMBERS.values(), *NOTICES, "freeze-manifest.json", "RIGHTS.csv")}
    for name, content in raw.items():
        require(digest(content) == release["files_sha256"][name], f"Release SHA-256 mismatch for {name}")
    rights_rows = {row["file"]: row for row in DictReader(raw["RIGHTS.csv"].decode("utf-8").splitlines())}
    for name in (*MEMBERS.values(), *NOTICES):
        require(rights_rows[name]["shareable"] == "yes" and "Apache-2.0" in rights_rows[name]["license"],
                f"Redistribution is not cleared in the release rights table: {name}")
    require(rights_rows["NBER-derived or raw archive bytes"]["shareable"] == "no",
            "NBER exclusion differs from the pinned release rights table")
    freeze_bytes = raw["freeze-manifest.json"]
    require(digest(freeze_bytes) == release["osf_manifest_sha256"] == FREEZE_SHA, "Freeze SHA-256 mismatch")
    freeze = json.loads(freeze_bytes)
    require(freeze["git_tag"] == release["freeze_tag"] and freeze["t0"] == CUTOFF, "Wrong freeze")
    assert_frozen = {"roster.jsonl": freeze["roster"]["sha256"]}
    for arm in ARMS:
        prediction = freeze["predictions"][arm.upper()]
        require(prediction["status"] == "ADMITTED" and prediction["file"] == MEMBERS[arm], f"Unpinned {arm}")
        assert_frozen[prediction["file"]] = prediction["sha256"]
    for name, pin in assert_frozen.items():
        require(release["frozen_files"][name] == name and digest(raw[name]) == pin, f"Freeze mismatch for {name}")
    return raw, {
        "archive_sha256": ARCHIVE_SHA, "release_sha256": RELEASE_SHA,
        "freeze_sha256": FREEZE_SHA, "tag": release["freeze_tag"],
    }


def lines(raw):
    return [json.loads(line) for line in raw.splitlines()]


def ranked(rows, capacity):
    """Use the frozen equal-capacity rule, including uniform shares at a boundary tie."""
    ordered = sorted(rows, key=lambda row: (-row["native"], row["key"]))
    above = 0
    selected = []
    for _, group in groupby(ordered, key=lambda row: row["native"]):
        tied = list(group)
        weight = max(0, min(capacity - above, len(tied))) / len(tied)
        for row in tied:
            require(row["queue_inclusion_probability"] == weight, f"Frozen queue weight mismatch: {row['key']}")
            if weight:
                selected.append({"drug_id": row["key"], "rank": above + 1, "inclusion_probability": weight})
        above += len(tied)
    return selected


def evidence(source, drug, locator, synthetic, horizon=None):
    return {
        "claim_id": f"{source}/{drug}" + (f"/{horizon}" if horizon else ""),
        "source_id": source,
        "locator": locator,
        "role": "model_output" if source in ARMS else "observed",
        "verification": "synthetic" if synthetic else "hash_matched",
    }


def source(source_id, member, raw, edition, cutoff, published, retrieved, url):
    return {
        "source_id": source_id, "member": member, "edition": edition, "sha256": digest(raw),
        "evidence_through": cutoff, "published_on": published, "retrieved_on": retrieved,
        "canonical_url": url,
        "issuer": "Market Window fictional fixture" if url is None else "Patent-to-Pilot / LOE-Bench",
    }


def rights(synthetic):
    def entry(name, fields, license_id, url, attribution, redistributable=True):
        return {
            "id": name, "fields": fields.split(), "license": license_id, "terms_url": url,
            "attribution": attribution, "redistribution": redistributable, "commercial_use": redistributable,
        }

    apache = "https://www.apache.org/licenses/LICENSE-2.0"
    credit = ("Market Window fictional fixture" if synthetic else
              "Siripon Srihangpiboon and Tuchsanai Ploysuwan, LOE-Bench Track A, 10.5281/zenodo.24629100. "
              "Market Window projected the public release and derived the M3 queue.")
    return {"fields": [
        entry("project", "pack.json#metadata roster.jsonl#* identities.json#drug_id "
              "identities.json#evidence forecast-*.json#* queue-*.json#*",
              "Apache-2.0", apache, credit),
        entry("identity", "identities.json#active_moiety_unii identities.json#normalized_names "
              "identities.json#nda_ids",
              "Apache-2.0" if synthetic else "CC0-1.0 AND Apache-2.0",
              apache if synthetic else DOI, credit if synthetic else
              "FDA/openFDA and NCATS GSRS (CC0 fields); LOE-Bench FIX2c and release adapter (Apache-2.0). "
              "See the pinned release RIGHTS.csv, identity.json row."),
        entry("unknown", "identities.json#salt identities.json#route identities.json#form identities.json#strength",
              "Apache-2.0", apache, "Market Window. These fields contain null placeholders."),
        entry("documentation", "pack.json#sources rights.json#* manifest.json#* "
              "LICENSE#* NOTICE#* SOURCE-RECIPES.md#*",
              "Apache-2.0", apache, credit),
    ], "exclusions": [
        entry("nber", "raw_archive derived_fields", "NBER site terms",
              "https://www.nber.org/terms-and-conditions", "NBER Orange Book archive. See SOURCE-RECIPES.md.", False),
    ]}


def render(raw, freeze, *, cutoff, published, retrieved, release_id, version, size):
    synthetic = freeze is None
    roster = lines(raw["roster.jsonl"])
    keys = [row["key"] for row in roster[:size]]
    expected = [{"key": key, "t0": cutoff, "horizon_months": h} for h in HORIZONS for key in keys]
    require(len(keys) == size and keys == sorted(set(keys)) and roster == expected, "Wrong ordered roster")
    applications = json.loads(raw["identity.json"])["roster_nda_ids"]
    require(set(applications) == set(keys), "Identity and roster keys differ")
    identities = []
    for line, key in enumerate(keys, start=1):
        parts = key.split("|")
        identities.append({
            "drug_id": key, "active_moiety_unii": [part[2:] for part in parts if part.startswith("U:")],
            "normalized_names": [part.removeprefix("E:") for part in parts if not part.startswith("U:")],
            "nda_ids": sorted(set(applications[key])),
            "salt": None, "route": None, "form": None, "strength": None,
            "evidence": {
                "roster": evidence("roster", key, f"line:{line}", synthetic),
                "applications": evidence("identity", key, "/roster_nda_ids/" + key, synthetic),
            },
        })
    forecasts = {arm: lines(raw[MEMBERS[arm]]) for arm in ARMS}
    for arm, rows in forecasts.items():
        identities_in_order = [{field: row[field] for field in ("key", "t0", "horizon_months")} for row in rows]
        require(identities_in_order == expected, f"Forecast and roster order differ for {arm}")
        for row in rows:
            for field in ("native", "calibrated", "queue_inclusion_probability"):
                value = row[field]
                require(type(value) in (int, float) and isfinite(value) and 0 <= value <= 1,
                        f"Invalid {field} for {arm}/{row['key']}")

    output = {name: raw[name] for name in ("roster.jsonl", *NOTICES)}
    output["identities.json"] = encode(identities)
    windows = []
    for index, horizon in enumerate(HORIZONS):
        start = index * size
        end = start + size
        year, month, day = map(int, cutoff.split("-"))
        windows.append({"months": horizon, "ends_on": date(year + horizon // 12, month, day).isoformat()})
        queue = {arm: ranked(rows[start:end], size // 5) for arm, rows in forecasts.items()}
        output[f"queue-{horizon}.json"] = encode({
            "arm": "m3", "horizon_months": horizon, "capacity": size // 5, "slots": queue["m3"],
        })
        output[f"forecast-{horizon}.json"] = encode({
            "horizon_months": horizon,
            "rows": [{
                "drug_id": keys[line - start],
                "claims": {arm: {
                    "native": rows[line]["native"], "calibrated": rows[line]["calibrated"],
                    "inclusion_probability": rows[line]["queue_inclusion_probability"],
                    "evidence": evidence(arm, rows[line]["key"], f"line:{line + 1}", synthetic, horizon),
                } for arm, rows in forecasts.items()},
            } for line in range(start, end)],
        })
    output["rights.json"] = encode(rights(synthetic))
    output["pack.json"] = encode({
        "schema_version": 1, "kind": "historical_fixture" if synthetic else "track_a",
        "release_id": release_id, "release_version": version, "cutoff": cutoff,
        "jurisdiction": "US", "endpoint": "first_final_us_generic_approval",
        "outcome_status": "historical_replay" if synthetic else "pending",
        "horizons": windows, "freeze": freeze,
        "sources": [source(sid, member, raw[member], version, cutoff, published, retrieved, None if synthetic else DOI)
                    for sid, member in MEMBERS.items()],
    })
    return seal(output)


def seal(output):
    output["manifest.json"] = encode({
        "schema_version": 1,
        "files": {name: {"sha256": digest(content), "size_bytes": len(content)}
                  for name, content in output.items() if name != "manifest.json"},
    })
    return output


def unii_names(archive, uniis, retrieved):
    """Project official, common and trade names for exact roster UNII components."""
    require(retrieved >= UNII_EDITION, "UNII retrieval predates names edition")
    names = {}
    with archive.open("rb") as stream:
        require(file_digest(stream, "sha256").hexdigest() == UNII_ZIP_SHA, "UNII ZIP SHA-256 mismatch")
        stream.seek(0)
        with ZipFile(stream) as bundle:
            require(bundle.namelist().count(UNII_MEMBER) == 1, "Expected one UNII names member")
            with bundle.open(UNII_MEMBER) as member:
                require(file_digest(member, "sha256").hexdigest() == UNII_MEMBER_SHA,
                        "UNII names member SHA-256 mismatch")
            with bundle.open(UNII_MEMBER) as member, TextIOWrapper(member, encoding="utf-8") as rows:
                require(next(rows).rstrip("\n") == "NAME\tTYPE\tUNII\tDISPLAY_NAME",
                        "Unexpected UNII names header")
                for line, raw in enumerate(rows, 2):
                    fields = raw.rstrip("\n").split("\t")
                    require(len(fields) == 4, f"Malformed UNII names row {line}")
                    name, term_type, unii, preferred = fields
                    if unii not in uniis:
                        continue
                    row = names.setdefault(unii, {
                        "unii": unii, "preferred_name": preferred, "preferred_line": line, "synonyms": {},
                    })
                    require(row["preferred_name"] == preferred, f"Disagreeing preferred name for {unii}")
                    if term_type in {"of", "cn", "bn"} and name.casefold() != preferred.casefold():
                        row["synonyms"].setdefault(name, line)

    require(names.keys() == uniis, f"UNII coverage gap: {sorted(uniis - names.keys())}")
    for row in names.values():
        row["synonyms"] = [{"name": name, "line": line} for name, line in sorted(row["synonyms"].items())]
    return {
        "source": {
            "source_id": "fda-unii-names", "member": UNII_MEMBER, "edition": UNII_EDITION,
            "issuer": "US FDA / GSRS", "canonical_url": UNII_URL, "published_on": UNII_EDITION,
            "retrieved_on": retrieved, "evidence_through": UNII_EDITION, "sha256": UNII_MEMBER_SHA,
        },
        "archive_sha256": UNII_ZIP_SHA,
        "rows": [names[unii] for unii in sorted(names)],
    }


def add_names(output, archive, retrieved):
    identities = json.loads(output["identities.json"])
    uniis = {unii for row in identities for unii in row["active_moiety_unii"]}
    catalog = unii_names(archive, uniis, retrieved)
    output["names.json"] = encode(catalog)
    meta = json.loads(output["pack.json"])
    meta["release_version"] = "1.1.0"
    output["pack.json"] = encode(meta)
    grants = json.loads(output["rights.json"])
    grants["fields"].append({
        "id": "fda-unii-names", "fields": ["names.json#*"], "license": "Public Domain and CC0-1.0",
        "terms_url": UNII_TERMS, "attribution": "US FDA Global Substance Registration System.",
        "redistribution": True, "commercial_use": True,
    })
    output["rights.json"] = encode(grants)
    seal(output)
    print(f"name_identities={len(identities)} uniis={len(uniis)} "
          f"unii_synonyms={sum(len(row['synonyms']) for row in catalog['rows'])} "
          f"names_sha256={digest(output['names.json'])}")


def verify_orange_book(archive, source_record, cases):
    """Check each admitted product and patent locator against the archived FDA rows."""
    with archive.open("rb") as stream:
        require(file_digest(stream, "sha256").hexdigest() == source_record["sha256"],
                "Orange Book ZIP SHA-256 mismatch")
        stream.seek(0)
        with ZipFile(stream) as bundle:
            tables = {}
            for table in ("products", "patent"):
                member = f"{table.title()}.txt"
                require(bundle.namelist().count(member) == 1, f"Expected one Orange Book {member}")
                tables[table] = bundle.read(member).decode("cp1252").splitlines()
    observed = 0
    for case in cases:
        def rows(table, claim):
            locators = claim["locator"].split(", ")
            indices = [int(re.fullmatch(fr"{table}\.txt data row ([1-9][0-9]*)", loc)[1])
                       for loc in locators]
            return [tables[table][row].split("~") for row in indices]

        products = rows("products", case["products_evidence"])
        patents = rows("patent", case["patent_evidence"])
        require({f"{row[2]} ({row[0]})" for row in products} == set(case["listed_products"]),
                f"Orange Book products differ for {case['drug_id']}")
        require(all(row[3].removesuffix("*PED") == case["listed_us_patent"] for row in patents),
                f"Orange Book patent number differs for {case['drug_id']}")
        observed += len(products) + len(patents)
    print(f"orange_book_sha256={source_record['sha256']} verified_locators={observed}")


def build_replay(out, orange_book=None):
    """Assemble historical observations and independently scoped reveal files."""
    recipe = json.loads(REPLAY_RECIPE.read_bytes())
    meta = recipe["metadata"]
    cases = recipe["cases"]
    reveals = recipe["reveals"]
    case_ids = [case["drug_id"] for case in cases]
    require(case_ids == sorted(set(case_ids)) and set(case_ids) == reveals.keys(),
            "Replay case and reveal keys differ")
    require(all(date.fromisoformat(src["published_on"]) <= date.fromisoformat(meta["cutoff"])
                for src in meta["sources"]), "Later source in the default replay")
    if orange_book is not None:
        verify_orange_book(orange_book, meta["sources"][0], cases)
    output = seal({
        "pack.json": encode(meta), "rights.json": encode(recipe["rights"]),
        "replay.json": encode(cases),
        "LICENSE": (Path(__file__).resolve().parents[2] / "LICENSE").read_text(encoding="utf-8").encode("utf-8"),
    })
    pin = digest(output["manifest.json"])
    files = {f"default/{name}": data for name, data in output.items()}
    for drug in case_ids:
        raw = encode({
            **reveals[drug], "schema_version": 1, "default_manifest_sha256": pin,
            "release_id": meta["release_id"], "drug_id": drug, "horizon_months": 24,
        })
        files[f"reveals/{drug.removeprefix('U:')}.json"] = raw
        print(f"reveal drug_id={drug} sha256={digest(raw)}")
    publish(out, files)
    print(f"manifest_sha256={pin} cases={len(cases)} bytes={sum(map(len, files.values()))}")


def publish(out, files):
    if out.exists():
        raise FileExistsError(f"Choose a new destination: {out}")
    out.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix=".mw-build-", dir=out.parent) as temporary:
        stage = Path(temporary) / "pack"
        stage.mkdir()
        for name, data in files.items():
            path = stage / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        stage.rename(out)


def report(output):
    print(f"manifest_sha256={digest(output['manifest.json'])} bytes={sum(map(len, output.values()))}")
    rows = output["roster.jsonl"].splitlines(keepends=True)
    sizes = len(rows) // 2
    print(f"roster_sha256={digest(output['roster.jsonl'])}")
    for index, h in enumerate(HORIZONS):
        queue = json.loads(output[f"queue-{h}.json"])
        print(f"{h}m drugs={sizes} slots={queue['capacity']} positive_weight_rows={len(queue['slots'])} "
              f"roster_slice_sha256={digest(b''.join(rows[index * sizes:(index + 1) * sizes]))} "
              f"forecast_sha256={digest(output[f'forecast-{h}.json'])} "
              f"queue_sha256={digest(output[f'queue-{h}.json'])}")


def build_fixture(out, version):
    parts = version.split(".")
    require(len(parts) == 3 and all(part.isascii() and part.isdecimal()
            and int(part) <= 2**32 - 1 and str(int(part)) == part for part in parts), "Invalid fixture version")
    cutoff = "2014-01-01"
    keys = [f"FICTIONAL SAMPLE {i}" for i in range(1, 6)]
    roster = [{"key": key, "t0": cutoff, "horizon_months": h} for h in HORIZONS for key in keys]
    raw = {
        "roster.jsonl": b"".join(map(encode, roster)),
        "identity.json": encode({"roster_nda_ids": {key: [] for key in keys}}),
        "LICENSE": (Path(__file__).resolve().parents[2] / "LICENSE").read_text(encoding="utf-8").encode("utf-8"),
        "NOTICE": b"Market Window fictional fixture. All drugs, forecast values and outcomes are invented.\n",
        "SOURCE-RECIPES.md": b"# Source recipes\n\nThe fixture uses generated values. No third-party source is required.\n",
    }
    for arm in ARMS:
        raw[MEMBERS[arm]] = b"".join(encode({
            **row, "native": ((4 - (i % 5)) // 2) / 5, "calibrated": 0.2,
            "queue_inclusion_probability": 1.0 if i % 5 == 0 else 0.0,
        }) for i, row in enumerate(roster))
    output = render(raw, None, cutoff=cutoff, published=cutoff, retrieved=cutoff,
                    release_id="fictional-replay", version=version, size=5)
    outcome_date = "2014-02-19"
    event_record = encode({"drug_id": keys[0], "first_final_anda_date": outcome_date})
    reveal = encode({
        "schema_version": 1, "default_manifest_sha256": digest(output["manifest.json"]),
        "release_id": "fictional-replay", "drug_id": keys[0], "horizon_months": 12,
        "first_final_anda_date": outcome_date,
        "source": source("outcome", "fictional-event.json", event_record, version,
                         outcome_date, outcome_date, outcome_date, None),
        "evidence": evidence("outcome", keys[0], "/first_final_anda_date", True, 12),
    })
    publish(out, {"reveal.json": reveal, **{f"default/{name}": data for name, data in output.items()}})
    report(output)
    print(f"reveal_sha256={digest(reveal)}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    command = parser.add_subparsers(dest="command", required=True)
    track = command.add_parser("track-a")
    track.add_argument("archive", type=Path)
    track.add_argument("out", type=Path)
    track.add_argument("--retrieved-on", type=date.fromisoformat, required=True)
    track.add_argument("--unii-names", type=Path)
    track.add_argument("--unii-retrieved-on", type=date.fromisoformat)
    replay = command.add_parser("replay")
    replay.add_argument("out", type=Path)
    replay.add_argument("--orange-book", type=Path)
    fixture = command.add_parser("fixture")
    fixture.add_argument("out", type=Path)
    fixture.add_argument("--version", default="1.0.0")
    args = parser.parse_args()
    if args.command == "fixture":
        build_fixture(args.out, args.version)
        return
    if args.command == "replay":
        build_replay(args.out, args.orange_book)
        return
    require(bool(args.unii_names) == bool(args.unii_retrieved_on),
            "Provide both --unii-names and --unii-retrieved-on")
    require(args.retrieved_on.isoformat() >= PUBLISHED, "Retrieval date predates release publication")
    raw, freeze = release_inputs(args.archive)
    output = render(raw, freeze, cutoff=CUTOFF, published=PUBLISHED, retrieved=args.retrieved_on.isoformat(),
                    release_id=RELEASE, version="1.0.0", size=651)
    if args.unii_names:
        add_names(output, args.unii_names, args.unii_retrieved_on.isoformat())
    publish(args.out, output)
    report(output)


if __name__ == "__main__":
    main()
