"""List the first FDA approval of each pack drug's new drug applications from the Drugs@FDA data files.

The applications come from `us-products.json`, so a drug keeps the exact ingredient match made there. An approval is an
original submission with status AP. An application without one is left out, and a tentative approval is not an approval.
The readers add the fields that every row shares: country, authority, kind, edition and the link to FDA's own page.
"""
import argparse
from collections import defaultdict
import csv
from datetime import date
import hashlib
import io
import json
import os
from pathlib import Path
import zipfile

HERE = Path(__file__).resolve().parent
URL = "https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo="
STATUS = {"1": "prescription", "2": "over-the-counter", "3": "discontinued"}
LETTER = "1"


def table(archive, name):
    """Read one tab-delimited member. FDA writes no quotes and pads some codes with spaces."""
    lines = io.StringIO(archive.read(name).decode("cp1252"), newline="")
    for row in csv.DictReader(lines, delimiter="\t", quoting=csv.QUOTE_NONE):
        yield {key: (value or "").strip() for key, value in row.items() if key}


def drug_applications(entries):
    """Map the six digits of a new drug application to its drug. A number that two drugs share stops the build."""
    owners = {}
    for entry in entries:
        number = entry["row"].get("application") or ""
        if number.startswith("NDA") and owners.setdefault(number[3:], entry["drugId"]) != entry["drugId"]:
            raise ValueError(f"Two drugs share the application {number}")
    return owners


def marketing(statuses):
    """One product on prescription is enough to call the application marketed on prescription."""
    return next((STATUS[code] for code in STATUS if code in statuses), "not-stated")


def approvals(owners, tables):
    """Return {drug: [rows]} in order of approval date, and the applications without an approved original."""
    applicants = {row["ApplNo"]: row["SponsorName"] for row in tables["Applications.txt"] if row["ApplNo"] in owners}
    classes = {row["SubmissionClassCodeID"]: row for row in tables["SubmissionClass_Lookup.txt"]}
    originals, supplements = defaultdict(list), defaultdict(list)
    for row in tables["Submissions.txt"]:
        if row["ApplNo"] in owners and row["SubmissionStatus"] == "AP":
            target = {"ORIG": originals, "SUPPL": supplements}[row["SubmissionType"]]
            day = row["SubmissionStatusDate"][:10]
            target[row["ApplNo"]].append((date.fromisoformat(day).isoformat() if day else "", row))
    products, statuses, letters = defaultdict(set), defaultdict(set), {}
    for row in tables["Products.txt"]:
        products[row["ApplNo"]].add(row["Form"])
    for row in tables["MarketingStatus.txt"]:
        statuses[row["ApplNo"]].add(row["MarketingStatusID"])
    for row in tables["ApplicationDocs.txt"]:
        if row["ApplicationDocsTypeID"] == LETTER and row["SubmissionType"] == "ORIG":
            url = row["ApplicationDocsURL"].replace("http://", "https://", 1)
            # FDA's file holds a few addresses pasted together. Those get no link.
            if url.startswith("https://www.accessdata.fda.gov/") and url.count("://") == 1:
                letters.setdefault((row["ApplNo"], row["SubmissionNo"]), url)
    result, missing = defaultdict(list), []
    for number, drug in owners.items():
        if number not in originals:
            missing.append(number)
            continue
        approved, first = min(originals[number], key=lambda item: (item[0], int(item[1]["SubmissionNo"])))
        if not approved:
            raise ValueError(f"NDA{number} has an approved original without a date")
        kind = classes.get(first["SubmissionClassCodeID"], {})
        code = kind.get("SubmissionClassCode", "")
        pairs = sorted({tuple(part.strip() for part in form.partition(";")[::2]) for form in products[number]})
        result[drug].append({
            "applicationNumber": f"NDA{number}", "applicant": applicants.get(number) or None,
            "approvalDate": approved, "submissionClass": code if code.startswith("TYPE") else None,
            "reviewPriority": {"PRIORITY": "priority", "STANDARD": "standard"}.get(first["ReviewPriority"]),
            "supplements": len(supplements[number]),
            "lastSupplement": max((item[0] for item in supplements[number]), default="") or None,
            "status": marketing(statuses[number]),
            "form": ", ".join(dict.fromkeys(form for form, _ in pairs if form)),
            "route": ", ".join(dict.fromkeys(route for _, route in pairs if route)),
            "letter": letters.get((number, first["SubmissionNo"]))})
    return ({drug: sorted(rows, key=lambda row: (row["approvalDate"], row["applicationNumber"]))
             for drug, rows in sorted(result.items())}, sorted(missing))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("archive", type=Path, help="ZIP of the Drugs@FDA data files")
    parser.add_argument("--edition", type=date.fromisoformat, required=True, help="Date FDA last updated the files")
    parser.add_argument("--captured", type=date.fromisoformat, required=True)
    parser.add_argument("--output", type=Path, default=HERE / "approvals.json")
    args = parser.parse_args()

    owners = drug_applications(json.loads((HERE / "us-products.json").read_text(encoding="utf-8"))["entries"])
    names = ("Applications.txt", "SubmissionClass_Lookup.txt", "Submissions.txt", "Products.txt",
             "MarketingStatus.txt", "ApplicationDocs.txt")
    with zipfile.ZipFile(args.archive) as archive:
        result, missing = approvals(owners, {name: table(archive, name) for name in names})
    head = {"schema": "mw-g3b-approvals/1", "availableOn": args.captured.isoformat(),
            "source": {"sourceId": "drugs-at-fda", "edition": args.edition.isoformat(),
                       "sha256": hashlib.sha256(args.archive.read_bytes()).hexdigest(), "url": URL,
                       "issuer": "US FDA", "license": "FDA structured facts",
                       "termsUrl": "https://www.fda.gov/about-fda/about-website/website-policies",
                       "capturedAt": args.captured.isoformat(), "coverageState": "CAPTURED-SCOPED",
                       "locator": "Applications, Submissions, Products and MarketingStatus tables, ApplNo "}}
    body = ",\n".join(f"{json.dumps(drug)}:{json.dumps(rows, ensure_ascii=False, separators=(',', ':'))}"
                      for drug, rows in result.items())
    temp = args.output.with_suffix(".json.tmp")
    temp.write_text(json.dumps(head, ensure_ascii=False)[:-1] + ',\n"drugs":{\n' + body + "\n}}\n",
                    encoding="utf-8", newline="\n")
    os.replace(temp, args.output)
    print({"drugs": len(result), "applications": sum(map(len, result.values())), "without approval": missing})


if __name__ == "__main__":
    main()
