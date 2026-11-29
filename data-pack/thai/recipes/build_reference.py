"""Verify local acquisitions and build Market Window reference tables."""
import argparse
from collections import Counter, defaultdict
import csv
import hashlib
import json
from pathlib import Path
import runpy
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[3]
RECIPE = Path(__file__).resolve().parent
CODES = {"3003", "3004"}


def json_read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def json_write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2) + "\n",
                    encoding="utf-8", newline="\n")


def seal(path):
    with path.open("rb") as stream:
        return {"size_bytes": path.stat().st_size,
                "sha256": hashlib.file_digest(stream, "sha256").hexdigest()}


def check_local(path):
    path = path.resolve()
    if not path.is_relative_to((ROOT / "local-data").resolve()):
        raise ValueError("Reference inputs and outputs must stay in local-data")
    return path


def verify(manifest):
    manifest = check_local(manifest)
    doc = json_read(manifest)
    if doc["schema_version"] != 1:
        raise ValueError("Unsupported manifest version")
    for entry in doc["entries"]:
        if entry["status"] != "acquired":
            continue
        artifact = (manifest.parent / entry["path"]).resolve()
        if not artifact.is_relative_to(manifest.parent):
            raise ValueError("Manifest artifact escapes its acquisition directory")
        if any(entry[key] != value for key, value in seal(artifact).items()):
            raise ValueError(f"Size or SHA-256 mismatch: {entry['id']}")
        yield entry, artifact


def refs(entry, locator):
    return {"source_id": entry["id"], "publisher": entry["publisher"],
            "edition": entry["period"], "url": entry["url"], "locator": locator,
            "source_sha256": entry.get("source_sha256", entry["sha256"]),
            "artifact_sha256": entry["sha256"]}


def lines(entry, path):
    for text in path.read_text(encoding="utf-8-sig").splitlines():
        row = json.loads(text)
        row["source"] = refs(entry, row.pop("locator"))
        yield row


def prices(entry, path, matcher):
    for row in lines(entry, path):
        matches = [hit for hit in matcher.find(row["ingredient"])
                   if hit["matched_text"] == row["ingredient"]]
        row["match"] = matches[0] if len(matches) == 1 else None
        row["match_state"] = "mapped_moiety" if len(matches) == 1 else "unknown"
        yield row


def trade(entry, path):
    direction = entry["id"].split("-")[1]
    value_field = {"import": "มูลค่านำเข้าเงินบาท", "export": "มูลค่าส่งออกเงินบาท"}[direction]
    totals = defaultdict(int)
    locators = defaultdict(list)
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        for row in reader:
            code = row["พิกัดศุลกากร 4 หลัก"]
            if code not in CODES:
                continue
            year = int(row["ปีแม่แบบ"])
            month = int(row["เดือนแม่แบบ"])
            if str(year) != entry["period"] or month in locators[code]:
                raise ValueError("Trade file does not have one row per claimed month and code")
            totals[code] += int(row[value_field])
            locators[code].append(month)
    for code in sorted(CODES):
        months = sorted(locators[code])
        complete = months == list(range(1, 13))
        yield {"territory": "TH", "year": int(entry["period"]) - 543, "hs_code": code,
               "direction": direction, "currency": "THB", "months": months,
               "annual_value_thb": totals[code] if complete else None,
               "observed_value_thb": totals[code] if months else None,
               "match_state": "unknown", "match_method": "aggregate_hs_heading",
               "drug_id": None, "source": refs(entry, f"HS={code}; months={months}")}


def diabetes(entry, path):
    _, rows = json_read(path)
    for item in sorted(rows, key=lambda row: row["date"]):
        if item["value"] is not None:
            year = item["date"]
            yield {"territory": "TH", "year": int(year), "value": item["value"],
                   "unit": "percent of population aged 20 to 79",
                   "measure": "diabetes prevalence",
                   "source": refs(entry, f"THA/SH.STA.DIAB.ZS/{year}")}


def unique_awards(rows):
    projects = defaultdict(list)
    for row in rows:
        projects[(row["fiscal_year_be"], row["project_id"])].append(row)
    for key in sorted(projects):
        copies = projects[key]
        if all({k: v for k, v in row.items() if k != "source"} ==
               {k: v for k, v in copies[0].items() if k != "source"} for row in copies):
            yield dict(copies[0], occurrences=len(copies))
        else:
            yield dict(copies[0], agreed_project_thb=None, matches=[], match_state="conflict",
                       occurrences=len(copies), conflicting_sources=[row["source"] for row in copies])


def build(manifests, roster):
    project = runpy.run_path(str(RECIPE / "project.py"))
    identities, names = project["pack_identity"](check_local(roster))
    matcher = project["Matcher"](identities, names)
    tables = {"licensees": [], "awards": [], "prices": [], "trade": [], "diabetes": []}
    seen = set()
    for entry, path in (record for manifest in manifests for record in verify(manifest)):
        source_id = entry["id"]
        if source_id in seen:
            raise ValueError(f"Choose one acquisition per source ID: {source_id}")
        seen.add(source_id)
        projection = entry.get("projection")
        if projection in ("licensees", "awards"):
            tables[projection].extend(lines(entry, path))
        elif projection == "manual-price":
            tables["prices"].extend(prices(entry, path, matcher))
        elif source_id.startswith("hs-"):
            tables["trade"].extend(trade(entry, path))
        elif source_id == "wdi-th-diabetes":
            tables["diabetes"].extend(diabetes(entry, path))
    tables["awards"] = list(unique_awards(tables["awards"]))
    for rows in tables.values():
        rows.sort(key=lambda row: json.dumps(row, sort_keys=True, ensure_ascii=False))
    counts = {"roster": len(identities), **{table: len(rows) for table, rows in tables.items()}}
    counts["awards_by_state"] = dict(Counter(row["match_state"] for row in tables["awards"]))
    counts["prices_by_state"] = dict(Counter(row["match_state"] for row in tables["prices"]))
    counts["licensees_by_role"] = dict(Counter(row["role"] for row in tables["licensees"]))
    counts["trade_complete_years"] = sum(row["annual_value_thb"] is not None for row in tables["trade"])
    return tables, counts


def publish(tables, counts):
    run = ROOT / "local-data" / ("thai-reference-" + uuid4().hex[:12])
    run.mkdir(parents=True)
    records = []
    for name, rows in tables.items():
        artifact = run / f"{name}.jsonl"
        with artifact.open("x", newline="\n", encoding="utf-8") as output:
            for row in rows:
                output.write(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n")
        records.append(dict(id=name, path=artifact.name, status="acquired", **seal(artifact)))
    json_write(run / "manifest.json", {"schema_version": 1, "entries": records, "counts": counts})
    print(run.relative_to(ROOT).as_posix())
    print(json.dumps(counts, sort_keys=True))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", nargs="+", type=Path, required=True)
    parser.add_argument("--roster", type=Path, default=ROOT / "local-data" / "track-a-v1-names")
    parser.add_argument("--verify-only", action="store_true")
    args = parser.parse_args()
    if args.verify_only:
        print("Verified artifacts:", sum(1 for manifest in args.manifest for _ in verify(manifest)))
    else:
        publish(*build(args.manifest, args.roster))


if __name__ == "__main__":
    main()

