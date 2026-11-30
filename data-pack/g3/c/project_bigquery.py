"""Create a local review candidate from settled exact-ID BigQuery results."""
from datetime import datetime
import json
import re

from bigquery_patents import RAW, TABLE
from build_replay import HERE, digest, write_json

URL = "https://github.com/google/patents-public-data/blob/master/tables/dataset_Google%20Patents%20Public%20Datasets.md"
IDENTIFIER = re.compile(r"(US|WO|TH)-[A-Z0-9]+-[A-Z][A-Z0-9]*")


def read_live(journal, name):
    job = next((item for item in journal if item["statement"] == name), None)
    if not job or job["status"] != "settled" or job.get("jobFailed"):
        return [], None
    body = (RAW / f"{name}-raw.json").read_bytes()
    return json.loads(body), {"jobId": job["jobId"], "sha256": digest(body), "bytes": len(body)}


def project():
    journal = json.loads((RAW / "journal.json").read_bytes())
    replay = json.loads((HERE / "patent.json").read_bytes())
    grants = {
        re.sub(r"^US(\d+)([A-Z]\d?)$", r"US-\1-\2", row["publicationNumber"]): row
        for row in replay["rows"] if row["kind"] == "usGrant"
    }
    exact, exact_meta = read_live(journal, "Q1")
    family, family_meta = read_live(journal, "Q2")
    editions = {item["tableModified"] for item in journal
                if item["statement"] in {"Q1", "Q2"} and item["status"] == "settled"
                and not item.get("jobFailed")}
    if len(editions) != 1:
        raise ValueError("Candidate requires one measured table edition for exact jobs")
    edition = editions.pop()
    modified = datetime.fromisoformat(edition).date().isoformat()
    sources, rows, families, found = [], [], {}, set()

    def append(name, data, meta, row, row_index):
        ref = name + "/" + str(row_index)
        sources.append({"sourceId": ref, "edition": edition, "sha256": meta["sha256"],
                        "locator": f"{TABLE}, {name}, result row {row_index}, "
                        f"publication_number={data['publication_number']}", "url": URL,
                        "digestScope": "local raw result JSON", "retrievedAt": journal_timestamp(journal, name)})
        rows.append({**row, "availableFrom": journal_timestamp(journal, name)[:10],
                     "sourceIds": [ref]})

    for index, result in enumerate(exact, 1):
        publication = result["publication_number"]
        family_id = result["family_id"]
        if publication not in grants or not family_id:
            continue
        if publication in found:
            raise ValueError("Exact grant returned multiple family bindings")
        found.add(publication)
        original = grants[publication]
        families.setdefault(family_id, set()).add(original["drugId"])
        append("Q1", result, exact_meta, {
            "id": "bq/grant/" + publication, "kind": "patentIndexGrant", "territory": "US",
            "drugId": original["drugId"], "publicationNumber": original["publicationNumber"],
            "kindCode": original["kindCode"], "familyId": family_id, "grantLeadId": original["id"],
        }, index)

    for index, result in enumerate(family, 1):
        publication = result["publication_number"]
        family_id = result["family_id"]
        country = result["country_code"]
        if (family_id not in families or not IDENTIFIER.fullmatch(publication)
                or publication.split("-")[0] != country or publication.split("-")[-1] != result["kind_code"]):
            raise ValueError("Unexpected Q2 record")
        for drug in sorted(families[family_id]):
            append("Q2", result, family_meta, {
                "id": f"bq/member/{drug}/{publication}/{index}",
                "kind": "patentIndexMember", "territory": country, "familyId": family_id,
                "drugId": drug, "publicationNumber": publication, "kindCode": result["kind_code"],
                "priorityDateRaw": result["priority_date"], "nationalStatus": "unresolved",
            }, index)

    return {"edition": edition, "tableModifiedDate": modified, "license": "CC BY 4.0",
            "coverage": {"exactFound": sorted(found), "exactMissing": sorted(set(grants) - found) if exact_meta else [],
                         "Q1": "completed-scope" if exact_meta else "NOT_RUN",
                         "Q2": "completed-scope" if family_meta else "NOT_RUN"},
            "rows": rows, "sources": sources}


def journal_timestamp(journal, statement):
    return next(item["submittedAt"] for item in journal if item["statement"] == statement)


if __name__ == "__main__":
    candidate = project()
    write_json(RAW / "candidate.json", candidate)
    print(len(candidate["rows"]), "candidate rows; local review required")
