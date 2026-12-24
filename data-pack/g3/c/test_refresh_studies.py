"""Small invented captures only. No test touches the committed data or the network."""
import json
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

from build_replay import HERE
from refresh_studies import (ALLOWED_ROW_KEYS, MEMBER, apply_candidate, candidate, capture_complete,
                             check, counts, id_rows, prepare_work, privacy_ok, safety, work_allowed)

PROCESSED = "2026-12-20T08:00:00"


def study(number, title="Study", phases=(), start="2020-01", names=("Alfa",), sponsor="INDUSTRY"):
    return {"hasResults": False, "protocolSection": {
        "identificationModule": {"nctId": f"NCT{number:08}", "briefTitle": title},
        "designModule": {"studyType": "INTERVENTIONAL", "phases": list(phases)},
        "statusModule": {"startDateStruct": {"date": start}},
        "eligibilityModule": {"minimumAge": "18 Years"},
        "sponsorCollaboratorsModule": {"leadSponsor": {"name": "Sponsor name", "class": sponsor}},
        "armsInterventionsModule": {"interventions": [{"type": "DRUG", "name": name} for name in names]}}}


def make_pack(folder):
    folder.mkdir(parents=True)
    (folder / "names.json").write_text(json.dumps(
        {"rows": [{"key": "U:X1", "unii": "X1", "preferred_name": "Alfa", "synonyms": []}]}), encoding="utf-8")
    (folder / "roster.jsonl").write_text('{"key": "U:X1"}\n', encoding="utf-8")
    return folder


def make_capture(work, studies, processed=PROCESSED):
    """An invented completed capture: one be page, the version page and the captured mark."""
    work.mkdir(parents=True)
    (work / "ctgov-version.json").write_text(json.dumps({"dataTimestamp": processed}), encoding="utf-8")
    (work / "ctgov-be-000.json").write_text(json.dumps({"studies": studies}), encoding="utf-8")
    (work / "captured.txt").write_text("2026-12-24", encoding="utf-8")
    return work


def member(drugs):
    return {"schema": "mw-g3c-trials/1", "processed": "2026-11-25", "drugs": drugs}


def drug(studies, total=None):
    return {"be": {"total": total if total is not None else len(studies),
                   "studies": [{"id": nct, "start": "2024-01", "status": "RECRUITING"} for nct in studies]}}


