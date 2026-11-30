"""Admit a bounded ChEMBL 37 extract from the verified official archive mirror."""
import argparse
from contextlib import closing
from datetime import UTC, datetime
import hashlib
import json
from pathlib import Path, PurePosixPath
import shutil
import sqlite3
import tarfile

from build_replay import HERE, digest, write_json

ROOT = HERE.parents[2]
RAW = ROOT / "local-data/g3c/chembl37"
EXPECTED_SHA = "33c203740555f96067710cdfc1c3c55d890660e5908ec5cbf5817492c290d281"
ARCHIVE_SIZE = 5_764_252_857
DB_SIZE = 30_480_314_368
MIN_FREE = 35 * 1024**3
DRUG = "U:U188XYD42P"
API_BASE = "https://www.ebi.ac.uk/chembl/explore/compound/"

MOLECULES = """
WITH named AS (
    SELECT m.molregno, m.chembl_id, h.parent_molregno, m.pref_name
    FROM molecule_dictionary m
    JOIN molecule_hierarchy h ON h.molregno = m.molregno
    WHERE UPPER(m.pref_name) = ?
    UNION
    SELECT m.molregno, m.chembl_id, h.parent_molregno, m.pref_name
    FROM molecule_synonyms s
    JOIN molecule_dictionary m ON m.molregno = s.molregno
    JOIN molecule_hierarchy h ON h.molregno = m.molregno
    WHERE UPPER(s.synonyms) = ?
)
SELECT child.molregno, child.chembl_id, child.parent_molregno, parent.chembl_id AS parent_id
FROM named child JOIN molecule_dictionary parent ON parent.molregno = child.parent_molregno
WHERE (child.molregno = child.parent_molregno) = ?
ORDER BY child.molregno LIMIT 2
""".strip()

ACTIVITIES = """
WITH bounded AS (
    SELECT activity_id, assay_id, doc_id, standard_type, standard_value, standard_relation, standard_units
    FROM activities
    WHERE molregno = ?
    ORDER BY activity_id
    LIMIT 100
)
SELECT a.activity_id, s.chembl_id AS assay_id, s.assay_type, d.chembl_id AS document_id,
       t.pref_name AS target, t.chembl_id AS target_id,
       a.standard_type, a.standard_value, a.standard_relation, a.standard_units
FROM bounded a
LEFT JOIN assays s ON s.assay_id = a.assay_id
LEFT JOIN target_dictionary t ON t.tid = s.tid
LEFT JOIN docs d ON d.doc_id = a.doc_id
ORDER BY a.activity_id
""".strip()


def run_sql(db, statement, parameters, runs):
    rows = db.execute(statement, parameters).fetchall()
    runs.append({"sha256": digest(statement.encode()),
                 "parametersSha256": digest(json.dumps(parameters, separators=(",", ":")).encode()),
                 "parameters": parameters, "rows": len(rows)})
    return rows


