"""Project a bounded FDA Orange Book ZIP into a keyed development-only slice."""
import csv
from datetime import datetime, timedelta, timezone
import hashlib
import io
import json
from pathlib import Path
import zipfile

from acquire import MIB, RAW, write_json

HERE = Path(__file__).resolve().parent
DATA_URL = "https://www.fda.gov/drugs/drug-approvals-and-databases/orange-book-data-files"
TERMS = "https://www.fda.gov/about-fda/about-website/website-policies"
SEEDS = {
    "U:U188XYD42P": ["MOXIFLOXACIN HYDROCHLORIDE", "MOXIFLOXACIN"],
    "U:OCY3U280Y3": ["ARGATROBAN"],
    "U:82VFR53I78": ["ARIPIPRAZOLE", "ARIPIPRAZOLE LAUROXIL"],
    "U:QXS94885MZ": ["BIMATOPROST"],
    "U:AZV954TZ9N": ["GADOFOSVESET TRISODIUM", "GADOTERATE MEGLUMINE", "GADOXETATE DISODIUM",
                     "GADOBUTROL", "GADOBENATE DIMEGLUMINE", "GADOVERSETAMIDE"],
    "U:A8910SQJ1U": ["SOLIFENACIN SUCCINATE"],
    "U:NDU3J18APO": ["EDOXABAN TOSYLATE"],
    "U:N0F8P22L1P": ["NORFLOXACIN"],
    "U:JHC049LO86": ["ALOGLIPTIN BENZOATE"],
    "U:EE083865G2": ["LENVATINIB MESYLATE"],
}
KEY = ("Appl_Type", "Appl_No", "Product_No")
FIELDS = {
    "products": ("Ingredient", "DF;Route", "Trade_Name", "Applicant", "Strength",
                 "Approval_Date", "RLD", "RS", "Type"),
    "patents": ("Patent_No", "Patent_Expire_Date_Text", "Drug_Substance_Flag",
                "Drug_Product_Flag", "Patent_Use_Code", "Delist_Flag", "Submission_Date"),
    "exclusivities": ("Exclusivity_Code", "Exclusivity_Date"),
}
MEMBERS = {"products": "products.txt", "patents": "patent.txt", "exclusivities": "exclusivity.txt"}


def project(path, capture):
    if path.stat().st_size > 25 * MIB or capture["status"] != "captured":
        raise ValueError("Orange Book compressed input unavailable or exceeds its budget")
    with path.open("rb") as source:
        if hashlib.file_digest(source, "sha256").hexdigest() != capture["sha256"]:
            raise ValueError("Orange Book input digest mismatch")
    matches = {name: drug for drug, names in SEEDS.items() for name in names}
    tables = {kind: {} for kind in MEMBERS}
    counts = {}
    with zipfile.ZipFile(path) as archive:
        infos = archive.infolist()
        if len(infos) != 3 or set(archive.namelist()) != set(MEMBERS.values()):
            raise ValueError("Unexpected Orange Book ZIP layout")
        expanded = sum(info.file_size for info in infos)
        if expanded > 100 * MIB:
            raise ValueError("Orange Book expanded-size budget exceeded")
        for kind, member in MEMBERS.items():
            with io.TextIOWrapper(archive.open(member), encoding="latin-1", newline="") as source:
                rows = csv.DictReader(source, delimiter="~")
                if not set(KEY + FIELDS[kind]).issubset(rows.fieldnames or []):
                    raise ValueError(f"Unexpected header in {member}")
                seen = admitted = 0
                for row in rows:
                    seen += 1
                    key = ":".join(row[field] for field in KEY)
                    drug = matches.get(row.get("Ingredient", "").strip().upper())
                    if (kind == "products" and drug is None) or (
                        kind != "products" and key not in tables["products"]
                    ):
                        continue
                    record = {field: row[field] or None for field in FIELDS[kind]}
                    record["locator"] = f"{member} line {rows.line_num}"
                    if kind == "products":
                        record["drugId"] = drug
                    tables[kind].setdefault(key, []).append(record)
                    admitted += 1
                counts[kind] = {"rawRows": seen, "admittedRows": admitted}
    return {
        "schema": "mw-orange-book-slice/1",
        "territory": "US",
        "source": {
            "sourceId": "fda-orange-book",
            "edition": "ZIP modified " + capture["lastModified"],
            "issuer": "US Food and Drug Administration",
            "url": DATA_URL,
            "downloadUrl": capture["url"],
            "sha256": capture["sha256"],
            "capturedAt": capture["capturedAt"],
            "availableOn": datetime.fromisoformat(capture["capturedAt"]).astimezone(timezone(timedelta(hours=7))).date().isoformat(),
            "rawBytes": capture["bytes"],
            "expandedBytes": expanded,
            "termsUrl": TERMS,
            "attribution": "US Food and Drug Administration, Orange Book",
            "rights": "FDA-published structured facts. Applicant-submitted patent numbers and dates retain listing provenance."
        },
        "seedIngredients": SEEDS,
        "counts": counts,
        **tables,
    }


if __name__ == "__main__":
    capture = json.loads((RAW / "orange.json").read_text(encoding="utf-8"))
    result = project(RAW / "orange.raw", capture)
    write_json(HERE / "orange-book.json", result)
    print(result["counts"])
