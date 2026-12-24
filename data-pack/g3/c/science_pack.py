"""Select registered studies and mechanisms of action for each pack drug.

Rules, set before any record was captured:

1. ClinicalTrials.gov: interventional studies only. Group `be` holds studies whose brief or official title contains
   "bioequivalen" or "bioavailab". Group `phase3` holds the other studies registered as Phase 3 or Phase 2/3.
2. A study belongs to a drug when the name of one of its DRUG interventions equals one of the drug's own names, after
   numbers, dose units, dosage forms, study labels and salts are removed. A name that joins ingredients never matches.
   A single word of fewer than five letters counts only when it is the preferred name. This part was added after the
   first name check, which found "dara" (daratumumab) under sparsentan.
3. For each drug keep the latest five `be` studies and the latest three `phase3` studies by start date, then by NCT
   number, both descending. A study without a start date comes last. The full count of each group is kept beside them.
4. Facts only: no title, no outcome text and no narrative. The lead sponsor is named only when the registry classes it
   as INDUSTRY, NIH or FED, because other classes can hold the name of a person.
5. ChEMBL: molecules with max_phase 4 whose preferred name equals one of the drug's own names, reduced to their parent.
   A drug that reaches two parents is dropped. All mechanisms of that parent are kept, in mec_id order.

The lists are a selection and never show that a study or a mechanism does not exist.
"""
import argparse
from datetime import UTC, datetime
import hashlib
import json
import os
from pathlib import Path
import re
import sys
from time import sleep
from urllib.parse import urlencode
from urllib.request import Request, urlopen

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "b"))
from thai import base, drug_names  # noqa: E402

NLM = "https://clinicaltrials.gov/api/v2/"
EBI = "https://www.ebi.ac.uk"
FILTERS = {
    "be": "AREA[StudyType]INTERVENTIONAL AND (AREA[BriefTitle](bioequivalence OR bioequivalent OR bioavailability)"
          " OR AREA[OfficialTitle](bioequivalence OR bioequivalent OR bioavailability))",
    "phase3": "AREA[StudyType]INTERVENTIONAL AND AREA[Phase]PHASE3 AND AREA[InterventionType]DRUG",
}
KEEP = {"be": 5, "phase3": 3}
FIELDS = ["NCTId", "BriefTitle", "OfficialTitle", "OverallStatus", "StartDate", "LastUpdatePostDate", "StudyType",
          "Phase", "EnrollmentCount", "DesignAllocation", "DesignInterventionModel", "DesignMasking", "MinimumAge",
          "MaximumAge", "Sex", "HealthyVolunteers", "InterventionType", "InterventionName", "LeadSponsorName",
          "LeadSponsorClass", "ConditionMeshTerm", "HasResults"]
MOLECULE_FIELDS = "molecule_chembl_id,pref_name,molecule_hierarchy,first_approval,molecule_type"
NAMED_SPONSORS = {"INDUSTRY", "NIH", "FED"}
NOISE = frozenset("""mg mcg ug g kg ml l iu unit units percent tablet tablets tab tabs capsule capsules cap caps caplet
    caplets film coated film-coated enteric enteric-coated oral orally solution suspension syrup injection injectable
    infusion intravenous iv im sc subcutaneous intramuscular cream ointment gel lotion patch spray drops inhaler
    inhalation powder sachet chewable dispersible orodispersible disintegrating immediate extended prolonged sustained
    delayed modified controlled release immediate-release extended-release delayed-release sustained-release
    modified-release controlled-release xr er sr cr ir dr test reference product formulation generic treatment dose
    single multiple low high daily once twice of for in per day usp bp ep a b c t r""".split())
FORM_AFTER_SLASH = re.compile(r"[/,]\s*(?:tablets?|capsules?|tabs?|caps?|day|dose|oral)\b", re.IGNORECASE)
AGE = re.compile(r"\d{1,4} (?:Year|Month|Week|Day|Hour|Minute)s?")


def long_names(pack):
    """The pack's names without short codes such as `dara`, which registries also use for other drugs."""
    preferred = {base(row["preferred_name"])
                 for row in json.loads((pack / "names.json").read_text(encoding="utf-8"))["rows"]}
    return {name: drug for name, drug in drug_names(pack).items()
            if name in preferred or len(" ".join(name)) > 4}


def study_name(name):
    """Reduce a registered intervention name to its ingredient words."""
    name = re.sub(r"[®™]", " ", re.sub(r"\([^)]*\)", " ", name))
    if re.search(r"[+/&,]\s*[A-Za-z]{4}", FORM_AFTER_SLASH.sub(" ", name)):
        return ()
    kept = [word for word in base(name) if word not in NOISE and not re.match(r"[\d.-]", word)]
    return base(" ".join(kept)) if kept else ()


