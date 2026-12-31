"""Build deterministic G3B fixture projections and a pinned lane manifest."""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import json
from pathlib import Path

from acquire import ROOT, write_json

HERE = Path(__file__).resolve().parent
AS_OF = "2026-12-25"
FIXTURE_ID = "FICTIONAL SAMPLE 1"
FIXTURE_DATE = "2025-12-31"
VERSION = "mw-g3/1.0.0"


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def entry(section, record, locator, *, drug=FIXTURE_ID, available=FIXTURE_DATE, source=None, task=None, coverage_state="NOT_RUN"):
    ref = source or {
        "sourceId": "g3b-fictional",
        "edition": "g3b-fictional/1",
        "sha256": digest(HERE / "fixture-input.json"),
        "synthetic": True,
        "coverageState": coverage_state,
    }
    return {"module": section, "drugId": drug, "availableOn": available,
            "row": record, "sources": [dict(ref, locator=locator)], "tasks": [task] if task else []}


def quarter(value, offset):
    year, q = value.split("-Q")
    count = int(year) * 4 + int(q) - 1 + offset
    return f"{count // 4}-Q{count % 4 + 1}"


def cms_series(records, start, end):
    indexed = {}
    for record in records:
        key = (record["channel"], record["quarter"])
        if key in indexed:
            raise ValueError("Duplicate Medicaid channel and quarter")
        indexed[key] = record
    for channel in sorted({channel for channel, _ in indexed}):
        points = [record for (name, _), record in indexed.items() if name == channel]
        last_record = max(record["quarter"] for record in points)
        for measure, unit in (("prescriptions", "prescriptions"), ("reimbursement", "USD"),
                              ("medicaid-reimbursement", "USD"), ("units-reimbursed", "reimbursed units")):
            if not any(measure in record for record in points):
                continue
            observed = [record["quarter"] for record in points
                        if not record["suppressed"] and record.get(measure) is not None]
            last_observation = max(observed, default=None)
            period = start
            while period <= end:
                record = indexed.get((channel, period))
                value = None if record is None or record["suppressed"] else record.get(measure)
                coverage = ("reported" if value is not None else
                            "suppressed" if record and record["suppressed"] else
                            "after-observation" if period > last_record else "missing-quarter")
                yield {"id": f"cms:{channel}:{measure}:{period}", "country": "US", "measure": measure,
                       "kind": "market-point", "unit": unit, "channel": channel, "period": period,
                       "value": value, "coverage": coverage, "lastObservation": last_observation}, record
                period = quarter(period, 1)


