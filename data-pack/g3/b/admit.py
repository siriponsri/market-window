"""Verify and minimize the already captured G3B API responses without network access."""
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import hashlib
from pathlib import Path

from acquire import RAW, ROOT, write_json
from build_g3b import cms_series, digest, entry, load

HERE = Path(__file__).resolve().parent

TERMS = {
    "cms": ("Centers for Medicare & Medicaid Services",
            "https://www.usa.gov/publicdomain/label/1.0/", "US Government Public Domain 1.0"),
    "shortage": ("US Food and Drug Administration",
                 "https://open.fda.gov/license/", "CC0 1.0, covered structured fields"),
    "wdi": ("International Diabetes Federation / World Bank",
            "https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0"),
    "hsa": ("Singapore Health Sciences Authority",
            "https://data.gov.sg/open-data-licence", "Singapore Open Data Licence 1.0"),
    "psg": ("US Food and Drug Administration",
            "https://www.fda.gov/about-fda/about-website/website-policies",
            "FDA website policy, FDA-authored facts"),
}


def capture(name):
    metadata = load(RAW / f"{name}.json")
    file = RAW / f"{name}.raw"
    if (metadata["status"] != "captured" or metadata["truncated"] or
            file.stat().st_size != metadata["bytes"] or digest(file) != metadata["sha256"]):
        raise ValueError(f"{name}: failed captured-byte verification")
    # Availability is conservatively the calendar day of capture in Bangkok.
    from datetime import timedelta, timezone
    date = datetime.fromisoformat(metadata["capturedAt"]).astimezone(timezone(timedelta(hours=7)))
    return load(file), metadata, date.date().isoformat()


def ref(name, edition, metadata):
    issuer, terms, license_name = TERMS[name]
    return {"sourceId": name, "edition": edition, "sha256": metadata["sha256"],
            "url": metadata["url"], "issuer": issuer, "license": license_name,
            "termsUrl": terms, "capturedAt": metadata["capturedAt"], "coverageState": "CAPTURED-SCOPED"}


def decimal(value):
    return None if not value else float(Decimal(value))


def cms():
    payload, meta, available = capture("cms")
    if payload["count"] != len(payload["results"]) or payload["count"] > 100:
        raise ValueError("CMS scoped result is incomplete")
    rows = []
    original = {}
    for index, item in enumerate(payload["results"]):
        if (item["state"], item["ndc"], item["year"]) != ("AK", "00002143380", "2025"):
            raise ValueError("CMS returned an out-of-scope row")
        suppressed = {"true": True, "false": False}[item["suppression_used"]]
        row = {"quarter": f'2025-Q{item["quarter"]}', "channel": item["utilization_type"],
               "suppressed": suppressed, "prescriptions": None, "reimbursement": None,
               "medicaid-reimbursement": None, "units-reimbursed": None}
        if row["channel"] not in {"FFSU", "MCOU"} or item["quarter"] not in {"1", "2", "3", "4"}:
            raise ValueError("Unexpected Medicaid channel or quarter")
        if not suppressed:
            fields = {"reimbursement": "total_amount_reimbursed", "medicaid-reimbursement": "medicaid_amount_reimbursed",
                      "units-reimbursed": "units_reimbursed"}
            row.update({measure: decimal(item[field]) for measure, field in fields.items()})
            row["prescriptions"] = int(item["number_of_prescriptions"]) if item["number_of_prescriptions"] else None
        rows.append(row)
        original[(row["channel"], row["quarter"])] = index
    source = ref("cms", "2025 SDUD, July 2026 update", meta)
    for row, record in cms_series(rows, "2025-Q1", "2026-Q1"):
        locator = "/results" if record is None else f"/results/{original[(record['channel'], record['quarter'])]}"
        yield entry("market", dict(row, ndc="00002143380", state="AK", originalName="TRULICITY"),
                    locator, drug="B:CMS:00002143380", available=available, source=source)


