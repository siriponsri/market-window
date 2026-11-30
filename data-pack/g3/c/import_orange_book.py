"""Project the reviewed B-BE keyed Orange Book slice into lane C."""
import argparse
from datetime import datetime
import json
from pathlib import Path
import re

from build_replay import HERE, PINS, digest, write_json

SCIENTIFIC_REFERENCES = {"N:021085:001": "oral", "N:021598:001": "ophthalmic"}


def fda_date(value):
    return datetime.strptime(value, "%b %d, %Y").date().isoformat() if value else None


def project(body, expected):
    if digest(body) != expected:
        raise ValueError("B-BE slice digest mismatch")
    raw = json.loads(body)
    if raw["schema"] != "mw-orange-book-slice/1" or raw["territory"] != "US":
        raise ValueError("Unsupported Orange Book slice")
    meta = raw["source"]
    if not re.fullmatch(r"[0-9a-f]{64}", meta["sha256"]):
        raise ValueError("Missing FDA source digest")
    rows, sources = [], {}
    selected_drugs = {f"U:{key}" for key in PINS}
    mappings = {"patents": "orangeBookPatentListing", "exclusivities": "orangeBookExclusivity"}

    def source_for(locator):
        ref = f"fda-orange-book/{locator.replace('.txt line ', '/')}"
        sources[ref] = {
            "sourceId": ref, "edition": meta["edition"], "issuer": meta["issuer"],
            "sha256": meta["sha256"], "locator": locator, "url": meta["url"],
            "retrievedAt": meta["capturedAt"], "digestScope": "FDA Orange Book ZIP",
        }
        return ref

    for key, products in raw["products"].items():
        if not re.fullmatch(r"[AN]:\d{6}:\d{3}", key):
            raise ValueError("Malformed FDA product key")
        for product in products:
            if product["drugId"] not in selected_drugs:
                continue
            form, route = [text.strip().lower() for text in product["DF;Route"].split(";", 1)]
            product_ref = source_for(product["locator"])
            row = {
                "id": f"orange-book/{key}/{product_ref}", "kind": "presentation",
                "drugId": product["drugId"], "territory": "US", "availableFrom": meta["availableOn"],
                "productKey": key, "identity": product["Ingredient"], "form": form, "route": route,
                "strength": product["Strength"], "tradeName": product["Trade_Name"],
                "approvalDate": fda_date(product["Approval_Date"])
                if product["Approval_Date"] != "Approved Prior to Jan 1, 1982" else None,
                "sourceIds": [product_ref],
            }
            rows.append(row)
            for table, kind in mappings.items():
                for listing in raw[table].get(key, []):
                    ref = source_for(listing["locator"])
                    fields = (
                        {"listedPatentNumber": listing["Patent_No"],
                         "listedDate": fda_date(listing["Patent_Expire_Date_Text"]),
                         "useCode": listing["Patent_Use_Code"], "delistFlag": listing["Delist_Flag"],
                         "drugSubstanceFlag": listing["Drug_Substance_Flag"],
                         "drugProductFlag": listing["Drug_Product_Flag"]}
                        if table == "patents" else
                        {"exclusivityCode": listing["Exclusivity_Code"],
                         "listedDate": fda_date(listing["Exclusivity_Date"])}
                    )
                    rows.append({**row, "id": f"{row['id']}/{ref}", "kind": kind,
                                 "sourceIds": [product_ref, ref], **fields})
            if (product["drugId"] == "U:U188XYD42P" and route == SCIENTIFIC_REFERENCES.get(key)
                    and product["Ingredient"] == "MOXIFLOXACIN HYDROCHLORIDE"):
                row["scientificReference"] = True
                if row["strength"]:
                    row["strength"] = row["strength"].split(" **", 1)[0]
    if len({row["id"] for row in rows}) != len(rows):
        raise ValueError("Repeated occurrence locator")
    return {
        "edition": meta["edition"], "availableFrom": meta["availableOn"], "inputSha256": expected,
        "coverage": "FDA keyed development presentations; US listing scope",
        "rows": rows, "sources": list(sources.values()),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("slice", type=Path)
    parser.add_argument("--sha256", required=True, help="Digest published in the B-BE handoff")
    args = parser.parse_args()
    output = project(args.slice.read_bytes(), args.sha256)
    write_json(HERE / "orange-book.json", output)
    print(f"{len(output['rows'])} rows, {len(output['sources'])} source references")


if __name__ == "__main__":
    main()
