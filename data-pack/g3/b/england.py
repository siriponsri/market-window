"""Sum community dispensing in England by quarter from the monthly Prescription Cost Analysis of the NHSBSA.

`fetch` saves each month's totals by BNF chemical substance and checks them against the table's own total. `build` adds
the months of the pack's drugs. A substance counts by name only, with the same rule as the Thai lists in `thai.py`.
"""
import argparse
from collections import defaultdict
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
import hashlib
import json
import os
from pathlib import Path
import urllib.parse
import urllib.request

from thai import drug_names, thai_name

HERE = Path(__file__).resolve().parent
API = "https://opendata.nhsbsa.net/api/3/action/datastore_search_sql"
PAGE = "https://opendata.nhsbsa.net/dataset/prescription-cost-analysis-pca-monthly-data"
# In alphabetical order: the native reader sorts these names, and both readers must give the rows in one order.
MEASURES = {"england-cost": ("GBP", "nic"), "england-items": ("items", "items")}


def months(first, last):
    year, month = int(first[:4]), int(first[4:])
    while f"{year}{month:02}" <= last:
        yield f"{year}{month:02}"
        year, month = (year + 1, 1) if month == 12 else (year, month + 1)


def select(month, columns, tail=""):
    table = f"PCA_{month}"
    query = urllib.parse.urlencode({"resource_id": table, "sql": f"SELECT {columns} FROM `{table}`{tail}"})
    request = urllib.request.Request(f"{API}?{query}", headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(request, timeout=180) as response:
        return json.load(response, parse_float=Decimal)["result"]["result"]["records"]


def fetch(folder, first, last):
    """Save one file per month. A file that is already there is kept, so an interrupted run can go on."""
    folder.mkdir(parents=True, exist_ok=True)
    sums = "SUM(ITEMS) AS items, SUM(NIC) AS nic, COUNT(*) AS n"
    for month in months(first, last):
        path = folder / f"{month}.json"
        if path.exists():
            continue
        rows = select(month, f"BNF_CHEMICAL_SUBSTANCE_CODE AS code, BNF_CHEMICAL_SUBSTANCE AS name, {sums}", " GROUP BY 1, 2")
        total = select(month, sums)[0]
        found = {key: sum(Decimal(str(row[key])) for row in rows) for key in ("items", "nic", "n")}
        if any(abs(found[key] - Decimal(str(total[key]))) > Decimal("0.005") for key in found):
            raise ValueError(f"{month} adds up to {found}, but the table says {total}")
        rows = sorted(([row["code"], row["name"], str(row["items"]), str(row["nic"])] for row in rows))
        temp = path.with_suffix(".tmp")
        temp.write_text(json.dumps(rows, ensure_ascii=False, indent=0) + "\n", encoding="utf-8", newline="\n")
        os.replace(temp, path)
        print(month, len(rows), total, flush=True)


def substance(name, owners):
    """Return the drug of a BNF chemical substance, or None. A name that joins ingredients never counts."""
    return None if "/" in name else owners.get(thai_name(name))


def series(tables, owners):
    """Sum each drug's months into quarters. A quarter without any row is None, never zero."""
    totals, codes = defaultdict(Decimal), defaultdict(set)
    quarters = sorted({f"{month[:4]}-Q{(int(month[4:]) + 2) // 3}" for month in tables})
    for month, rows in tables.items():
        period = f"{month[:4]}-Q{(int(month[4:]) + 2) // 3}"
        for code, name, items, nic in rows:
            drug = substance(name, owners)
            if drug:
                codes[drug].add(code)
                totals[drug, period, "items"] += Decimal(items)
                totals[drug, period, "nic"] += Decimal(nic)
    result = {}
    for drug in sorted(codes):
        first = min(period for name, period, _ in totals if name == drug)
        result[drug] = {"substances": len(codes[drug]), "from": first} | {
            measure: [int(totals[drug, period, column].quantize(Decimal(1), ROUND_HALF_UP))
                      if (drug, period, column) in totals else None for period in quarters if period >= first]
            for measure, (_, column) in MEASURES.items()}
    return quarters, result


def build(folder, pack, first, last, captured, output):
    wanted = list(months(first, last))
    if len(wanted) % 3 or int(first[4:]) % 3 != 1:
        raise ValueError("Only complete quarters are used")
    tables = {month: json.loads((folder / f"{month}.json").read_text(encoding="utf-8")) for month in wanted}
    quarters, result = series(tables, drug_names(pack))
    sources = {}
    for year in sorted({month[:4] for month in wanted}):
        own = [month for month in wanted if month[:4] == year]
        digest = hashlib.sha256(b"".join((folder / f"{month}.json").read_bytes() for month in own)).hexdigest()
        sources[year] = {
            "sourceId": "nhsbsa-pca", "edition": f"PCA {own[0]} to {own[-1]}", "sha256": digest, "url": PAGE,
            "issuer": "NHS Business Services Authority", "license": "Open Government Licence 3.0",
            "termsUrl": "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/",
            "capturedAt": captured.isoformat(), "coverageState": "CAPTURED-SCOPED",
            "locator": f"Tables PCA_{own[0]} to PCA_{own[-1]}, ITEMS and NIC added up by BNF chemical substance"}
    head = {"schema": "mw-g3b-england/1", "availableOn": captured.isoformat(), "country": "GB",
            "channel": "NHS", "units": {measure: unit for measure, (unit, _) in MEASURES.items()},
            "periods": quarters, "sources": sources}
    body = ",\n".join(f"{json.dumps(drug)}:{json.dumps(item, separators=(',', ':'))}" for drug, item in result.items())
    temp = output.with_suffix(".json.tmp")
    temp.write_text(json.dumps(head, ensure_ascii=False)[:-1] + ',\n"drugs":{\n' + body + "\n}}\n",
                    encoding="utf-8", newline="\n")
    os.replace(temp, output)
    print({"months": len(wanted), "drugs": len(result), "periods": [quarters[0], quarters[-1]]})


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("action", choices=("fetch", "build"))
    parser.add_argument("folder", type=Path, help="Holds one JSON file per month, such as 202609.json")
    parser.add_argument("--pack", type=Path)
    parser.add_argument("--first", default="202101")
    parser.add_argument("--last", required=True, help="Last month to use, such as 202609")
    parser.add_argument("--captured", type=date.fromisoformat)
    parser.add_argument("--output", type=Path, default=HERE / "england.json")
    args = parser.parse_args()
    if args.action == "fetch":
        fetch(args.folder, args.first, args.last)
    elif args.pack and args.captured:
        build(args.folder, args.pack, args.first, args.last, args.captured, args.output)
    else:
        parser.error("build needs --pack and --captured")


if __name__ == "__main__":
    main()
