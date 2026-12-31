import hashlib
from importlib.metadata import PackageNotFoundError, version
import json
import sqlite3
import unittest
from unittest.mock import patch

import acquire_science
import bigquery_patents
import extract_chembl37
from build_fixtures import trial_coverage
from build_replay import HERE, PINS
from import_orange_book import project


class OfflineInputs(unittest.TestCase):
    def test_lane_members_are_pinned(self):
        manifest = json.loads((HERE / "manifest.json").read_bytes())
        for name, expected in manifest["members"].items():
            body = (HERE / name).read_bytes()
            self.assertEqual(len(body), expected["size_bytes"])
            self.assertEqual(hashlib.sha256(body).hexdigest(), expected["sha256"])
            member = json.loads(body)
            for evidence in member.get("snapshots", [member]):
                for ref in evidence.get("sources") or [evidence["source"]]:
                    self.assertIn("license", ref)
                    self.assertIn("termsUrl", ref)
                    self.assertIn(ref["coverageState"],
                                  {"CAPTURED-SCOPED", "PENDING-EVENING", "NOT_RUN", "SOURCE-UNAVAILABLE"})

    def test_trial_coverage_tracks_admission_even_when_no_rows_match(self):
        self.assertEqual(trial_coverage(None, "2026-11-30")["coverageState"], "PENDING-EVENING")
        capture = {"availableFrom": "2026-12-01", "rows": []}
        covered = trial_coverage(capture, "2026-12-02")
        self.assertEqual((covered["coverageState"], covered["asOf"]), ("CAPTURED-SCOPED", "2026-12-01"))

    def test_replay_preserves_exact_members_and_national_unknowns(self):
        pack = json.loads((HERE / "patent.json").read_bytes())
        self.assertEqual({row["drugId"] for row in pack["rows"]}, {"U:" + key for key in PINS})
        grants = [row for row in pack["rows"] if row["kind"] == "usGrant"]
        self.assertEqual(len({row["publicationNumber"] for row in grants}), 17)
        lookups = {row["id"]: row for row in pack["rows"] if row["kind"] == "thaiLookup"}
        self.assertEqual(len(lookups), 6)
        for grant in grants:
            self.assertIn(grant["kindCode"], {"A", "B1", "B2"})
            self.assertTrue(grant["family"]["priorityLinks"])
            self.assertTrue(grant["listedConstraints"])
            lookup = lookups[grant["family"]["thaiLookupId"]]
            self.assertIsNone(lookup["publicationNumber"])
            self.assertEqual((lookup["patentStatus"], lookup["registrationStatus"]),
                             ("unresolved", "unresolved"))

    def test_orange_book_import_requires_exact_pin_and_key(self):
        source = {
            "edition": "test", "issuer": "FDA", "sha256": "a" * 64, "url": "https://www.fda.gov/",
            "capturedAt": "2026-11-29T00:00:00Z", "availableOn": "2026-11-29",
        }
        product = {"drugId": "U:U188XYD42P", "Ingredient": "EXAMPLE", "DF;Route": "TABLET;ORAL",
                   "Strength": "1 MG", "Trade_Name": "EXAMPLE", "Approval_Date": "Jan 1, 2002",
                   "locator": "products.txt line 42"}
        key = "A:012345:001"
        payload = {"schema": "mw-orange-book-slice/1", "territory": "US", "source": source,
                   "products": {key: [product]}, "patents": {}, "exclusivities": {}}
        body = json.dumps(payload).encode()
        with self.assertRaises(ValueError):
            project(body, "b" * 64)
        result = project(body, hashlib.sha256(body).hexdigest())
        self.assertEqual(result["rows"][0]["productKey"], key)
        self.assertEqual(result["rows"][0]["territory"], "US")
        self.assertEqual(result["sources"][0]["locator"], product["locator"])


class ScienceProjection(unittest.TestCase):
    def test_trial_metadata_excludes_individual_narrative_and_unconfirmed_route(self):
        study = {"hasResults": False, "protocolSection": {
            "identificationModule": {"nctId": "NCT00000001"},
            "armsInterventionsModule": {"interventions": [{"type": "DRUG", "name": "Moxifloxacin"}]},
            "outcomesModule": {"primaryOutcomes": [
                {"measure": "PRIVATE_TEST_SENTINEL narrative", "timeFrame": "Week 2"}]},
            "sponsorCollaboratorsModule": {"leadSponsor": {"class": "INDIV", "name": "PRIVATE_TEST_SENTINEL"}},
            "eligibilityModule": {"minimumAge": "18 Years", "sex": "ALL"},
            "designModule": {"studyType": "INTERVENTIONAL", "designInfo": {"allocation": "RANDOMIZED"}},
        }}
        row, ref = acquire_science.trial_row(study, "fixture", {"sha256": "a" * 64,
            "url": "https://clinicaltrials.gov/api/v2/studies", "capturedAt": "2026-11-30"}, {})
        self.assertFalse(row["hasResults"])
        self.assertIsNone(row["efficacyEstimate"])
        self.assertIsNone(row["route"])
        self.assertIsNone(row["sponsor"])
        self.assertEqual(row["endpoints"][0]["timeFrame"], "Week 2")
        self.assertEqual(row["population"]["minAge"], "18 Years")
        self.assertEqual(row["design"]["allocation"], "RANDOMIZED")
        self.assertNotIn("PRIVATE_TEST_SENTINEL", json.dumps(row))
        self.assertTrue(ref["url"].endswith("NCT00000001"))