def shortages():
    payload, meta, available = capture("shortage")
    results = payload["results"]
    if len(results) > 100 or len(results) != payload["meta"]["results"]["total"]:
        raise ValueError("Shortages scoped result is incomplete")
    source = ref("shortage", payload["meta"]["last_updated"], meta)
    fields = ("package_ndc", "generic_name", "dosage_form", "presentation", "company_name", "status",
              "initial_posting_date", "update_date", "discontinued_date", "update_type")
    for index, item in enumerate(results):
        if item["generic_name"].upper() != "OXALIPLATIN INJECTION":
            continue
        record = {name: item.get(name) for name in fields}
        date = datetime.strptime(item["update_date"], "%m/%d/%Y").date().isoformat()
        row = dict(record, id=f"shortage:{index+1}", kind="market-point", country="US",
                   unit="package notices", measure="shortage", channel="FDA",
                   period=date, lastObservation=date, coverage="scoped-notice", value=1)
        yield entry("market", row, f"/results/{index}", drug="B:FDA:OXALIPLATIN-INJECTION",
                    available=available, source=source)


def diabetes():
    raw, meta, available = capture("wdi")
    header, rows = raw
    if len(rows) != header["total"] or len(rows) > 100 or header["pages"] != 1:
        raise ValueError("WDI query is incomplete")
    sources = {"THA": "TH", "SGP": "SG", "USA": "US"}
    latest = {name: max(item["date"] for item in rows if item["countryiso3code"] == name and item["value"] is not None)
              for name in sources}
    source = ref("wdi", f'WDI {header["lastupdated"]}, IDF Atlas series', meta)
    for index, item in enumerate(rows):
        if item["value"] is None:
            continue
        name = item["countryiso3code"]
        period = item["date"]
        row = {"id": f"wdi:{name}:{period}", "kind": "market-point", "country": sources[name],
               "measure": "prevalence", "unit": "% of ages 20 to 79", "channel": "population",
               "period": period, "lastObservation": latest[name], "value": item["value"], "coverage": "reported",
               "indicator": "SH.STA.DIAB.ZS", "originalName": item["indicator"]["value"],
               "atlasEdition": "11th (reference year 2024)" if period == "2024" else None}
        yield entry("market", row, f"/1/{index}", drug="U:JHC049LO86", available=available, source=source)


def bangkok_date(metadata):
    return (datetime.fromisoformat(metadata["capturedAt"]).astimezone(
        timezone(timedelta(hours=7))).date().isoformat())


def track_a_labels():
    """Map exact Track A single-moiety preferred names to roster keys using pinned local inputs."""
    pins = load(ROOT / "data-pack/track-a-v1-names.manifest.json")["files"]
    folder = ROOT / "local-data/track-a-v1-names"
    bodies = {}
    for name in ("identities.json", "names.json"):
        body = (folder / name).read_bytes()
        if hashlib.sha256(body).hexdigest() != pins[name]["sha256"] or len(body) != pins[name]["size_bytes"]:
            raise ValueError(f"Track A names digest mismatch: {name}")
        bodies[name] = body
    import json
    identities = json.loads(bodies["identities.json"])
    names = json.loads(bodies["names.json"])["rows"]
    single = {row["active_moiety_unii"][0]: row["drug_id"] for row in identities
              if len(row["active_moiety_unii"]) == 1 and not row.get("normalized_names")}
    labels = {}
    for row in names:
        key = single.get(row["unii"])
        if key:
            label = row["preferred_name"].casefold()
            if label in labels and labels[label] != key:
                raise ValueError(f"Ambiguous Track A preferred name: {row['preferred_name']}")
            labels[label] = key
    return labels


def hsa_pages():
    labels = track_a_labels()
    records, total, offset = [], None, 0
    while True:
        payload, meta, available = capture(f"hsa-page-{offset}")
        result = payload["result"]
        rows = result["records"]
        if total is None:
            total = result["total"]
        if result["total"] != total or len(rows) > 1000:
            raise ValueError("HSA catalogue changed during enumeration")
        for index, item in enumerate(rows):
            if item["_id"] != offset + index + 1:
                raise ValueError("Unexpected HSA record identifier order")
            records.append((offset + index, item, meta, available))
        offset += 1000
        if offset >= total:
            break
        if offset >= 8000:
            raise ValueError("HSA catalogue exceeded the 8,000-row pilot ceiling")
    if len(records) != total:
        raise ValueError("HSA catalogue enumeration is incomplete")
    return labels, records


