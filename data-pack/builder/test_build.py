"""Offline tests for the Python reference builder."""

from pathlib import Path
import json
import runpy
from tempfile import TemporaryDirectory
import unittest


BUILDER = Path(__file__).with_name("build.py")
FIXTURE = BUILDER.parents[1] / "fixtures" / "replay-v1"
build = runpy.run_path(str(BUILDER))


class BuilderTests(unittest.TestCase):
    def test_wrong_zip_is_rejected_before_parsing(self):
        with TemporaryDirectory() as directory:
            archive = Path(directory) / "track-a-release.zip"
            archive.write_bytes(b"changed bytes")
            with self.assertRaisesRegex(ValueError, "Zenodo ZIP SHA-256 mismatch"):
                build["release_inputs"](archive)

    def test_tie_splits_capacity_and_keeps_display_order(self):
        rows = [
            {"key": "B", "native": 0.7, "queue_inclusion_probability": 0.5},
            {"key": "C", "native": 0.1, "queue_inclusion_probability": 0.0},
            {"key": "A", "native": 0.7, "queue_inclusion_probability": 0.5},
        ]
        self.assertEqual(build["ranked"](rows, 1), [
            {"drug_id": "A", "rank": 1, "inclusion_probability": 0.5},
            {"drug_id": "B", "rank": 1, "inclusion_probability": 0.5},
        ])
        rows[0]["queue_inclusion_probability"] = 1.0
        with self.assertRaisesRegex(ValueError, "Frozen queue weight mismatch"):
            build["ranked"](rows, 1)

    def test_fixture_reproduces_all_expected_bytes(self):
        with TemporaryDirectory() as directory:
            out = Path(directory) / "fixture"
            build["build_fixture"](out, "1.0.0")
            expected = {path.relative_to(FIXTURE): path.read_bytes()
                        for path in FIXTURE.rglob("*") if path.is_file()}
            self.assertEqual(expected, {path.relative_to(out): path.read_bytes()
                                        for path in out.rglob("*") if path.is_file()})
            self.assertNotIn(Path("default/reveal.json"), expected)
            for name, raw in expected.items():
                if name.parts[0] == "default":
                    self.assertNotIn(b"2014-02-19", raw)

    def test_historical_replay_reproduces_and_partitions_all_cases(self):
        with TemporaryDirectory() as directory:
            out = Path(directory) / "historical"
            build["build_replay"](out)
            expected = FIXTURE.with_name("historical-replay-v1")
            contents = {p.relative_to(out): p.read_bytes() for p in out.rglob("*") if p.is_file()}
            self.assertEqual(contents, {p.relative_to(expected): p.read_bytes()
                                       for p in expected.rglob("*") if p.is_file()})
            default = b"\n".join(raw for path, raw in contents.items() if path.parts[0] == "default")
            self.assertEqual(sum(path.parts[0] == "default" for path in contents), 5)
            for path, raw in contents.items():
                if path.parts[0] != "reveals":
                    continue
                value = json.loads(raw)
                for field in ("first_final_anda_date", "classification", "development_rank"):
                    self.assertNotIn(field.encode(), default)
                if value["first_final_anda_date"]:
                    self.assertNotIn(value["first_final_anda_date"].encode(), default)
                for row in value["sources"]:
                    source = row["source"]
                    for token in (source["sha256"], source["source_id"], source["canonical_url"],
                                  row["evidence"]["locator"]):
                        self.assertNotIn(token.encode(), default)

    def test_unii_zip_tamper_fails_before_parsing(self):
        with TemporaryDirectory() as directory:
            archive = Path(directory) / "UNIIs.zip"
            archive.write_bytes(b"changed bytes")
            with self.assertRaisesRegex(ValueError, "UNII ZIP SHA-256 mismatch"):
                build["unii_names"](archive, set(), "2026-11-29")


if __name__ == "__main__":
    unittest.main(verbosity=2)
