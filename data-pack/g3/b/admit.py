"""Verify and minimize the already captured G3B API responses without network access."""
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import argparse
import hashlib
from pathlib import Path
import re
from urllib.parse import quote

from acquire import RAW, ROOT, write_json
from build_g3b import cms_series, digest, entry, load
from thai import base as thai_base, drug_names as thai_drug_names
from psg_links import SearchRows

HERE = Path(__file__).resolve().parent
HCL = re.compile(r"HCL", re.IGNORECASE)  # The catalogue's short form of hydrochloride.
EQV = re.compile(r"\bEQV\b(?:\s+TO)?", re.IGNORECASE)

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


def hsa_drug(item, labels, names):
    """Resolve one catalogue record, or None. Returns (drug, rule) with rule exact-label or counter-ion-EQV.

    The exact-label rule keeps the previously admitted single-moiety rows stable. Every part left by an EQV
    split must resolve through thai.base() to the same drug, otherwise the record stays out.
    """
    ingredients = " ".join((item.get("Activeingredients") or "").split())
    exact = labels.get(ingredients.casefold())
    if "&&" in ingredients:
        return (exact, "exact-label") if exact is not None else (None, None)
    parts = [part.strip() for part in EQV.split(ingredients)]
    keys = [names.get(thai_base(HCL.sub("hydrochloride", part))) if part else None for part in parts]
    if any(key is None for key in keys) or len(set(keys)) > 1:
        return (exact, "exact-label") if exact is not None else (None, None)
    single = keys[0]
    if exact is not None and exact != single:
        raise ValueError(f"HSA record {item['_id']} ({ingredients}): the exact label gives {exact} "
                         f"but the counter-ion and EQV rule gives {single}")
    if exact is not None:
        return exact, "exact-label"
    return single, "counter-ion-EQV"


def hsa_coverage(ledger, exact, extended, drugs, as_of):
    """Record the admitted registration counts of the captured catalogue edition."""
    coverage = load(ledger)
    status = coverage["sources"][0]
    coverage["edition"] = "mw-g3-b-coverage/3"
    coverage["asOf"] = as_of
    status["scope"] = ("Full registered therapeutic products catalogue, exact single-moiety Track A ingredient "
                       "matches and counter-ion or EQV wordings that resolve to one drug")
    status["reason"] = (f"Full datastore catalogue (5,511 records across six bounded pages) captured on {as_of}; "
                        f"{exact} exact-ingredient and {extended} counter-ion or EQV registrations mapped to "
                        f"{drugs} Track A drugs. Coverage is scoped to the captured catalogue edition and the "
                        "fixed matching rules.")
    write_json(ledger, coverage)


def hsa(names):
    labels, records = hsa_pages()
    ledger = HERE / "source-coverage.json"
    resolved = [(index, item, meta, available, *hsa_drug(item, labels, names))
                for index, item, meta, available in records]
    exact = sum(1 for *_, drug, rule in resolved if rule == "exact-label")
    extended = sum(1 for *_, drug, rule in resolved if rule == "counter-ion-EQV")
    drugs = {drug for *_, drug, rule in resolved if drug is not None}
    hsa_coverage(ledger, exact, extended, len(drugs), records[0][3])
    coverage = load(ledger)
    status = coverage["sources"][0]
    admitted = 0
    for index, item, meta, available, drug, rule in resolved:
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
    print(f"HSA admitted {admitted} registrations of {len(records)} catalogue rows: "
          f"{exact} exact-ingredient and {extended} counter-ion or EQV, across {len(drugs)} drugs", flush=True)


def psg_row_id(application, form):
    slug = "".join(ch.lower() if ch.isalnum() else "-" for ch in form).strip("-")
    return f"psg:{application}:{slug}"


