"""Build the lane C patent replay from six frozen development fragments."""
import argparse
import hashlib
import json
import re
from pathlib import Path
from urllib.parse import urlparse

HERE = Path(__file__).resolve().parent
PINS = {
    "82VFR53I78": "371b321c8e833cf288a7f601d8462ee9c10cf37173bb5cb99c8136a1b2df61a7",
    "A8910SQJ1U": "81d231177073ce3c46a031b56c42e20b37161ed2f481e9b1b4b71251f6c5a5e6",
    "AZV954TZ9N": "ad78d1d649d15ef01812c58145e2f3afe020ea56b582dd20e7951d84c0ea7ffb",
    "OCY3U280Y3": "be10c36f100b241a43712aab55742e4eeacb6330b6728bbffa3d8123376b8df2",
    "QXS94885MZ": "9852fa252b3d323e434d045e818bf23528dc05f13ba12a7ff4f99e271637a21d",
    "U188XYD42P": "6c99b821a9ae11cf3b4e7a65da932d82dee6ea171e14ba352086b020374c1456",
}
EVP_SHA256 = "b2000fb76206725f1cf8807f3c39754688789d641f4618c765ccf6cc8dfc4887"
EDITION = "evp-dev-2026-11-28"
DAY = "2026-11-28"
FAMILY = re.compile(
    r"US (\d+)\. Priority applications: (.+?)\. WO publications: (.+?)"
    r"\. TH publications in this index: none returned\. Other ASEAN references in this index: (.+?)\."
)
LISTING = re.compile(
    r"(NDA|ANDA) (\d{6})/(\d{3}): (\d+(?:\*PED)?), (\d{4}-\d{2}-\d{2})"
    r" \(DS=([^,]+), DP=([^,]+), use code=([^)]+)\)"
)


def digest(body):
    return hashlib.sha256(body).hexdigest()


def write_json(path, data):
    body = (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode()
    if path.is_file() and path.read_bytes() == body:
        return
    pending = path.with_suffix(path.suffix + ".tmp")
    pending.write_bytes(body)
    pending.replace(path)


def source_ref(raw, key, fragment_digest):
    ref = {
        "sourceId": f"{key}/{raw['id']}", "edition": raw["version"],
        "sha256": raw["sha256"] or fragment_digest, "locator": raw["locator"],
        "url": raw["url"], "issuer": raw["issuer"], "retrievedAt": raw["retrieved"],
        "publicDate": raw["public_date"],
    }
    if not raw["sha256"]:
        ref["locator"] = f"Development fragment /sources/id={raw['id']}. {raw['locator']}"
        ref["digestScope"] = "fragment; upstream digest unavailable"
    return ref


def listing_rows(claim, source_id, number):
    matches = LISTING.findall(claim["text_en"])
    if not matches or any(item[3].split("*")[0] != number for item in matches):
        raise ValueError("Unrecognized FDA listing structure")
    norm = lambda value: None if value == "\u2013" else value
    return [{
        "applicationType": app, "applicationNumber": application, "productNumber": product,
        "listedPatentNumber": patent, "listedDate": date, "drugSubstanceFlag": norm(ds),
        "drugProductFlag": norm(dp), "useCode": norm(code), "sourceIds": [source_id],
    } for app, application, product, patent, date, ds, dp, code in matches]


def build(predecessor):
    if digest((predecessor / "docs/loe-bench/receipts/EVP.md").read_bytes()) != EVP_SHA256:
        raise ValueError("EVP receipt pin mismatch")
    sources, rows, inputs = {}, [], []
    for key, expected in PINS.items():
        name = f"U%3A{key}.json"
        body = (predecessor / "docs/product/evidence" / name).read_bytes()
        if digest(body) != expected:
            raise ValueError(f"Development fragment pin mismatch: {name}")
        fragment = json.loads(body)
        if fragment["key"] != f"U:{key}":
            raise ValueError("Development case mismatch")
        inputs.append({"file": name, "bytes": len(body), "sha256": expected})
        raw_sources = {source["id"]: source for source in fragment["sources"]}
        claims = {claim["id"]: claim for claim in fragment["claims"]}

        def admit(source_id):
            ref = source_ref(raw_sources[source_id], key, expected)
            sources[ref["sourceId"]] = ref
            return ref["sourceId"]

        for claim in claims.values():
            if not claim["id"].startswith("family-"):
                continue
            number, priority, wo, asean = FAMILY.fullmatch(claim["text_en"]).groups()
            raw = raw_sources[next(source for source in claim["source_ids"] if source.startswith("family-"))]
            publication = urlparse(raw["url"]).path.split("/")[2]
            match = re.fullmatch(rf"US{number}(A|B1|B2)", publication)
            if not match:
                raise ValueError(f"Publication or kind mismatch: {publication} for {number}")
            family_source = admit(raw["id"])
            listing_source = admit(f"ob-{number}")
            rows.append({
                "id": f"grant-{publication}", "kind": "usGrant", "drugId": fragment["key"],
                "availableFrom": DAY, "territory": "US", "publicationNumber": publication,
                "kindCode": match[1], "grantDate": raw["public_date"], "recordedAssignee": None,
                "family": {"leadId": family_source, "familyId": None,
                           "priorityLinks": priority.replace(" ( en )", "").split(", "),
                           "woPublications": [] if wo == "none returned" else wo.split(", "),
                           "otherIndexedMembers": [] if asean == "none returned" else asean.split(", "),
                           "thaiLookupId": f"thai-{key}"},
                "listedConstraints": listing_rows(claims[f"patent-{number}"], listing_source, number),
                "sourceIds": [family_source, listing_source],
            })

        registry_refs = {}
        for prefix in ["wipo", "asean", "dip", "ndi"]:
            raw = raw_sources[f"{prefix}-U-{key}"]
            registry_refs[prefix] = {
                "issuer": raw["issuer"], "query": raw["title"],
                "disposition": raw["locator"], "sourceId": admit(raw["id"]),
            }
        rows.append({
            "id": f"thai-{key}", "kind": "thaiLookup", "drugId": fragment["key"],
            "territory": "TH", "availableFrom": DAY, "publicationNumber": None,
            "patentStatus": "unresolved", "registrationStatus": "unresolved",
            "coverage": "pinned-development-index-and-blocked-registry-probes",
            "searchScope": registry_refs, "sourceIds": [item["sourceId"] for item in registry_refs.values()],
        })
        if key == "U188XYD42P":
            for source_id in ["moxi-vigamox-order", "moxi-letter"]:
                admit(source_id)
    if sum(row["kind"] == "usGrant" for row in rows) != 17:
        raise ValueError("Expected 17 development grant leads")
    return {
        "edition": EDITION, "availableFrom": DAY, "coverage": "pinned-development-replay",
        "inputs": inputs, "sources": list(sources.values()), "rows": rows,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("predecessor", type=Path)
    args = parser.parse_args()
    payload = build(args.predecessor)
    write_json(HERE / "patent.json", payload)
    print(f"{len(payload['rows'])} patent rows, {len(payload['sources'])} source references")


if __name__ == "__main__":
    main()
