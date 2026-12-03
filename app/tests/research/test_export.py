"""Hand-checkable fixtures for the research export trust boundary."""
from copy import deepcopy
import importlib.util
import json
from pathlib import Path
import unittest

MODULE_PATH = Path(__file__).resolve().parents[3] / "data-pack/research/export.py"
SPEC = importlib.util.spec_from_file_location("research_export", MODULE_PATH)
EXPORT = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(EXPORT)

SOURCE = b'{"count":0,"raw":"FIXTURE_PRIVATE_VALUE","disposition":"UNKNOWN_STATE"}'
RECEIPT = b"# FIXTURE receipt\nReviewed fixture records.\n"
DAY = "2026-12-03"
RIGHTS = {
    "license": "Apache-2.0", "termsUrl": None, "attribution": "Market Window contributors",
    "transformation": "Fictional example", "redistribution": True, "commercialUse": True,
}


class EvidenceExportTests(unittest.TestCase):
    def setUp(self):
        self.config = {
            "edition": "FIXTURE", "asOf": DAY, "researchCommit": "1" * 40,
            "compatibleBaseDigests": ["2" * 64], "scopes": {"scope": {"id": "scope"}},
            "assets": {
                id: {"path": id, "role": role, "format": fmt, "sha256": EXPORT.sha256(content),
                     "summary": "Fictional asset", "edition": "FIXTURE", "issuer": "Project", "rights": RIGHTS}
                for id, role, fmt, content in (
                    ("source", "sources", "json", SOURCE), ("receipt", "receipts", "lines", RECEIPT)
                )
            },
            "groups": [{
                "defaults": {"sourceId": "source", "receiptId": "receipt", "scopeId": "scope",
                             "receiptLocator": "lines:1-2", "provenance": "observed"},
                "fields": [{"id": "fixture.zero", "selector": "json:/count", "type": "int"}],
            }],
        }
        self.inputs = {"source": SOURCE, "receipt": RECEIPT}

    def export(self):
        return EXPORT.project(self.config, Path("."), lambda _root, _rev, member: self.inputs.get(member))

    def one(self):
        members, pack, failures = self.export()
        return json.loads(members["fields.json"])["fields"][0], pack, failures

    def test_zero_and_deterministic_bytes(self):
        first = self.export()
        self.assertEqual(first, self.export())
        self.assertEqual(self.one()[0]["value"], 0)

    def test_changed_source_bytes_withhold_before_parsing(self):
        self.inputs["source"] = b"invalid JSON intentionally"
        row, _, failures = self.one()
        self.assertIsNone(row["value"])
        self.assertEqual(failures, {"source": "source-pin"})
        self.assertEqual(row["failure"], "source-pin")

    def test_changed_receipt_bytes_withhold_independently(self):
        self.inputs["receipt"] += b"\n"
        row, _, failures = self.one()
        self.assertIsNone(row["value"])
        self.assertEqual(failures, {"receipt": "receipt-pin"})
        self.assertEqual(row["failure"], "receipt-pin")

    def test_missing_receipt_locator_and_unknown_enum(self):
        state = self.config["groups"][0]["fields"][0]
        state.update(selector="json:/disposition", type="enum", allowed=["APPROVED"])
        self.assertEqual(self.one()[0]["failure"], "unsupported")
        state.update(receiptLocator="lines:50-51")
        self.assertEqual(self.one()[0]["failure"], "receipt-locator")

    def test_denied_synthetic_content_cannot_leave_exporter(self):
        state = self.config["groups"][0]["fields"][0]
        state.update(selector="json:/raw", type="enum", allowed=["FIXTURE_PRIVATE_VALUE"], synthetic=True, admission="denied")
        row, pack, _ = self.one()
        self.assertEqual(row["failure"], "denied")
        self.assertIsNone(row["value"])
        self.assertNotIn(b"FIXTURE_PRIVATE_VALUE", pack)

    def test_blocks_unapproved_licence(self):
        self.config = deepcopy(self.config)
        self.config["assets"]["source"]["rights"]["commercialUse"] = False
        with self.assertRaisesRegex(ValueError, "asset policy"):
            self.export()


if __name__ == "__main__":
    unittest.main(verbosity=2)
