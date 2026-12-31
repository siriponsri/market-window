"""Refresh the committed studies member of lane C from a fresh registry capture.

One safe command for the maintainer. Without --apply it captures the registry into a
work folder outside Git, rebuilds the candidate study file there and compares it with
the committed data-pack/g3/c/trials-pack.json. The repository is not touched.
Mechanisms (ChEMBL) stay out of scope. With --apply the checked candidate replaces the
committed file through a temporary file and an atomic replace, and the manifest entry
of that file alone is updated.

Refusals (always a non-zero exit and an unchanged repository):
- a partial capture, or a capture whose folder holds nothing of the registry;
- a work folder that is not empty at the start, unless it is a capture being resumed;
- a work folder inside the repository, except in the ignored `local-data/` folder;
- a drop of more than 10 percent in studies or drugs, unless --allow-drop is given;
- candidate bytes that differ between two builds of the same capture;
- a candidate row that holds anything beyond the admitted factual fields.

`--check` prints the age in days of the committed study data and exits 1 when it is
older than 30 days. It uses no network.
"""
import argparse
import hashlib
import json
import os
import shutil
import sys
from datetime import date, datetime
from pathlib import Path

import science_pack

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
MEMBER = "trials-pack.json"
COMMITTED = HERE / MEMBER
MANIFEST = HERE / "manifest.json"
CANDIDATE = "trials-pack.json"
CAPTURED = "captured.txt"
AGE_LIMIT = 30
DROP_LIMIT = 0.9
ALLOWED_ROW_KEYS = frozenset({
    "id", "start", "updated", "status", "phase", "allocation", "model", "masking",
    "enrollment", "minAge", "maxAge", "sex", "healthy", "results", "conditions",
    "sponsorClass", "sponsor"})


def refuse(message):
    print(f"REFUSED: {message}", file=sys.stderr)
    raise SystemExit(2)


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def counts(data):
    drugs = len(data["drugs"])
    studies = sum(len(item["studies"]) for groups in data["drugs"].values() for item in groups.values())
    return drugs, studies


def id_rows(data):
    return {row["id"]: row for groups in data["drugs"].values() for item in groups.values() for row in item["studies"]}


def privacy_ok(data):
    return all(set(row) <= ALLOWED_ROW_KEYS
               for groups in data["drugs"].values() for item in groups.values() for row in item["studies"])


def capture_complete(work):
    return ((work / CAPTURED).is_file() and (work / "ctgov-version.json").is_file()
            and any(work.glob("ctgov-be-000.json")))


def candidate(work, pack):
    """Build the candidate in the work folder and return (data, bytes, processed date)."""
    out = work / CANDIDATE
    science_pack.build_studies(work, pack, out)
    science_pack.build_studies(work, pack, work / (CANDIDATE + ".again"))
    body = out.read_bytes()
    if body != (work / (CANDIDATE + ".again")).read_bytes():
        refuse("two builds of the same capture produced different bytes")
    return load(out), body, load(out)["processed"]


def check(path):
    """Print the age of the committed study data; exit 1 when it is older than the limit."""
    try:
        processed = load(path)["processed"]
        processed_date = date.fromisoformat(processed)
    except (ValueError, KeyError, TypeError):
        refuse(f"the committed member holds no registry processing date: {path}")
    age = (date.today() - processed_date).days
    print({"file": str(path), "processed": processed, "ageDays": age, "limit": AGE_LIMIT})
    if age > AGE_LIMIT:
        print(f"STALE: the committed study data is {age} days old. Refresh it.", file=sys.stderr)
        raise SystemExit(1)


def report(old, new, size):
    old_rows, new_rows = id_rows(old), id_rows(new)
    new_ids = sorted(set(new_rows) - set(old_rows))
    removed = sorted(set(old_rows) - set(new_rows))
    changed = sorted(key for key in set(old_rows) & set(new_rows) if old_rows[key] != new_rows[key])
    old_drugs, old_studies = counts(old)
    new_drugs, new_studies = counts(new)
    print({"registry processed": [old["processed"], new["processed"]],
           "drugs with studies": [old_drugs, new_drugs],
           "studies listed": [old_studies, new_studies],
           "new study ids": [len(new_ids), new_ids[:10]],
           "removed study ids": [len(removed), removed[:10]],
           "changed study ids": [len(changed), changed[:10]],
           "file size": {"committed": COMMITTED.stat().st_size, "candidate": size}})