class RefreshTests(unittest.TestCase):
    def setUp(self):
        self.folder = Path(tempfile.mkdtemp(prefix="g3c-refresh-test-"))
        self.addCleanup(lambda: __import__("shutil").rmtree(self.folder, ignore_errors=True))

    def test_the_same_capture_builds_identical_bytes(self):
        pack = make_pack(self.folder / "pack")
        capture = make_capture(self.folder / "work", [study(1, "Bioequivalence"), study(2, "Bioavailability")])
        data, body, _ = candidate(capture, pack)
        again = candidate(capture, pack)
        self.assertEqual(body, again[1])
        self.assertEqual(data["drugs"]["U:X1"]["be"]["total"], 2)
        self.assertEqual([row["id"] for row in data["drugs"]["U:X1"]["be"]["studies"]], ["NCT00000002", "NCT00000001"])
        self.assertTrue(capture_complete(capture))

    def test_a_partial_capture_is_not_complete(self):
        partial = self.folder / "partial"
        partial.mkdir()
        (partial / "ctgov-be-000.json").write_text("{}", encoding="utf-8")
        self.assertFalse(capture_complete(partial))
        self.assertEqual(prepare_work(partial), "resume")

    def test_a_junk_work_folder_is_refused(self):
        junk = self.folder / "junk"
        junk.mkdir()
        (junk / "notes.txt").write_text("not a capture", encoding="utf-8")
        with self.assertRaises(SystemExit) as raised:
            prepare_work(junk)
        self.assertEqual(raised.exception.code, 2)

    def test_a_big_drop_is_refused_until_it_is_allowed(self):
        old = member({"U:X1": drug(["NCT00000001", "NCT00000002"]), "U:X2": drug(["NCT00000003"])})
        new = member({"U:X1": drug(["NCT00000001"])})
        with self.assertRaises(SystemExit) as raised:
            safety(old, new, allow_drop=False)
        self.assertEqual(raised.exception.code, 2)
        safety(old, new, allow_drop=True)
        self.assertEqual(counts(old), (2, 3))
        self.assertEqual(counts(new), (1, 1))
        self.assertEqual(id_rows(old)["NCT00000003"], {"id": "NCT00000003", "start": "2024-01", "status": "RECRUITING"})

    def test_a_fewer_drugs_drop_is_refused(self):
        old = member({"U:X1": drug(["NCT00000001"]), "U:X2": drug(["NCT00000002"])})
        new = member({"U:X1": drug(["NCT00000001"])})
        with self.assertRaises(SystemExit):
            safety(old, new, allow_drop=False)

    def test_rows_hold_only_factual_fields(self):
        self.assertTrue(privacy_ok(member({"U:X1": drug(["NCT00000001"])})))
        bad = member({"U:X1": drug(["NCT00000001"])})
        bad["drugs"]["U:X1"]["be"]["studies"][0]["contact"] = "A Person"
        self.assertFalse(privacy_ok(bad))
        self.assertNotIn("contact", ALLOWED_ROW_KEYS)

    def test_apply_replaces_the_member_and_its_manifest_entry_only(self):
        pack = make_pack(self.folder / "pack")
        work = make_capture(self.folder / "work", [study(1, "Bioequivalence")])
        candidate(work, pack)
        target = self.folder / "repo" / MEMBER
        target.parent.mkdir()
        target.write_text('{"old": true}\n', encoding="utf-8")
        manifest = self.folder / "repo" / "manifest.json"
        manifest.write_text(json.dumps({"members": {
            MEMBER: {"sha256": "0" * 64, "size_bytes": 13},
            "other.json": {"sha256": "f" * 64, "size_bytes": 1}}}), encoding="utf-8")
        apply_candidate(work, target, manifest)
        self.assertEqual(json.loads(target.read_text(encoding="utf-8"))["drugs"]["U:X1"]["be"]["total"], 1)
        data = json.loads(manifest.read_text(encoding="utf-8"))
        import hashlib
        body = target.read_bytes()
        self.assertEqual(data["members"][MEMBER]["sha256"], hashlib.sha256(body).hexdigest())
        self.assertEqual(data["members"][MEMBER]["size_bytes"], len(body))
        self.assertEqual(data["members"]["other.json"], {"sha256": "f" * 64, "size_bytes": 1})
        self.assertFalse(list(target.parent.glob("*.tmp")))

    def test_apply_without_a_candidate_is_refused(self):
        empty = self.folder / "empty-work"
        empty.mkdir()
        with self.assertRaises(SystemExit):
            apply_candidate(empty, self.folder / "t.json", self.folder / "m.json")

    def test_a_work_folder_inside_the_repository_is_refused_outside_local_data(self):
        from refresh_studies import REPO
        self.assertTrue(work_allowed(REPO / "local-data" / "studies-refresh"))
        self.assertFalse(work_allowed(REPO / "data-pack" / "capture"))
        self.assertTrue(work_allowed(Path(tempfile.gettempdir()) / "capture"))

    def test_the_age_check_uses_the_processing_date(self):
        fresh = self.folder / "fresh.json"
        fresh.write_text(json.dumps({"processed": (date.today() - timedelta(days=5)).isoformat()}), encoding="utf-8")
        self.assertIsNone(check(fresh))
        stale = self.folder / "stale.json"
        stale.write_text(json.dumps({"processed": (date.today() - timedelta(days=45)).isoformat()}), encoding="utf-8")
        with self.assertRaises(SystemExit) as raised:
            check(stale)
        self.assertEqual(raised.exception.code, 1)
        broken = self.folder / "broken.json"
        broken.write_text(json.dumps({"processed": "soon"}), encoding="utf-8")
        with self.assertRaises(SystemExit):
            check(broken)

    def test_the_shipped_rights_file_tells_how_to_refresh(self):
        text = (HERE / "RIGHTS.md").read_text(encoding="utf-8")
        self.assertIn("## Refresh the studies", text)
        self.assertIn("refresh_studies.py", text)
        self.assertNotIn("\u2014", text.split("## Refresh the studies")[1])


if __name__ == "__main__":
    unittest.main()