def project(db, available, member_name, archive_size):
    db.row_factory = sqlite3.Row
    runs, rows, sources, coverage = [], [], [], []
    selected = []
    for form, name, is_base in [("base", "MOXIFLOXACIN", 1), ("hydrochloride", "MOXIFLOXACIN HYDROCHLORIDE", 0)]:
        match = run_sql(db, MOLECULES, (name, name, is_base), runs)
        if len(match) != 1:
            raise ValueError(f"Expected one {form} record, found {len(match)}")
        selected.append((form, name, match[0]))
    if selected[0][2]["molregno"] != selected[1][2]["parent_molregno"]:
        raise ValueError("The salt does not point to the selected base moiety")

    def source(source_id, url, locator):
        sources.append({
            "sourceId": source_id, "edition": "ChEMBL 37", "sha256": EXPECTED_SHA,
            "locator": member_name + " / " + locator, "url": url,
            "digestScope": "official ChEMBL 37 archive", "issuer": "EMBL-EBI",
        })

    for form, name, molecule in selected:
        molecule_id = molecule["chembl_id"]
        molregno = molecule["molregno"]
        source_id = f"chembl37/{molecule_id}"
        source(source_id, API_BASE + molecule_id, f"molecule_dictionary and molecule_hierarchy molregno={molregno}")
        record = {
            "id": source_id, "kind": "molecule", "drugId": DRUG,
            "territory": "GLOBAL", "availableFrom": available,
            "identity": name.lower(), "moiety": "moxifloxacin", "moleculeId": molecule_id,
            "moleculeForm": form, "parentMoleculeId": None if form == "base" else molecule["parent_id"],
            "sourceIds": [source_id], "synthetic": False,
        }
        rows.append(record)
        activities = run_sql(db, ACTIVITIES, (molregno,), runs)
        activity_fields = {
            "assay_id": "assayId", "assay_type": "assayType", "document_id": "documentId",
            "target": "target", "target_id": "targetId", "standard_type": "standardType",
            "standard_value": "assayValue", "standard_relation": "relation", "standard_units": "assayUnit",
        }
        for activity in activities:
            activity_id = activity["activity_id"]
            ref = f"chembl37/activity/{activity_id}"
            source(ref, f"https://www.ebi.ac.uk/chembl/api/data/activity/{activity_id}.json",
                   f"activities/activity_id={activity_id}; assays and target_dictionary by foreign key")
            rows.append({
                **record, "id": ref, "kind": "assay", "activityId": activity_id,
                **{output: activity[field] for field, output in activity_fields.items()},
                "sourceIds": [source_id, ref], "route": None, "strength": None, "presentationId": None,
            })
        coverage.append({"moleculeId": molecule_id, "admittedActivities": len(activities),
                         "limit": 100, "order": "activity_id ascending"})
    return {
        "edition": "ChEMBL 37", "license": "CC BY-SA 3.0", "attribution": "ChEMBL, EMBL-EBI",
        "termsUrl": "https://www.ebi.ac.uk/chembl/downloads", "availableFrom": available,
        "archive": {"sha256": EXPECTED_SHA, "bytes": archive_size, "member": member_name,
                    "class": "local mirror of the official ChEMBL 37 release"},
        "coverage": coverage, "queries": runs, "rows": rows, "sources": sources,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    args = parser.parse_args()
    archive_size = args.archive.stat().st_size
    with args.archive.open("rb") as handle:
        actual = hashlib.file_digest(handle, "sha256").hexdigest()
        print(f"archive_bytes={archive_size} sha256={actual}", flush=True)
        if actual != EXPECTED_SHA or archive_size != ARCHIVE_SIZE:
            raise ValueError("ChEMBL release archive pin mismatch")
        handle.seek(0)
        RAW.mkdir(parents=True, exist_ok=True)
        db_path = RAW / "chembl_37.db"
        if db_path.resolve().parent != RAW.resolve():
            raise ValueError("Unexpected database output path")
        if db_path.exists():
            raise FileExistsError("A previous extraction exists")
        with tarfile.open(fileobj=handle, mode="r|gz", bufsize=1024**2) as archive:
            for member in archive:
                if PurePosixPath(member.name).name == "chembl_37.db":
                    break
            else:
                raise ValueError("Expected SQLite member missing")
            if not member.isfile() or member.size != DB_SIZE:
                raise ValueError("Unexpected SQLite member type or size")
            before = shutil.disk_usage(RAW).free
            print(f"sqlite_bytes={member.size} free_before_extract={before} minimum={MIN_FREE}", flush=True)
            if before < MIN_FREE:
                raise OSError("Insufficient free space for approved extraction")
            created = False
            try:
                with db_path.open("xb") as output:
                    created = True
                    with archive.extractfile(member) as source:
                        shutil.copyfileobj(source, output, length=1024**2)
                if db_path.stat().st_size != DB_SIZE:
                    raise ValueError("Extracted SQLite member has unexpected size")
                print("sqlite_extract=PASS", flush=True)
                uri = db_path.as_uri() + "?mode=ro&immutable=1"
                with closing(sqlite3.connect(uri, uri=True)) as db:
                    candidate = project(db, datetime.now(UTC).date().isoformat(), member.name, archive_size)
                write_json(HERE / "chembl.json", candidate)
                print(json.dumps({"molecules": candidate["coverage"], "rows": len(candidate["rows"]),
                                  "queries": candidate["queries"]}), flush=True)
            finally:
                if created:
                    db_path.unlink()
                after = shutil.disk_usage(RAW).free
                print(f"sqlite_deleted={created and not db_path.exists()} free_after={after}", flush=True)


if __name__ == "__main__":
    main()
