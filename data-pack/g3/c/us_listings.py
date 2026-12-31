"""List the US patents and exclusivities that the FDA Orange Book records for the pack's drugs.

A listing belongs to a drug through the drug's own application number. Products of one application share a row only
when FDA gives them the same date, flags and use codes. Every row keeps the file and lines that it was read from.
"""
import argparse
from datetime import date, datetime
import hashlib
import json
from pathlib import Path
import zipfile

from acquire_fto import applications, base_number, expiry, table
from build_replay import HERE

DATA_URL = "https://www.fda.gov/drugs/drug-approvals-and-databases/orange-book-data-files"
TERMS = "https://www.fda.gov/about-fda/about-website/website-policies"
PAEDIATRIC = "*PED"


def patent_rows(table_rows, owners):
    """Yield one row for each patent and each set of products that FDA lists in the same way."""
    products = {}
    for line, row in enumerate(table_rows, start=2):
        application = row["Appl_Type"] + row["Appl_No"]
        if application not in owners:
            continue
        listed = row["Patent_No"]
        if listed != base_number(listed) and not listed.endswith(PAEDIATRIC):
            raise ValueError(f"Unknown patent number in patent.txt line {line}")
        key = application, listed, expiry(row).isoformat(), row["Product_No"]
        item = products.setdefault(key, {"flags": set(), "codes": set(), "lines": []})
        item["flags"] |= {name for name in ("Drug_Substance_Flag", "Drug_Product_Flag", "Delist_Flag") if row[name] == "Y"}
        item["codes"] |= {row["Patent_Use_Code"]} - {""}
        item["lines"].append(line)
    groups = {}
    for (application, listed, day, product), item in products.items():
        key = application, listed, day, frozenset(item["flags"]), frozenset(item["codes"])
        group = groups.setdefault(key, {"products": [], "lines": []})
        group["products"].append(product)
        group["lines"] += item["lines"]
    for (application, listed, day, flags, codes), group in groups.items():
        yield application, "patent.txt", group, {
            "kind": "orangeBookPatentListing", "listedPatentNumber": base_number(listed),
            "paediatricExtension": listed.endswith(PAEDIATRIC), "listedDate": day,
            "useCodes": sorted(codes, key=lambda code: int(code.split("-")[1])),
            "drugSubstance": "Drug_Substance_Flag" in flags, "drugProduct": "Drug_Product_Flag" in flags,
            "delistRequested": "Delist_Flag" in flags,
        }


def exclusivity_rows(table_rows, owners):
    groups = {}
    for line, row in enumerate(table_rows, start=2):
        application = row["Appl_Type"] + row["Appl_No"]
        if application not in owners:
            continue
        day = datetime.strptime(row["Exclusivity_Date"], "%b %d, %Y").date().isoformat()
        group = groups.setdefault((application, row["Exclusivity_Code"], day), {"products": [], "lines": []})
        if row["Product_No"] not in group["products"]:
            group["products"].append(row["Product_No"])
        group["lines"].append(line)
    for (application, code, day), group in groups.items():
        yield application, "exclusivity.txt", group, {
            "kind": "orangeBookExclusivity", "exclusivityCode": code, "listedDate": day}


def project(archive, owners, source, available):
    names = {(row["Appl_Type"] + row["Appl_No"], row["Product_No"]): row["Trade_Name"]
             for row in table(archive, "products.txt")}
    rows, sources = [], []
    listings = [*patent_rows(table(archive, "patent.txt"), owners),
                *exclusivity_rows(table(archive, "exclusivity.txt"), owners)]
    for application, file, group, fields in listings:
        lines = sorted(group["lines"])
        ref = f"fda-orange-book/{file.removesuffix('.txt')}/{lines[0]}"
        rows.append({
            "id": f"us-listing/{file.removesuffix('.txt')}/{lines[0]}", "drugId": owners[application],
            "territory": "US", "availableFrom": available,
            "application": {"N": "NDA", "A": "ANDA"}[application[0]] + application[1:],
            "productNumbers": sorted(group["products"]),
            "tradeName": ", ".join(sorted({names[application, product] for product in group["products"]})),
            **fields, "sourceIds": [ref],
        })
        sources.append({"sourceId": ref, **source, "locator": f"{file} line {', '.join(map(str, lines))}"})
    rows.sort(key=lambda row: (row["drugId"], row["kind"], row["listedDate"], row["id"]))
    for values, key in (rows, "id"), (sources, "sourceId"):
        if len({value[key] for value in values}) != len(values):
            raise ValueError(f"Repeated {key}")
    return rows, sources


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("orange_book", type=Path, help="ZIP of the FDA data files")
    parser.add_argument("pack", type=Path)
    parser.add_argument("--edition", type=date.fromisoformat, required=True, help="Date FDA last modified the ZIP")
    parser.add_argument("--captured", type=date.fromisoformat, required=True)
    parser.add_argument("--output", type=Path, default=HERE / "us-listings.json")
    args = parser.parse_args()
    edition, captured = args.edition.isoformat(), args.captured.isoformat()
    source = {"edition": edition, "issuer": "US FDA", "url": DATA_URL, "retrievedAt": captured,
              "sha256": hashlib.sha256(args.orange_book.read_bytes()).hexdigest(), "digestScope": "FDA Orange Book ZIP",
              "license": "FDA structured facts", "termsUrl": TERMS, "coverageState": "CAPTURED-SCOPED"}
    with zipfile.ZipFile(args.orange_book) as archive:
        rows, sources = project(archive, applications(args.pack), source, captured)

    def lines(values):
        return ",\n".join(json.dumps(value, ensure_ascii=False, separators=(",", ":")) for value in values)
    head = json.dumps({"edition": edition, "availableFrom": captured,
                       "coverage": "Listings of the drugs' own US applications"})[:-1]
    args.output.write_text(f'{head}, "rows": [\n{lines(rows)}\n], "sources": [\n{lines(sources)}\n]}}\n',
                           encoding="utf-8", newline="\n")
    kinds = [row["kind"] for row in rows]
    print({"drugs": len({row["drugId"] for row in rows}), **{kind: kinds.count(kind) for kind in sorted(set(kinds))}})


if __name__ == "__main__":
    main()
