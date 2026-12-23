"""List the US products and applicants of the pack's drugs from the FDA Orange Book data files.

A drug is matched through its own application numbers, then through the exact ingredient text of those applications.
A product keeps its FDA application type, so an abbreviated application (a generic) stays visible as one.
"""
import argparse
from datetime import date, datetime
import hashlib
import json
import os
from pathlib import Path
import sys
import zipfile

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "c"))
from acquire_fto import applications, table  # noqa: E402

DATA_URL = "https://www.fda.gov/drugs/drug-approvals-and-databases/orange-book-data-files"
TERMS = "https://www.fda.gov/about-fda/about-website/website-policies"
STATUS = {"RX": "prescription", "OTC": "over-the-counter", "DISCN": "discontinued"}
APPLICATION = {"N": "NDA", "A": "ANDA"}
NOT_WITHDRAWN = ("**Federal Register determination that product was not discontinued or withdrawn "
                 "for safety or effectiveness reasons**")


def write_lines(path, values):
    """One entry per line keeps the file small and its changes readable."""
    temp = path.with_suffix(path.suffix + ".tmp")
    lines = ",\n".join(json.dumps(value, ensure_ascii=False, separators=(",", ":")) for value in values)
    temp.write_text('{"schema":"mw-g3b/1","entries":[\n' + lines + "\n]}\n", encoding="utf-8", newline="\n")
    os.replace(temp, path)


def approval(text):
    """FDA gives no day for the oldest approvals."""
    return None if text == "Approved Prior to Jan 1, 1982" else datetime.strptime(text, "%b %d, %Y").date().isoformat()


def matched(rows, owners):
    """Yield each product line with its drug. An ingredient text that two drugs share stops the build."""
    drugs = {}
    for row in rows:
        drug = owners.get(row["Appl_Type"] + row["Appl_No"])
        if drug and drugs.setdefault(row["Ingredient"], drug) != drug:
            raise ValueError(f"Two drugs share the ingredient {row['Ingredient']}")
    for line, row in enumerate(rows, start=2):
        if row["Ingredient"] in drugs:
            yield line, drugs[row["Ingredient"]], row


def entries(rows, owners, source):
    available = source["capturedAt"]
    applicants = {}
    for line, drug, row in matched(rows, owners):
        form, route = row["DF;Route"].split(";")
        strength = row["Strength"].replace(NOT_WITHDRAWN, "").strip()
        if "**" in strength:
            raise ValueError(f"Unknown note in products.txt line {line}")
        number = APPLICATION[row["Appl_Type"]] + row["Appl_No"]
        item = {"id": f"orange-book:{number}-{row['Product_No']}", "kind": "presentation", "country": "US",
                "authority": "FDA", "form": form, "route": route, "strength": strength,
                "originalName": row["Trade_Name"], "ingredient": row["Ingredient"], "application": number,
                "marketingStatus": STATUS[row["Type"]], "notWithdrawnForSafety": NOT_WITHDRAWN in row["Strength"],
                "registrationDate": approval(row["Approval_Date"]), "launchDate": None}
        ref = dict(source, locator=f"products.txt line {line}")
        yield {"module": "competitor", "drugId": drug, "availableOn": available, "row": item,
               "sources": [ref], "tasks": []}
        applicants.setdefault((drug, row["Applicant_Full_Name"]), []).append((item["id"], line))
    for (drug, name), products in applicants.items():
        first = products[0][0].removeprefix("orange-book:")
        yield {"module": "competitor", "drugId": drug, "availableOn": available,
               "row": {"id": f"orange-book:{first}:applicant", "kind": "company-role", "country": "US",
                       "role": "applicant", "originalName": name, "presentationIds": [item for item, _ in products]},
               "sources": [dict(source, locator="products.txt line " + ", ".join(str(line) for _, line in products))],
               "tasks": []}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("orange_book", type=Path, help="ZIP of the FDA data files")
    parser.add_argument("pack", type=Path)
    parser.add_argument("--edition", type=date.fromisoformat, required=True, help="Date FDA last modified the ZIP")
    parser.add_argument("--captured", type=date.fromisoformat, required=True)
    parser.add_argument("--output", type=Path, default=HERE / "us-products.json")
    args = parser.parse_args()
    source = {"sourceId": "fda-orange-book", "edition": args.edition.isoformat(),
              "sha256": hashlib.sha256(args.orange_book.read_bytes()).hexdigest(), "url": DATA_URL,
              "issuer": "US FDA", "license": "FDA structured facts", "termsUrl": TERMS,
              "capturedAt": args.captured.isoformat(), "coverageState": "CAPTURED-SCOPED"}
    with zipfile.ZipFile(args.orange_book) as archive:
        rows = table(archive, "products.txt")
    result = list(entries(rows, applications(args.pack), source))
    if len({(entry["drugId"], entry["row"]["id"]) for entry in result}) != len(result):
        raise ValueError("Duplicate row ID")
    write_lines(args.output, result)
    kinds = [entry["row"]["kind"] for entry in result]
    print({"drugs": len({entry["drugId"] for entry in result}), **{kind: kinds.count(kind) for kind in set(kinds)}})


if __name__ == "__main__":
    main()