class ChemblOfflineProjection(unittest.TestCase):
    def test_parent_join_and_bounded_activity_order(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.executescript("""
            CREATE TABLE molecule_dictionary (molregno INTEGER, chembl_id TEXT, pref_name TEXT);
            CREATE TABLE molecule_hierarchy (molregno INTEGER, parent_molregno INTEGER);
            CREATE TABLE molecule_synonyms (molregno INTEGER, synonyms TEXT);
            CREATE TABLE activities (activity_id INTEGER, molregno INTEGER, assay_id INTEGER, doc_id INTEGER,
                                     standard_type TEXT, standard_value REAL, standard_relation TEXT, standard_units TEXT);
            CREATE TABLE assays (assay_id INTEGER, chembl_id TEXT, tid INTEGER, assay_type TEXT);
            CREATE TABLE target_dictionary (tid INTEGER, pref_name TEXT, chembl_id TEXT);
            CREATE TABLE docs (doc_id INTEGER, chembl_id TEXT);
            INSERT INTO molecule_dictionary VALUES (17, 'CHEMBL17', 'MOXIFLOXACIN'),
                (19, 'CHEMBL19', NULL);
            INSERT INTO molecule_hierarchy VALUES (17, 17), (19, 17);
            INSERT INTO molecule_synonyms VALUES (19, 'Moxifloxacin Hydrochloride');
            INSERT INTO assays VALUES (1, 'CHEMBL20', 3, 'B');
            INSERT INTO target_dictionary VALUES (3, 'Fixture target', 'CHEMBL21');
            INSERT INTO docs VALUES (2, 'CHEMBL22');
        """)
        db.executemany("INSERT INTO activities VALUES (?, 17, 1, 2, 'IC50', 25.0, '<', 'nM')",
                       ((number,) for number in range(105, 0, -1)))
        result = extract_chembl37.project(db, "2026-11-30", "test/chembl_37.db", 0)
        self.assertEqual([item["admittedActivities"] for item in result["coverage"]], [100, 0])
        base, first, last, salt = [result["rows"][i] for i in (0, 1, 100, 101)]
        self.assertEqual(salt["parentMoleculeId"], base["moleculeId"])
        self.assertEqual((first["activityId"], last["activityId"]), (1, 100))
        self.assertEqual((first["assayId"], first["targetId"], first["documentId"]),
                         ("CHEMBL20", "CHEMBL21", "CHEMBL22"))
        self.assertEqual((first["standardType"], first["relation"], first["assayUnit"]),
                         ("IC50", "<", "nM"))
        self.assertIsNone(first["presentationId"])


def has_bigquery_sdk():
    try:
        version("google-cloud-bigquery")
    except PackageNotFoundError:
        return False
    return True


@unittest.skipUnless(has_bigquery_sdk(), "google-cloud-bigquery is not installed. Use the provider venv.")
class QueryRecipe(unittest.TestCase):
    def setUp(self):
        self.meta = {"timePartitioning": None, "rangePartitioning": None, "schema": [
            {"name": name, "type": "INTEGER" if name == "priority_date" else "STRING"}
            for name in ("publication_number", "kind_code", "family_id", "country_code", "priority_date")
        ]}

    def test_exact_unpartitioned_bindings_and_three_projections(self):
        q0, p0 = bigquery_patents.statements(self.meta, [], [], "Q0")
        q1, p1 = bigquery_patents.statements(self.meta, ["US-1234567-A"], [], "Q1")
        q2, p2 = bigquery_patents.statements(self.meta, [], ["12345"], "Q2")
        self.assertIn("TABLESAMPLE SYSTEM (0.01 PERCENT)", q0)
        self.assertFalse(p0)
        self.assertIn("UNNEST(@us_grants)", q1)
        self.assertNotIn("US-1234567-A", q1)
        self.assertEqual(p1[0].values, ["US-1234567-A"])
        self.assertIn("('US','WO','TH')", q2)
        self.assertEqual(p2[0].values, ["12345"])
        self.assertNotIn("claim", q2)

    def test_ingestion_time_uses_native_constant_range(self):
        self.meta["timePartitioning"] = {"type": "DAY", "field": None}
        sql, parameters = bigquery_patents.statements(self.meta, [], [], "Q0")
        self.assertIn("PARTITIONTIME", sql)
        self.assertIn(">= @range_start", sql)
        self.assertEqual(parameters[0].type_, "TIMESTAMP")

    def test_dry_run_rejects_unknown_and_cap_boundary(self):
        with patch.object(bigquery_patents, "write_json"), patch.object(bigquery_patents, "retry_read") as run:
            sql, parameters = bigquery_patents.statements(self.meta, [], [], "Q0")
            for estimate, status in [(None, "REJECTED"), (10_000_000_000, "REJECTED"),
                                     (9_999_999_999, "PASS")]:
                run.return_value.total_bytes_processed = estimate
                result = bigquery_patents.dry_run(None, "Q0", sql, parameters, self.meta, [])
                self.assertEqual(result["status"], status)
                self.assertFalse(result["cacheEnabled"])
                self.assertEqual(len(result["sqlSha256"]), 64)


if __name__ == "__main__":
    unittest.main()