def fetch(folder, key, url):
    """Read one page from the folder, or fetch it once and keep it."""
    path = folder / f"{key}.json"
    if not path.is_file():
        request = Request(url, headers={"Accept": "application/json", "User-Agent": "MarketWindow-G3C/1.0"})
        for attempt in range(4):
            try:
                with urlopen(request, timeout=120) as response:
                    body = response.read()
                json.loads(body)
                break
            except OSError:
                if attempt == 3:
                    raise
                sleep(5 * (attempt + 1))
        path.write_bytes(body)
        sleep(0.3)
    return json.loads(path.read_bytes())


def capture(folder, chembl=True):
    folder.mkdir(parents=True, exist_ok=True)
    version = fetch(folder, "ctgov-version", NLM + "version")
    for group, advanced in FILTERS.items():
        token, page = None, 0
        while page == 0 or token:
            query = {"filter.advanced": advanced, "fields": ",".join(FIELDS), "pageSize": 1000, "countTotal": "true"}
            data = fetch(folder, f"ctgov-{group}-{page:03}",
                         NLM + "studies?" + urlencode(query | ({"pageToken": token} if token else {})))
            token, page = data.get("nextPageToken"), page + 1
        print({"group": group, "pages": page})
    with urlopen(NLM + "version", timeout=60) as response:
        if json.loads(response.read())["dataTimestamp"] != version["dataTimestamp"]:
            raise ValueError("The registry was updated during the capture. Start again in an empty folder.")
    if not chembl:
        (folder / "captured.txt").write_text(datetime.now(UTC).date().isoformat(), encoding="utf-8")
        return
    status = fetch(folder, "chembl-status", EBI + "/chembl/api/data/status.json")
    if status["chembl_db_version"] != "ChEMBL_37":
        raise ValueError(f"Unexpected ChEMBL edition: {status['chembl_db_version']}")
    for name, extra in (("mechanism", ""), ("molecule", f"&max_phase=4&only={MOLECULE_FIELDS}")):
        after, page = f"/chembl/api/data/{name}.json?limit=1000{extra}", 0
        while after:
            after = fetch(folder, f"chembl-{name}-{page:03}", EBI + after)["page_meta"]["next"]
            page += 1
    (folder / "captured.txt").write_text(datetime.now(UTC).date().isoformat(), encoding="utf-8")


def pages(folder, prefix):
    for path in sorted(folder.glob(prefix + "-[0-9][0-9][0-9].json")):
        yield json.loads(path.read_bytes())


def study_facts(study):
    """Return the admitted facts of one study: codes, numbers, dates, ages, registry terms and a company name."""
    protocol = study["protocolSection"]
    design = protocol.get("designModule", {})
    info = design.get("designInfo", {})
    status = protocol.get("statusModule", {})
    who = protocol.get("eligibilityModule", {})
    sponsor = protocol.get("sponsorCollaboratorsModule", {}).get("leadSponsor", {})
    ages = [value if isinstance(value, str) and AGE.fullmatch(value) else None
            for value in (who.get("minimumAge"), who.get("maximumAge"))]
    meshes = study.get("derivedSection", {}).get("conditionBrowseModule", {}).get("meshes", [])
    facts = {
        "start": status.get("startDateStruct", {}).get("date"),
        "updated": status.get("lastUpdatePostDateStruct", {}).get("date"),
        "status": status.get("overallStatus"), "phase": design.get("phases") or None,
        "allocation": info.get("allocation"), "model": info.get("interventionModel"),
        "masking": info.get("maskingInfo", {}).get("masking"),
        "enrollment": design.get("enrollmentInfo", {}).get("count"), "minAge": ages[0], "maxAge": ages[1],
        "sex": who.get("sex"), "healthy": who.get("healthyVolunteers"), "results": study.get("hasResults"),
        "conditions": [item["term"] for item in meshes][:3] or None, "sponsorClass": sponsor.get("class"),
        "sponsor": sponsor.get("name") if sponsor.get("class") in NAMED_SPONSORS else None,
    }
    return {key: value for key, value in facts.items() if value is not None}


def study_group(study):
    protocol = study["protocolSection"]
    identity = protocol["identificationModule"]
    design = protocol.get("designModule", {})
    if design.get("studyType") != "INTERVENTIONAL":
        return None
    if re.search("bioequivalen|bioavailab", f"{identity.get('briefTitle')} {identity.get('officialTitle')}",
                 re.IGNORECASE):
        return "be"
    return "phase3" if "PHASE3" in design.get("phases", []) else None


def trials(studies, names):
    """Group the studies by drug, then keep the latest few of each group beside the full count."""
    found = {}
    for study in studies:
        group = study_group(study)
        nct = study["protocolSection"]["identificationModule"]["nctId"]
        if not group or not re.fullmatch(r"NCT\d{8}", nct):
            continue
        for item in study["protocolSection"].get("armsInterventionsModule", {}).get("interventions", []):
            drug = item.get("type") == "DRUG" and names.get(study_name(item.get("name", "")))
            if drug:
                found.setdefault(drug, {}).setdefault(group, {})[nct] = study
    result = {}
    for drug in sorted(found):
        result[drug] = {}
        for group in FILTERS:
            facts = {nct: study_facts(study) for nct, study in found[drug].get(group, {}).items()}
            if facts:
                latest = sorted(facts, key=lambda nct: (facts[nct].get("start", ""), nct), reverse=True)
                result[drug][group] = {"total": len(facts),
                                       "studies": [{"id": nct, **facts[nct]} for nct in latest[:KEEP[group]]]}
    return result


