"""Verify and minimize the already captured G3B API responses without network access."""
from datetime import datetime
from decimal import Decimal
from pathlib import Path

from acquire import RAW, write_json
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


def hsa():
    payload, meta, available = capture("hsa")
    source = ref("hsa", "Catalogue 7 August 2026, exact ingredient sample", meta)
    for index, item in enumerate(payload["result"]["records"]):
        # This review admitted only the exact Norfloxacin record and reviewed organisation names.
        if (item["Activeingredients"], item["LicenceNo"]) != ("NORFLOXACIN", "SIN08998P"):
            continue
        locator = f"/result/records/{index}"
        drug = "U:N0F8P22L1P"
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
        # This reference describes the outstanding catalogue scope in the local coverage ledger.
        ledger = HERE / "source-coverage.json"
        coverage = load(ledger)
        status = coverage["sources"][0]
        registration["sources"].append({
            "sourceId": status["sourceId"], "edition": coverage["edition"],
            "sha256": digest(ledger), "locator": "/sources/0", "issuer": "Market Window",
            "coverageState": status["coverageState"],
        })
        yield registration


if __name__ == "__main__":
    entries = [*cms(), *shortages(), *diabetes(), *hsa()]
    write_json(HERE / "captured-observations.json", {"schema": "mw-g3b/1", "entries": entries})
    print(f"Admitted {len(entries)} projected records from four frozen captures")
