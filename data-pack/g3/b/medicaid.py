"""Sum the national Medicaid use of each pack drug by quarter from the CMS State Drug Utilization Data.

A package code counts when every FDA application that labelers reported for it belongs to one pack drug. Applications
come from the pack and from Orange Book products with the same exact ingredient text, so generics count and fixed
combinations do not. Only the national rows (state XX) are read, and values that CMS withheld are never guessed.
"""
import argparse
from collections import defaultdict
import csv
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
import hashlib
import json
import os
from pathlib import Path
import sys
import zipfile

from us_products import matched

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "c"))
from acquire_fto import applications, table  # noqa: E402

DATASETS = {"2022": "200c2cba-e58d-4a95-aa60-14b99736808d", "2023": "d890d3a9-6b00-43fd-8b31-fcba4c8e2909",
            "2024": "61729e5a-7aa8-448c-8903-ba3e0cd0ea3c", "2025": "158a1baa-5506-400a-8ec3-97756f0b0536",
            "2026": "2957a7f9-9a15-453e-9afd-3bbdcbac8fd3"}
PRODUCTS = "0ad65fe5-3ad3-5d79-a3f9-7893ded7963a"
MEASURES = {"national-prescriptions": ("prescriptions", "Number of Prescriptions"),
            "national-reimbursement": ("USD", "Total Amount Reimbursed")}


def application(text):
    """Labelers write the same number with or without leading zeros. Anything that is not a number gives None."""
    number = text.strip().lstrip("0")
    return number.zfill(6) if number.isdecimal() and len(number) <= 6 else None


def drug_applications(products, owners):
    """Map a six-digit application number to its drug. A number that two drugs share stops the build."""
    drugs = {key[1:]: drug for key, drug in owners.items()}
    for _, drug, row in matched(products, owners):
        if drugs.setdefault(row["Appl_No"], drug) != drug:
            raise ValueError(f"Two drugs share the application {row['Appl_No']}")
    return drugs


def packages(rows, drugs):
    """Map an NDC to its drug, unless its reported applications disagree or one of them is not the drug's."""
    reported = defaultdict(set)
    for row in rows:
        reported[row["NDC"]].add(application(row["FDA Application Number"]))
    result = {}
    for ndc, numbers in reported.items():
        found = {drugs.get(number) for number in numbers}
        if len(found) == 1 and None not in found:
            result[ndc] = found.pop()
    return result


def series(rows, owners, last):
    """Sum each drug's national rows. A quarter is a number, `suppressed`, or None when CMS lists no row."""
    totals, seen, codes = defaultdict(Decimal), defaultdict(set), defaultdict(set)
    for row in rows:
        period = f"{row['Year']}-Q{row['Quarter']}"
        drug = owners.get(row["NDC"])
        if not drug or period > last:
            continue
        if row["State"] != "XX":
            raise ValueError("Only national rows are allowed")
        codes[drug].add(row["NDC"])
        withheld = row["Suppression Used"] == "true"
        seen[drug, period].add("suppressed" if withheld else "reported")
        if not withheld:
            for measure, (_, column) in MEASURES.items():
                totals[drug, period, measure] += Decimal(row[column])
    result = {}
    periods = sorted({period for _, period in seen})
    for drug in sorted(codes):
        first = min(period for name, period in seen if name == drug)
        item = {"packages": len(codes[drug]), "from": first}
        for measure in MEASURES:
            item[measure] = [
                int(totals[drug, period, measure].quantize(Decimal(1), ROUND_HALF_UP))
                if "reported" in seen[drug, period] else "suppressed" if seen[drug, period] else None
                for period in periods if period >= first]
        if any(isinstance(value, int) for value in item["national-prescriptions"]):
            result[drug] = item
    return periods, result


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folder", type=Path, help="Holds xx<year>.csv (state XX rows) and the rebate product list")
    parser.add_argument("orange_book", type=Path, help="ZIP of the FDA data files")
    parser.add_argument("pack", type=Path)
    parser.add_argument("--last", required=True, help="Last quarter to use, such as 2026-Q1")
    parser.add_argument("--edition", type=date.fromisoformat, required=True, help="Date CMS last modified the files")
    parser.add_argument("--products-edition", required=True, help="Quarter of the rebate product list")
    parser.add_argument("--captured", type=date.fromisoformat, required=True)
    parser.add_argument("--output", type=Path, default=HERE / "medicaid.json")
    args = parser.parse_args()

    def lines(path):
        with path.open(encoding="utf-8-sig", newline="") as stream:
            yield from csv.DictReader(stream)

    def source(path, dataset, edition, locator):
        return {"sourceId": "cms", "edition": edition, "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                "url": f"https://data.medicaid.gov/dataset/{dataset}",
                "issuer": "Centers for Medicare & Medicaid Services", "license": "US Government Public Domain 1.0",
                "termsUrl": "https://www.usa.gov/publicdomain/label/1.0/", "capturedAt": args.captured.isoformat(),
                "coverageState": "CAPTURED-SCOPED", "locator": locator}

    products = next(args.folder.glob("drugproducts-*.csv"))
    years = {year: args.folder / f"xx{year}.csv" for year in DATASETS}
    with zipfile.ZipFile(args.orange_book) as archive:
        drugs = drug_applications(table(archive, "products.txt"), applications(args.pack))
    owners = packages(lines(products), drugs)
    periods, result = series((row for path in years.values() for row in lines(path)), owners, args.last)
    sources = {year: source(path, DATASETS[year], f"{year} SDUD, {args.edition.isoformat()} update",
                            "Rows with state XX, summed over the drug's package codes") for year, path in years.items()}
    sources["packages"] = source(products, PRODUCTS, args.products_edition,
                                 "FDA Application Number of each package code")
    head = {"schema": "mw-g3b-medicaid/1", "availableOn": args.captured.isoformat(), "country": "US",
            "channel": "FFSU+MCOU", "units": {measure: unit for measure, (unit, _) in MEASURES.items()},
            "periods": periods, "sources": sources}
    body = ",\n".join(f"{json.dumps(drug)}:{json.dumps(item, separators=(',', ':'))}" for drug, item in result.items())
    temp = args.output.with_suffix(".json.tmp")
    temp.write_text(json.dumps(head, ensure_ascii=False)[:-1] + ',\n"drugs":{\n' + body + "\n}}\n",
                    encoding="utf-8", newline="\n")
    os.replace(temp, args.output)
    print({"packages": len(owners), "drugs": len(result), "periods": [periods[0], periods[-1]]})


if __name__ == "__main__":
    main()
