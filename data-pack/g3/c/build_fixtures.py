"""Generate the deterministic lane C fixtures and member pins."""
import argparse
from datetime import date
import json

from build_replay import HERE, digest, write_json


DRUG = "U:U188XYD42P"
ORIGINAL = "2026-11-29"
REVISED = "2026-11-30"
BASE_DIGESTS = [
    "001ad54e1b2395cf86223723e28cd5fb57a12d2539935e1ccf94b907de5064ec",
    "1d805449d78fb10eef478d269bd50ec0b5f73ef38f02df88fc769b11fc1f688a",
    "5fc86cbb59b3ad3c310ab31bba8d0979ef6bfdb9a6b8e516ddffbba7f1756ef7",
]
DISCLAIMER = "Decision support only. Qualified counsel determines freedom to operate."


def fictional_source(source_id, locator, payload, edition):
    serialized = json.dumps(payload, ensure_ascii=False, sort_keys=True).encode()
    return {
        "sourceId": source_id, "edition": f"fictional-{edition}", "sha256": digest(serialized),
        "digestScope": "canonical fictional fixture payload", "locator": locator, "synthetic": True,
    }


def scientific():
    rows = [
        {"id": "demo-assay-base", "kind": "assay", "moiety": "moxifloxacin",
         "identity": "moxifloxacin (base)", "moleculeId": "fictional-base", "parentMoleculeId": None,
         "target": "DNA gyrase", "targetId": "fictional-gyrase", "assayId": "fictional-assay-1",
         "standardType": "IC50", "assayUnit": "nM", "assayValue": None, "relation": None,
         "presentationId": None, "route": None, "strength": None},
        {"id": "demo-assay-salt", "kind": "assay", "moiety": "moxifloxacin",
         "identity": "moxifloxacin hydrochloride", "moleculeId": "fictional-salt",
         "parentMoleculeId": "fictional-base", "target": "DNA gyrase", "targetId": "fictional-gyrase",
         "assayId": "fictional-assay-2", "standardType": "IC50", "assayUnit": "nM",
         "assayValue": None, "relation": None, "presentationId": None, "route": None, "strength": None},
        {"id": "demo-tablet", "kind": "presentation", "moiety": "moxifloxacin",
         "identity": "moxifloxacin hydrochloride", "moleculeId": "fictional-salt",
         "form": "tablet", "route": "oral", "strength": "400 mg (base equivalent)"},
        {"id": "demo-eye-drops", "kind": "presentation", "moiety": "moxifloxacin",
         "identity": "moxifloxacin hydrochloride", "moleculeId": "fictional-salt",
         "form": "solution", "route": "ophthalmic", "strength": "0.5% (base equivalent)"},
        {"id": "demo-trial", "kind": "trial", "trialId": "fictional-trial-1",
         "moiety": "moxifloxacin", "identity": "moxifloxacin hydrochloride",
         "moleculeId": "fictional-salt", "presentationId": "demo-tablet", "form": "tablet",
         "route": "oral", "strength": "400 mg (base equivalent)",
         "design": "Randomized parallel assignment", "population": "Adults",
         "endpoint": "Time to predefined clinical response", "hasResults": False, "efficacyEstimate": None},
    ]
    sources = []
    for row in rows:
        row.update(drugId=DRUG, territory="GLOBAL", availableFrom=REVISED, synthetic=True)
        source = fictional_source(row["id"], f"scientific-fixture.json /rows/id={row['id']}", row, REVISED)
        row["sourceIds"] = [source["sourceId"]]
        sources.append(source)
    return {"edition": "scientific-fixture/1", "coverage": "fictional acceptance fixture",
            "rows": rows, "sources": sources}


