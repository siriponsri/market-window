import json
import unittest

from build_replay import HERE
from science_pack import mechanisms, study_facts, study_group, study_name, trials

NAMES = {("alfa",): "A", ("beta",): "B"}


def study(number, title="Study", phases=(), start="2020-01", names=("Alfa",), sponsor="INDUSTRY", kind="INTERVENTIONAL"):
    return {"hasResults": False, "protocolSection": {
        "identificationModule": {"nctId": f"NCT{number:08}", "briefTitle": title},
        "designModule": {"studyType": kind, "phases": list(phases)},
        "statusModule": {"startDateStruct": {"date": start}} if start else {},
        "eligibilityModule": {"minimumAge": "18 Years", "maximumAge": "call the site"},
        "sponsorCollaboratorsModule": {"leadSponsor": {"name": "Sponsor name", "class": sponsor}},
        "armsInterventionsModule": {"interventions": [{"type": "DRUG", "name": name} for name in names]}}}


class SciencePackTests(unittest.TestCase):
    def test_intervention_names_reduce_to_one_ingredient(self):
        for name in ("Alfa 1 mg", "Alfa 250 mg capsule (Test)", "ALFA\u00ae Sodium Tablets 50 mg", "Alfa 100 mg/tablet"):
            self.assertEqual(study_name(name), ("alfa",), name)
        for name in ("Alfa/betamine", "Alfa + Betamine", "10 mg"):
            self.assertEqual(study_name(name), (), name)

    def test_groups_follow_the_title_and_phase(self):
        self.assertEqual(study_group(study(1, "Bioequivalence of alfa", ["PHASE3"])), "be")
        self.assertEqual(study_group(study(1, phases=["PHASE2", "PHASE3"])), "phase3")
        self.assertIsNone(study_group(study(1, phases=["PHASE1"])))
        self.assertIsNone(study_group(study(1, "Bioequivalence", kind="OBSERVATIONAL")))

    def test_facts_leave_out_free_text_and_individual_sponsors(self):
        facts = study_facts(study(1, "A title"))
        self.assertEqual((facts["sponsor"], facts["minAge"]), ("Sponsor name", "18 Years"))
        self.assertNotIn("maxAge", facts)
        self.assertNotIn("A title", json.dumps(facts))
        self.assertNotIn("sponsor", study_facts(study(1, sponsor="OTHER")))

    def test_latest_studies_are_kept_beside_the_full_count(self):
        rows = [study(n, "Bioavailability", start=f"20{n:02}-01") for n in range(10, 17)]
        rows += [study(30, "Bioavailability", start=None), study(31, "Bioavailability", names=("Alfa", "Alfa 5 mg", "Beta"))]
        found = trials(rows, NAMES)
        self.assertEqual(found["A"]["be"]["total"], 9)
        self.assertEqual([row["id"][-2:] for row in found["A"]["be"]["studies"]], ["31", "16", "15", "14", "13"])
        self.assertEqual(found["B"]["be"]["total"], 1)

    def test_a_drug_with_two_parents_is_dropped_and_effects_are_listed_once(self):
        def molecule(key, name, parent):
            return {"molecule_chembl_id": key, "pref_name": name, "molecule_hierarchy": {"parent_chembl_id": parent}}

        def effect(key, parent, text="Inhibitor"):
            return {"mec_id": key, "parent_molecule_chembl_id": parent, "mechanism_of_action": text,
                    "target_chembl_id": "T1", "action_type": "INHIBITOR"}
        molecules = [molecule("M1", "ALFA", "M1"), molecule("M2", "ALFA SODIUM", "M1"),
                     molecule("M3", "BETA", "M3"), molecule("M4", "BETA SODIUM", "M4")]
        found = mechanisms(molecules, [effect(2, "M1"), effect(1, "M1"), effect(3, "M1", None), effect(4, "M3")], NAMES)
        self.assertEqual(found, {"A": {"molecule": "M1", "name": "alfa", "mechanisms": [
            {"id": 1, "text": "Inhibitor", "action": "INHIBITOR", "target": "T1"}]}})

    def test_shipped_members_keep_their_limits(self):
        pack = json.loads((HERE / "trials-pack.json").read_text(encoding="utf-8"))
        for groups in pack["drugs"].values():
            for group, item in groups.items():
                self.assertEqual(len(item["studies"]), min(item["total"], pack["keep"][group]))
                for row in item["studies"]:
                    self.assertTrue("sponsor" not in row or row["sponsorClass"] in {"INDUSTRY", "NIH", "FED"})
                    self.assertFalse({"title", "outcomes"} & row.keys())
        acts = json.loads((HERE / "mechanisms.json").read_text(encoding="utf-8"))
        self.assertEqual(acts["source"]["license"], "CC BY-SA 3.0")


if __name__ == "__main__":
    unittest.main()