def mechanisms(molecules, rows, names):
    """Map a drug to its one parent molecule and list that parent's mechanisms, each effect and target once."""
    parents, known = {}, {}
    for molecule in molecules:
        parent = (molecule["molecule_hierarchy"] or {}).get("parent_chembl_id") or molecule["molecule_chembl_id"]
        known[molecule["molecule_chembl_id"]] = molecule
        drug = names.get(base(molecule["pref_name"] or ""))
        if drug:
            parents.setdefault(drug, set()).add(parent)
    listed = {}
    for row in sorted(rows, key=lambda item: item["mec_id"]):
        if row["mechanism_of_action"]:
            effect = (row["mechanism_of_action"], row["target_chembl_id"])
            listed.setdefault(row["parent_molecule_chembl_id"], {}).setdefault(effect, row)
    result = {}
    for drug in sorted(parents):
        parent = min(parents[drug])
        if len(parents[drug]) != 1 or not known.get(parent, {}).get("pref_name"):
            continue
        result[drug] = {"molecule": parent, "name": known[parent]["pref_name"].lower(), "mechanisms": [
            {"id": row["mec_id"], "text": row["mechanism_of_action"], "action": row["action_type"],
             "target": row["target_chembl_id"]} for row in listed.get(parent, {}).values()]}
    return result


def write(path, head, drugs):
    body = ",\n".join(f"{json.dumps(drug)}:{json.dumps(item, ensure_ascii=False, separators=(',', ':'))}"
                      for drug, item in drugs.items())
    temp = path.with_suffix(".json.tmp")
    temp.write_text(json.dumps(head, ensure_ascii=False)[:-1] + ',\n"drugs":{\n' + body + "\n}}\n",
                    encoding="utf-8", newline="\n")
    os.replace(temp, path)


def raw_digest(folder, prefix):
    total = hashlib.sha256()
    for path in sorted(folder.glob(prefix + "-*.json")):
        total.update(path.read_bytes())
    return total.hexdigest()


def build_studies(folder, pack, out_path):
    """Rebuild the studies member from captured registry pages and write it to out_path."""
    captured = (folder / "captured.txt").read_text(encoding="utf-8")
    names = long_names(pack)
    processed = json.loads((folder / "ctgov-version.json").read_bytes())["dataTimestamp"][:10]
    studies = {study["protocolSection"]["identificationModule"]["nctId"]: study
               for group in FILTERS for page in pages(folder, f"ctgov-{group}") for study in page["studies"]}
    found = trials(studies.values(), names)
    write(out_path, {
        "schema": "mw-g3c-trials/1", "availableFrom": captured, "processed": processed, "keep": KEEP,
        "source": {"edition": f"Registry data processed {processed}", "sha256": raw_digest(folder, "ctgov"),
                   "issuer": "ClinicalTrials.gov, U.S. National Library of Medicine",
                   "license": "NLM terms, factual registry fields", "digestScope": "captured registry pages",
                   "termsUrl": "https://clinicaltrials.gov/terms-conditions", "retrievedAt": captured,
                   "coverageState": "CAPTURED-SCOPED"}}, found)
    return found, len(studies), processed


def build_mechanisms(folder, pack, out_path):
    captured = (folder / "captured.txt").read_text(encoding="utf-8")
    names = long_names(pack)
    acts = mechanisms([row for page in pages(folder, "chembl-molecule") for row in page["molecules"]],
                      [row for page in pages(folder, "chembl-mechanism") for row in page["mechanisms"]], names)
    write(out_path, {
        "schema": "mw-g3c-mechanisms/1", "availableFrom": captured,
        "source": {"edition": "ChEMBL 37", "sha256": raw_digest(folder, "chembl"), "issuer": "EMBL-EBI",
                   "license": "CC BY-SA 3.0", "digestScope": "captured API pages",
                   "termsUrl": "https://www.ebi.ac.uk/chembl/downloads",
                   "retrievedAt": captured, "coverageState": "CAPTURED-SCOPED"}}, acts)
    return acts


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folder", type=Path, help="Raw pages, outside Git")
    parser.add_argument("pack", type=Path)
    parser.add_argument("--capture", action="store_true", help="Fetch the pages that the folder does not hold")
    args = parser.parse_args()
    if args.capture:
        capture(args.folder)
    found, count, _ = build_studies(args.folder, args.pack, HERE / "trials-pack.json")
    acts = build_mechanisms(args.folder, args.pack, HERE / "mechanisms.json")
    print({"studies": count, "drugs with be": sum("be" in item for item in found.values()),
           "with phase3": sum("phase3" in item for item in found.values()), "with any study": len(found),
           "with molecule": len(acts), "with mechanism": sum(bool(item["mechanisms"]) for item in acts.values())})


if __name__ == "__main__":
    main()