def fto(patent):
    public = {source["sourceId"]: source for source in patent["sources"]}
    refs = [public[DRUG[2:] + "/" + suffix] for suffix in [
        "moxi-vigamox-order", "moxi-letter", "dip-U-U188XYD42P",
    ]]
    definition = [
        ("fictional-feature-a", "release coating", "2", "A tablet with a release coating.", None),
        ("fictional-feature-b", "tablet shape", "1", "A tablet having an oval shape.", None),
        ("fictional-parent-gap", "tablet core", "8", "The tablet of claim 7 having a layered core.", "7"),
    ]
    snapshots = []
    for date in [ORIGINAL, REVISED]:
        rows, sources = [], list(refs)
        for row_id, feature, number, span, parent in definition:
            changed = row_id == "fictional-feature-a" and date == REVISED
            dated = REVISED if changed else ORIGINAL
            status = "superseding comparison entry" if changed else "original comparison entry"
            payload = {"originalClaimNumber": number, "originalClaimSpan": span,
                       "parentClaimNumber": parent, "datedStatus": status, "statusDate": dated}
            source = fictional_source(row_id, f"fto-fixture.json /{dated}/{row_id}", payload, dated)
            sources.append(source)
            rows.append({
                "id": row_id, "kind": "claimReview", "availableFrom": ORIGINAL,
                "drugId": DRUG, "territory": "TH", "intendedAct": "manufacture",
                "route": "oral", "evidenceRoute": "oral", "form": "tablet", "feature": feature,
                "sourceIds": [source["sourceId"]], "parentAvailable": parent is None,
                "owner": "Patent analyst", "synthetic": True, **payload,
            })
        rows.extend([
            {"id": "ophthalmic-scope", "kind": "scopeCheck", "availableFrom": ORIGINAL,
             "drugId": DRUG, "territory": "TH", "intendedAct": "manufacture",
             "route": "oral", "form": "tablet", "evidenceRoute": "ophthalmic",
             "feature": "Avelox tablet", "sourceIds": [refs[0]["sourceId"], refs[1]["sourceId"]],
             "statusDate": "2014-02-18", "datedStatus": "application scope comparison",
             "originalClaimNumber": None, "originalClaimSpan": None, "parentClaimNumber": None,
             "parentAvailable": True, "owner": "Patent analyst", "synthetic": False},
            {"id": "unresolved-thai", "kind": "thaiReview", "availableFrom": ORIGINAL,
             "drugId": DRUG, "territory": "TH", "intendedAct": "manufacture",
             "route": "oral", "form": "tablet", "evidenceRoute": None, "feature": "Thai patent status",
             "sourceIds": [refs[2]["sourceId"]], "owner": "Patent analyst", "synthetic": False,
             "statusDate": "2026-11-28", "datedStatus": "unresolved",
             "originalClaimNumber": None, "originalClaimSpan": None, "parentClaimNumber": None,
             "parentAvailable": False},
        ])
        snapshots.append({"edition": f"fto-fixture/{len(snapshots) + 1}", "availableFrom": date,
                          "sources": sources, "rows": rows})
    return {"disclaimer": DISCLAIMER, "snapshots": snapshots}


def patent_versions():
    old = {"id": "fictional-timeline", "kind": "listedConstraintRevision", "drugId": DRUG,
           "territory": "US", "availableFrom": ORIGINAL, "listedDate": "2030-01-15",
           "dateRole": "listed date", "synthetic": True}
    updated = {**old, "availableFrom": REVISED, "listedDate": "2030-03-15"}
    snapshots = []
    for row in [old, updated]:
        date = row["availableFrom"]
        source = fictional_source(f"fictional-listing/{date}", f"patent-editions.json /{date}/listedDate", row, date)
        row["sourceIds"] = [source["sourceId"]]
        sources = [source]
        if snapshots:
            prior = snapshots[0]
            row["supersedes"] = {"edition": prior["edition"], "listedDate": old["listedDate"],
                                 "sourceId": prior["sources"][0]["sourceId"]}
            row["sourceIds"].append(prior["sources"][0]["sourceId"])
            sources.extend(prior["sources"])
        snapshots.append({"edition": f"patent-fixture/{len(snapshots) + 1}", "availableFrom": date,
                          "rows": [row], "sources": sources})
    return {"snapshots": snapshots}