def psg_url(url):
    """Percent-encode a document URL that carries spaces."""
    if " " not in url:
        return url
    return quote(url, safe="/;._-=&:?+%#")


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
        row = {"id": psg_row_id(link["applicationNumber"], link["form"]), "kind": "product-specific-guidance",
               "country": "US", "authority": "FDA", "edition": edition,
               "status": link["status"].lower(), "form": link["form"], "route": link["route"].lower(),
               "ingredient": link["ingredient"], "applicationNumber": link["applicationNumber"],
               "recommendationDate": datetime.strptime(
                   link["recommendationDate"], "%m/%d/%Y").date().isoformat(),
               "documentUrl": psg_url(link["documentUrl"]),
               "recommendationLocator": link["documentLocatorToVerify"],
               "registrationStatus": None, "beWaiverStatus": None, "nationalAdoptionStatus": None}
        task = {"id": f"verify:psg:{index + 1}", "rowId": row["id"], "owner": "regulatory",
                "label": "Verify the PSG document recommendation locator and edition"}
        yield entry("regulatory", row, link["locator"], drug="B:FDA:METFORMIN",
                    available=available, source=source, task=task)


def psg_index(names):
    """Admit captured PSG index rows whose single-ingredient wording names exactly one pack drug.

    Combination wordings (a semicolon) and wordings that no pack drug owns stay out, so a missing row proves
    nothing. One application can carry several guidances; they differ by dosage form, so the form is part of
    the row ID. At most one verification task is opened per drug.
    """
    raw = RAW / "psg-index.raw"
    cap = load(RAW / "psg-index.json")
    if (cap["status"] != "captured" or cap["truncated"] or raw.stat().st_size != cap["bytes"]
            or digest(raw) != cap["sha256"]):
        raise ValueError("psg index: failed captured-byte verification")
    available = bangkok_date(cap)
    source = ref("psg", f"FDA PSG index captured {available}", cap)
    links = load(RAW / "psg-links.json")["links"] if (RAW / "psg-links.json").exists() else []
    reserved = {psg_row_id(link["applicationNumber"], link["form"]) for link in links}
    parser = SearchRows()
    parser.feed(raw.read_text(encoding="utf-8-sig"))
    claimed, first = {}, {}
    admitted = 0
    for line, cells in parser.rows:
        if len(cells) != 7:
            continue
        ingredient, document, status, route, form, application, date = cells
        if ";" in ingredient:
            continue
        drug = names.get(thai_base(ingredient))
        if drug is None:
            continue
        if not document.startswith("https://www.accessdata.fda.gov/drugsatfda_docs/psg/"):
            raise ValueError(f"psg index: unexpected document address at line {line}")
        row_id = psg_row_id(application, form)
        if row_id in reserved:
            continue
        row = {"id": row_id, "kind": "product-specific-guidance", "country": "US", "authority": "FDA",
               "edition": source["edition"], "status": status.lower(), "form": form,
               "route": route.lower(), "ingredient": ingredient, "applicationNumber": ", ".join(application.split()),
               "recommendationDate": datetime.strptime(date, "%m/%d/%Y").date().isoformat(),
               "documentUrl": psg_url(document),
               "recommendationLocator": None,  # the documents themselves were not opened
               "registrationStatus": None, "beWaiverStatus": None, "nationalAdoptionStatus": None}
        content = (document, row["status"], row["recommendationDate"])
        if row_id in claimed:
            if claimed[row_id] != content:
                raise ValueError(f"psg index: two guidances disagree at row {row_id}")
            continue
        claimed[row_id] = content
        first.setdefault(drug, row_id)
        task = ({"id": f"verify:{first[drug]}", "rowId": first[drug], "owner": "regulatory",
                 "label": "Verify the PSG document recommendation locator and edition"}
                if first[drug] == row_id else None)
        admitted += 1
        yield entry("regulatory", row, f"FDA index HTML line {line}", drug=drug,
                    available=available, source=source, task=task)
    print(f"PSG index admitted {admitted} rows for {len(first)} drugs", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pack", type=Path, help="the Track A pack folder that carries roster.jsonl and names.json")
    args = parser.parse_args()
    names = thai_drug_names(args.pack)
    entries = [*cms(), *shortages(), *diabetes(), *hsa(names), *psg(), *psg_index(names)]
    write_json(HERE / "captured-observations.json", {"schema": "mw-g3b/1", "entries": entries})
    print(f"Admitted {len(entries)} projected records from six frozen captures")