def hsa():
    labels, records = hsa_pages()
    ledger = HERE / "source-coverage.json"
    coverage = load(ledger)
    status = coverage["sources"][0]
    admitted = 0
    for index, item, meta, available in records:
        # Admit only exact single-moiety ingredients that map to a Track A roster key.
        drug = labels.get(" ".join((item.get("Activeingredients") or "").split()).casefold())
        if drug is None:
            continue
        source = ref("hsa", "Catalogue 7 August 2026, full registered products", meta)
        locator = f"/result/records/{index}"
        pid = "hsa:" + item["LicenceNo"]
        date = datetime.strptime(item["Approvaldate"], "%d/%m/%Y").date().isoformat()
        presentation = {"id": pid, "kind": "presentation", "country": "SG", "authority": "HSA",
                        "form": item["Dosageform"], "route": item["RouteofAdministration"],
                        "strength": item["Strength"], "originalName": item["Productname"],
                        "registrationDate": date, "launchDate": None}
        yield entry("competitor", presentation, locator, drug=drug, available=available, source=source)
        for role, field in (("holder", "Licenseholder"), ("manufacturer", "Manufacturer")):
            row = {"id": f"{pid}:{role}", "kind": "company-role", "country": "SG", "role": role,
                   "originalName": item[field], "presentationIds": [pid]}
            if role == "manufacturer":
                row["manufacturerCountry"] = item["Countryofmanufacturer"]
            yield entry("competitor", row, f"{locator}/{field}", drug=drug, available=available, source=source)
        row = {key: presentation[key] for key in ("id", "country", "authority", "form", "route", "strength", "registrationDate")}
        row.update(status="registered", kind="registration", edition=source["edition"], registrationStatus="registered",
                   beWaiverStatus=None, nationalAdoptionStatus=None)
        registration = entry("regulatory", row, locator, drug=drug, available=available, source=source)
        registration["sources"].append({
            "sourceId": status["sourceId"], "edition": coverage["edition"],
            "sha256": digest(ledger), "locator": "/sources/0", "issuer": "Market Window",
            "coverageState": status["coverageState"],
        })
        admitted += 1
        yield registration
    print(f"HSA admitted {admitted} exact-ingredient registrations of {len(records)} catalogue rows", flush=True)


def psg():
    doc = load(RAW / "psg-links.json")
    cap = doc["capture"]
    raw = RAW / "psg-filtered.raw"
    if (cap["status"] != "captured" or cap["truncated"] or raw.stat().st_size != cap["bytes"]
            or digest(raw) != cap["sha256"]):
        raise ValueError("psg: failed captured-byte verification")
    if len(doc["links"]) > 2 or not doc["links"]:
        raise ValueError("psg: unexpected guidance link count")
    available = bangkok_date(cap)
    edition = f"FDA PSG index captured {available}"
    source = {"sourceId": "psg", "edition": edition, "sha256": cap["sha256"],
              "url": cap["url"], "issuer": TERMS["psg"][0], "license": TERMS["psg"][2],
              "termsUrl": TERMS["psg"][1], "capturedAt": cap["capturedAt"],
              "coverageState": "CAPTURED-SCOPED"}
    for index, link in enumerate(doc["links"]):
        slug = "".join(ch.lower() if ch.isalnum() else "-" for ch in link["form"]).strip("-")
        row = {"id": f"psg:{link['applicationNumber']}:{slug}", "kind": "product-specific-guidance",
               "country": "US", "authority": "FDA", "edition": edition,
               "status": link["status"].lower(), "form": link["form"], "route": link["route"].lower(),
               "ingredient": link["ingredient"], "applicationNumber": link["applicationNumber"],
               "recommendationDate": datetime.strptime(
                   link["recommendationDate"], "%m/%d/%Y").date().isoformat(),
               "documentUrl": link["documentUrl"],
               "recommendationLocator": link["documentLocatorToVerify"],
               "registrationStatus": None, "beWaiverStatus": None, "nationalAdoptionStatus": None}
        task = {"id": f"verify:psg:{index + 1}", "rowId": row["id"], "owner": "regulatory",
                "label": "Verify the PSG document recommendation locator and edition"}
        yield entry("regulatory", row, link["locator"], drug="B:FDA:METFORMIN",
                    available=available, source=source, task=task)


if __name__ == "__main__":
    entries = [*cms(), *shortages(), *diabetes(), *hsa(), *psg()]
    write_json(HERE / "captured-observations.json", {"schema": "mw-g3b/1", "entries": entries})
    print(f"Admitted {len(entries)} projected records from six frozen captures")