FDA_POLICY = "https://www.fda.gov/about-fda/about-website/website-policies"
TRIAL_TERMS = "https://clinicaltrials.gov/terms-conditions"
SOURCE_RIGHTS = {
    "US FDA": ("FDA structured facts", FDA_POLICY),
    "US Food and Drug Administration": ("FDA structured facts", FDA_POLICY),
    "EMBL-EBI": ("CC BY-SA 3.0", "https://www.ebi.ac.uk/chembl/downloads"),
}


def enrich_sources(member, name):
    for evidence in member.get("snapshots", [member]):
        for ref in evidence["sources"]:
            if ref.get("synthetic"):
                rights = ("Apache-2.0", "https://www.apache.org/licenses/LICENSE-2.0")
                coverage = "NOT_RUN"
            else:
                rights = SOURCE_RIGHTS.get(ref.get("issuer"), (None, None))
                if name == "trials.json":
                    rights = ("NLM terms, factual registry fields", TRIAL_TERMS)
                elif name == "patent-bq.json":
                    rights = ("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/")
                coverage = "SOURCE-UNAVAILABLE" if "blocked:" in ref["locator"] else "CAPTURED-SCOPED"
            ref.update(license=rights[0], termsUrl=rights[1], coverageState=coverage)


def trial_coverage(trials, as_of):
    return {
        "asOf": trials["availableFrom"] if trials else as_of,
        "issuer": "National Library of Medicine, ClinicalTrials.gov",
        "coverageState": "CAPTURED-SCOPED" if trials else "PENDING-EVENING",
        "termsUrl": TRIAL_TERMS,
    }


def read_member(name):
    return json.loads((HERE / name).read_bytes())


def manifest(revision, as_of):
    # Admit only named members. Tool outputs and raw responses stay outside the sidecar.
    files = ["patent.json", "patent-editions.json", "fto-fixture.json", "scientific-fixture.json"]
    files += [name for name in ["chembl.json", "trials.json", "orange-book.json", "patent-bq.json", "fto.json",
                              "us-listings.json", "trials-pack.json", "mechanisms.json"]
              if (HERE / name).is_file()]
    members = {}
    for name in files:
        body = (HERE / name).read_bytes()
        members[name] = {"sha256": digest(body), "size_bytes": len(body)}
    write_json(HERE / "manifest.json", {
        "version": "mw-g3/1.0.0", "lane": "c", "edition": f"mw-g3-c/{revision}", "asOf": as_of,
        "compatibleBaseDigests": BASE_DIGESTS,
        "rights": {"redistribution": True, "commercialUse": True, "license": "mixed; see RIGHTS.md",
                   "attribution": "Market Window, FDA, Google Patents, source-specific notices"},
        "members": members,
    })


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--revision", type=int, default=3, help="Positive sidecar edition sequence")
    parser.add_argument("--as-of", type=date.fromisoformat, default=date.fromisoformat(REVISED))
    args = parser.parse_args()
    if args.revision < 1 or args.as_of < date.fromisoformat(REVISED):
        parser.error("Invalid sidecar revision or assembly date")
    as_of = args.as_of.isoformat()
    patent = read_member("patent.json")
    members = {
        "patent.json": patent, "scientific-fixture.json": scientific(),
        "fto-fixture.json": fto(patent), "patent-editions.json": patent_versions(),
    }
    for name in ["chembl.json", "trials.json", "orange-book.json", "patent-bq.json"]:
        if (HERE / name).is_file():
            members[name] = read_member(name)
    if args.revision >= 3:
        members["scientific-fixture.json"]["memberCoverage"] = {
            "trials.json": trial_coverage(members.get("trials.json"), as_of),
        }
        for name, member in members.items():
            enrich_sources(member, name)
    for name, member in members.items():
        write_json(HERE / name, member)
    manifest(args.revision, as_of)


if __name__ == "__main__":
    main()
