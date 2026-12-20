"""Capture a bounded, resumable ClinicalTrials.gov factual extract."""
import argparse
from datetime import UTC, datetime
import json
import re
from time import sleep
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

from build_replay import HERE, digest, write_json

RAW = HERE.parents[2] / "local-data/g3c/science"
NLM = "https://clinicaltrials.gov/api/v2/"
MAX_BYTES = 4 * 1024**2
DRUG = "U:U188XYD42P"
TRIAL_FIELDS = [
    "NCTId", "LastUpdatePostDate", "StudyType", "Phase", "EnrollmentCount", "DesignAllocation",
    "DesignInterventionModel", "DesignMasking", "DesignPrimaryPurpose", "MinimumAge", "MaximumAge", "Sex",
    "HealthyVolunteers", "InterventionType", "InterventionName", "LeadSponsorName",
    "LeadSponsorClass", "PrimaryOutcomeMeasure", "PrimaryOutcomeTimeFrame",
    "SecondaryOutcomeMeasure", "SecondaryOutcomeTimeFrame", "HasResults",
]


def capture(directory, key, endpoint, **params):
    url = endpoint + ("?" + urlencode(params) if params else "")
    body_path = directory / f"{key}.raw"
    meta_path = directory / f"{key}.json"
    if meta_path.is_file() and body_path.is_file():
        meta = json.loads(meta_path.read_bytes())
        body = body_path.read_bytes()
        if meta["url"] == url and meta["sha256"] == digest(body) and len(body) <= MAX_BYTES:
            return json.loads(body), meta
        raise ValueError("Cached response differs from its capture metadata")
    request = Request(url, headers={"Accept": "application/json", "User-Agent": "MarketWindow-G3C/1.0"})
    for attempt in range(2):
        try:
            with urlopen(request, timeout=20) as response:
                if urlsplit(response.url).hostname != urlsplit(url).hostname:
                    raise ValueError("Unexpected redirect")
                length = response.headers.get("Content-Length")
                if length and int(length) > MAX_BYTES:
                    raise ValueError("Response exceeds cap")
                body = response.read(MAX_BYTES + 1)
                if len(body) > MAX_BYTES:
                    raise ValueError("Response exceeds cap")
                data = json.loads(body)
                meta = {
                    "url": url, "sha256": digest(body), "bytes": len(body),
                    "capturedAt": datetime.now(UTC).isoformat(),
                }
                body_path.write_bytes(body)
                write_json(meta_path, meta)
                return data, meta
        except HTTPError as error:
            if error.code not in {429, 500, 502, 503, 504} or attempt:
                raise
            retry = error.headers.get("Retry-After", "2")
            seconds = int(retry) if retry.isdecimal() else 2
            if seconds > 30:
                raise
            sleep(max(2, seconds))
        except (URLError, TimeoutError):
            if attempt:
                raise
            sleep(2)


def source(name, edition, capture_meta, locator):
    return {"sourceId": name, "edition": edition, "sha256": capture_meta["sha256"],
            "locator": locator, "url": capture_meta["url"], "retrievedAt": capture_meta["capturedAt"]}


def age(value):
    return value if isinstance(value, str) and re.fullmatch(r"\d{1,4} (?:Years|Months|Weeks|Days|Hours|Minutes)", value) else None


def endpoint_window(value):
    if not isinstance(value, str) or len(value) > 80:
        return None
    if re.fullmatch(r"(?:up to |at |through |from )?(?:baseline|(?:day|week|month|year) \d+|\d+ (?:hours?|days?|weeks?|months?|years?))(?: to (?:day|week|month|year) \d+)?",
                    value, flags=re.IGNORECASE):
        return value
    return None