def resolve_awards(records):
    groups = defaultdict(list)
    for index, row in enumerate(records):
        key = (row["fiscalYear"], row["project"], row["contract"], row["lot"])
        groups[key].append((row, index))
    conflicting = {key for key, copies in groups.items()
                   if not key[2] or any(row != copies[0][0] for row, _ in copies)}
    claims = defaultdict(list)
    for key, copies in groups.items():
        row = copies[0][0]
        previous = row.get("supersedesContract")
        if not previous:
            continue
        target = (key[0], key[1], previous, key[3])
        if key in conflicting or target in conflicting or target not in groups or (
            row["date"] <= groups[target][0][0]["date"]
        ):
            conflicting.add(key)
            continue
        claims[target].append(key)
    for amendments in claims.values():
        if len(amendments) > 1:
            conflicting.update(amendments)
    for target in sorted(claims, key=lambda key: groups[key][0][0]["date"]):
        if target in conflicting:
            conflicting.update(claims[target])
    superseded = {target for target, amendments in claims.items()
                  if len(amendments) == 1 and amendments[0] not in conflicting}
    for key, copies in groups.items():
        if key in superseded and key not in conflicting:
            continue
        row, index = copies[0]
        unresolved = key in conflicting
        allocation = "review" if unresolved else "tender" if row["ingredientCount"] != 1 else "item"
        price = None
        if (allocation == "item" and row["quantity"] and row["quantity"] > 0
                and row["pack"] and row["currency"] and row["amount"] is not None):
            value = Decimal(str(row["amount"])) / Decimal(str(row["quantity"]))
            price = str(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
        item = {**row, "id": "egp:" + ":".join(map(str, key)), "country": "TH", "kind": "market-point",
                "measure": "awards", "channel": "public-procurement", "period": row["date"],
                "unit": row["currency"], "coverage": allocation, "allocation": allocation,
                "amount": None if unresolved else row["amount"],
                "tenderValue": row["amount"] if allocation == "tender" else None,
                "value": row["amount"] if allocation == "item" else None, "itemPrice": price,
                "lastObservation": row["date"], "duplicateCount": 0 if unresolved else len(copies) - 1}
        yield item, index


def competitors(data):
    presentations = {row["id"]: row for row in data["presentations"]}
    if len(presentations) != len(data["presentations"]):
        raise ValueError("Duplicate presentation ID")
    grouped = defaultdict(list)
    for index, row in enumerate(data["roles"]):
        presentation = presentations.get(row["presentationId"])
        if presentation is None or row["country"] != presentation["country"]:
            raise ValueError("Role lacks a same-country presentation")
        grouped[row["country"], row["role"], row["originalName"], row.get("trialId")].append((row, index))
    for index, row in enumerate(data["presentations"]):
        yield {**row, "kind": "presentation", "launchDate": None}, f"/competitor/presentations/{index}", None
    for number, ((country, role, original, trial), rows) in enumerate(grouped.items()):
        record = {"id": f"role:{number+1}", "kind": "pipeline-lead" if role == "sponsor" else "company-role",
                  "country": country, "role": role, "originalName": original, "trialId": trial,
                  "presentationIds": list(dict.fromkeys(row["presentationId"] for row, _ in rows))}
        locator = ", ".join(f"/competitor/roles/{index}" for _, index in rows)
        yield record, locator, None
    for index, row in enumerate(data["aliases"]):
        row_id = f"alias:{index+1}"
        record = {**row, "id": row_id, "kind": "alias-proposal", "status": "unconfirmed"}
        task = {"id": "confirm:" + row_id, "rowId": row_id, "label": "Confirm the company alias", "owner": "reviewer"}
        yield record, f"/competitor/aliases/{index}", task


def fixture_entries(fixture):
    market = fixture["market"]
    for point, record in cms_series(market["cms"], "2025-Q1", "2026-Q1"):
        locator = "/market/cms" if record is None else f"/market/cms/{market['cms'].index(record)}"
        yield entry("market", dict(point, state="AK", ndc="SYNTHETIC"), locator)
    outage = market["unavailableSource"]
    unavailable = {"id": "fixture:cms:unavailable", "kind": "market-point", "country": "US",
                   "channel": "FFSU", "measure": "prescriptions", "unit": "prescriptions",
                   "state": "AK", "ndc": "SYNTHETIC", "period": outage["period"],
                   "lastObservation": outage["lastObservation"], "coverage": "source-unavailable", "value": None}
    yield entry("market", unavailable, "/market/unavailableSource",
                available=outage["availableOn"], coverage_state="SOURCE-UNAVAILABLE")
    for row, index in resolve_awards(market["awards"]):
        yield entry("market", row, f"/market/awards/{index}")
    for measure, country, channel, period, unit in (
        ("shortage", "US", "FDA", "2025-Q4", "package notices"),
        ("prevalence", "TH", "population", "2025", "% of ages 20 to 79"),
    ):
        row = {"id": f"fixture:{measure}", "kind": "market-point", "country": country, "channel": channel,
               "period": period, "lastObservation": period, "unit": unit, "measure": measure,
               "value": market[measure]["value"], "coverage": "reported"}
        yield entry("market", row, f"/market/{measure}")
    for row, locator, task in competitors(fixture["competitor"]):
        yield entry("competitor", row, locator, task=task)
    for index, row in enumerate(fixture["regulatory"]):
        record = {**row, "registrationStatus": "registered" if row["status"] == "registered" else None,
                  "beWaiverStatus": None, "nationalAdoptionStatus": None}
        tasks = {
            "candidate": "Verify Thai registration and any BE waiver with the Thai FDA",
            "regional-guidance": "Locate a dated national adoption record for the form and route",
        }
        label = tasks.get(record["kind"])
        task = {"id": "verify:" + row["id"], "rowId": row["id"], "owner": "regulatory", "label": label} if label else None
        yield entry("regulatory", record, f"/regulatory/{index}", task=task)


def build():
    entries = list(fixture_entries(load(HERE / "fixture-input.json")))
    write_json(HERE / "modules.json", {"schema": "mw-g3b/1", "entries": entries})
    filenames = ["modules.json", "captured-observations.json", "orange-book.json", "us-products.json", "thai.json",
                 "medicaid.json", "approvals.json", "england.json"]
    packs = load(ROOT / "app/pins.json")["packs"]
    manifest = {"version": VERSION, "lane": "b", "edition": "mw-g3-b/7", "asOf": AS_OF,
                "compatibleBaseDigests": [packs[key] for key in ("track-a-v1", "track-a-v1-names", "replay-v1")],
                "rights": {"redistribution": True, "commercialUse": True,
                           "license": "Apache-2.0, US Government Public Domain 1.0, FDA structured facts, FDA website policy, CC0 1.0, CC BY 4.0, Singapore Open Data Licence 1.0, Open Government Licence 3.0, Thai government notices (not copyright works, Copyright Act B.E. 2537 section 7)",
                           "attribution": "Market Window, FDA, CMS, International Diabetes Federation / World Bank, Singapore Health Sciences Authority, data.gov.sg, National Drug System Development Committee of Thailand, NHS Business Services Authority",
                           "synthetic": False},
                "members": {name: {"sha256": digest(HERE / name), "size_bytes": (HERE / name).stat().st_size}
                            for name in filenames}}
    write_json(HERE / "manifest.json", manifest)


if __name__ == "__main__":
    build()