def safety(old, new, allow_drop):
    if not privacy_ok(new):
        refuse("the candidate holds a field that is not an admitted factual registry field")
    old_drugs, old_studies = counts(old)
    new_drugs, new_studies = counts(new)
    if new_studies < old_studies * DROP_LIMIT or new_drugs < old_drugs * DROP_LIMIT:
        message = (f"the capture lists fewer studies or drugs: {old_studies} -> {new_studies} studies, "
                   f"{old_drugs} -> {new_drugs} drugs. Use --allow-drop when the drop is real.")
        if not allow_drop:
            refuse(message)
        print(f"ALLOWED DROP: {message}")
    if new["processed"] < old["processed"]:
        refuse(f"the new capture is older ({new['processed']}) than the committed data ({old['processed']})")


def apply_candidate(work, target=COMMITTED, manifest=MANIFEST):
    """Replace the committed member with the checked candidate through an atomic replace."""
    source = work / CANDIDATE
    if not source.is_file():
        refuse(f"the work folder holds no completed candidate: {source}")
    body = source.read_bytes()
    temp = target.with_suffix(".json.tmp")
    temp.write_bytes(body)
    os.replace(temp, target)
    data = load(manifest)
    if isinstance(data.get("members", {}).get(MEMBER), dict) and "sha256" in data["members"][MEMBER]:
        entry = data["members"][MEMBER]
        entry["sha256"] = hashlib.sha256(body).hexdigest()
        entry["size_bytes"] = len(body)
        temp = manifest.with_suffix(".json.tmp")
        temp.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8", newline="\n")
        os.replace(temp, manifest)
    print({"applied": str(target), "sha256": hashlib.sha256(body).hexdigest(), "size": len(body)})

    def display(path):
        try:
            return str(path.relative_to(REPO))
        except ValueError:
            return str(path)

    print("Remaining manual steps:")
    print(f"1. py -3.12 -B local-data/pin.py   (rebuilds the g3 pin chain after {manifest.name} changed)")
    print(f"2. git add {display(target)} {display(manifest)}")
    print("3. py -3.12 -B -m pytest -q data-pack/g3/c")
    print("4. Run the release build as usual.")


def prepare_work(work):
    """Check the work folder before any capture and return "complete", "resume" or "fresh"."""
    if work.exists() and any(work.iterdir()):
        if capture_complete(work):
            print({"capture": "the capture is already complete", "folder": str(work)})
            return "complete"
        if any(work.glob("ctgov-*.json")):
            print({"capture": "resuming", "folder": str(work)})
            return "resume"
        refuse(f"the work folder is not empty and holds no capture: {work}")
    return "fresh"


def work_allowed(work):
    """Only a folder outside the repository, or one in the ignored local-data folder, may hold a capture."""
    if REPO in work.parents:
        return work.relative_to(REPO).parts[:1] == ("local-data",)
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--work", type=Path, help="New empty folder outside Git for the capture")
    parser.add_argument("--pack", type=Path, help="The pack folder")
    parser.add_argument("--apply", action="store_true", help="Replace the committed member with the checked candidate")
    parser.add_argument("--allow-drop", action="store_true", help="Accept a drop of more than 10 percent")
    parser.add_argument("--check", action="store_true", help="Print the age of the committed data; no network")
    args = parser.parse_args()
    if args.check:
        check(COMMITTED)
        return
    if not args.work or not args.pack:
        refuse("give --work and --pack, or use --check")
    work, pack = args.work.resolve(), args.pack.resolve()
    if not pack.is_dir():
        refuse(f"no pack folder: {pack}")
    if not work_allowed(work):
        refuse(f"the work folder must stay outside Git, or in the ignored local-data folder: {work}")
    committed = load(COMMITTED)
    if prepare_work(work) in ("fresh", "resume"):
        try:
            science_pack.capture(work, chembl=False)
        except (ValueError, OSError) as error:
            shutil.rmtree(work, ignore_errors=True)
            refuse(f"the capture failed and the work folder was removed: {error}")
    if not capture_complete(work):
        refuse(f"the capture is incomplete: {work}")
    new, body, _ = candidate(work, pack)
    report(committed, new, len(body))
    safety(committed, new, args.allow_drop)
    if args.apply:
        apply_candidate(work)


if __name__ == "__main__":
    main()