def trial_row(study, edition, meta, sponsor_aliases):
    protocol = study["protocolSection"]
    identity = protocol["identificationModule"]
    nct_id = identity["nctId"]
    if not re.fullmatch(r"NCT[0-9]{8}", nct_id):
        raise ValueError("Invalid registry identifier")
    interventions = protocol.get("armsInterventionsModule", {}).get("interventions", [])
    for intervention in interventions:
        name = intervention.get("name", "").strip().casefold()
        if intervention.get("type") == "DRUG" and name in {"moxifloxacin", "moxifloxacin hydrochloride"}:
            break
    else:
        return None
    sponsor = protocol.get("sponsorCollaboratorsModule", {}).get("leadSponsor", {})
    design = protocol.get("designModule", {})
    eligibility = protocol.get("eligibilityModule", {})
    outcomes = protocol.get("outcomesModule", {})
    design_info = design.get("designInfo", {})
    factual_design = {field: design_info.get(field) for field in [
        "allocation", "interventionModel", "primaryPurpose", "observationalModel", "timePerspective",
    ]}
    factual_design["masking"] = design_info.get("maskingInfo", {}).get("masking")
    endpoints = []
    for kind in ("primary", "secondary"):
        for index, outcome in enumerate(outcomes.get(f"{kind}Outcomes", []), 1):
            endpoints.append({"type": kind, "ordinal": index,
                              "timeFrame": endpoint_window(outcome.get("timeFrame")),
                              "locator": f"protocolSection.outcomesModule.{kind}Outcomes[{index - 1}]"})
    lead = sponsor.get("name")
    sponsor_class = sponsor.get("class")
    approved_sponsor = sponsor_aliases.get(lead) if sponsor_class != "INDIV" else None
    ref = source(nct_id, edition, meta, f"studies/protocolSection/identificationModule/nctId={nct_id}")
    ref["url"] = "https://clinicaltrials.gov/study/" + nct_id
    return ({
        "id": nct_id, "kind": "trial", "drugId": DRUG, "territory": "GLOBAL",
        "availableFrom": meta["capturedAt"][:10], "trialId": nct_id, "identity": name,
        "route": None, "strength": None, "presentationId": None,
        "design": {"studyType": design.get("studyType"), "phase": design.get("phases", []),
                   **factual_design},
        "population": {"minAge": age(eligibility.get("minimumAge")), "maxAge": age(eligibility.get("maximumAge")),
                       "sex": eligibility.get("sex"), "healthyVolunteers": eligibility.get("healthyVolunteers"),
                       "enrollment": design.get("enrollmentInfo", {}).get("count")},
        "endpoints": endpoints, "hasResults": study.get("hasResults"), "efficacyEstimate": None,
        "lastUpdate": protocol.get("statusModule", {}).get("lastUpdatePostDateStruct", {}).get("date"),
        "sponsor": approved_sponsor, "sponsorClass": sponsor_class, "sponsorRole": "leadSponsor",
        "sourceIds": [nct_id],
    }, ref)


def clinical_trials(directory):
    version, version_meta = capture(directory, "trials-version", NLM + "version")
    edition = version["dataTimestamp"]
    result, meta = capture(directory, "trials-studies", NLM + "studies", pageSize=25, countTotal="true",
                           fields=",".join(TRIAL_FIELDS), **{"query.intr": "moxifloxacin"})
    studies = result.get("studies", [])
    if len(studies) > 25:
        raise ValueError("Study page exceeds scope")
    # Admit organization names only from an explicit, positive list.
    sponsors = {"Bayer": "Bayer", "Bayer HealthCare Pharmaceuticals Inc.": "Bayer HealthCare Pharmaceuticals Inc.",
                "National Institutes of Health (NIH)": "National Institutes of Health (NIH)"}
    projected = [row for study in studies if (row := trial_row(study, edition, meta, sponsors))]
    return {"edition": edition, "availableFrom": meta["capturedAt"][:10],
            "rights": "NLM terms, strictly factual projection",
            "coverage": {"returned": len(studies), "admitted": len(projected),
                         "total": result.get("totalCount"), "nextPage": bool(result.get("nextPageToken"))},
            "editionSource": version_meta, "rows": [row for row, _ in projected],
            "sources": [ref for _, ref in projected]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--capture", required=True, help="Stable capture label. Reuse the label to resume.")
    args = parser.parse_args()
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,60}", args.capture):
        parser.error("Use a plain capture label")
    directory = RAW / args.capture / "trials"
    directory.mkdir(parents=True, exist_ok=True)
    try:
        projected = clinical_trials(directory)
        write_json(directory / "candidate.json", projected)
        print("trials", "PASS", len(projected["rows"]), "candidate rows; local review required")
    except (HTTPError, URLError, OSError, ValueError, KeyError, TypeError) as error:
        print("trials", "BLOCKED", type(error).__name__, getattr(error, "code", ""))
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
