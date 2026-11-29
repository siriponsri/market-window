"""Check the standalone G3 Thai dataset contract with Python's standard library."""
import io
import json
from pathlib import Path
import re
import runpy
import unittest

PACK = Path(__file__).resolve().parent
RECIPES = PACK / "recipes"
FIXTURES = PACK / "fixtures"
ROOT = PACK.parents[1]
shared = runpy.run_path(str(RECIPES / "build_reference.py"))
project = runpy.run_path(str(RECIPES / "project.py"))


def records(name):
    return shared["json_read"](FIXTURES / (name + ".json"))["records"]


class ThaiPackTests(unittest.TestCase):
    def test_fixture_manifest_and_synthetic_flags(self):
        def check(value):
            if isinstance(value, dict):
                self.assertIs(value.get("synthetic"), True)
                for child in value.values():
                    check(child)
            elif isinstance(value, list):
                for child in value:
                    check(child)

        manifest = shared["json_read"](FIXTURES / "manifest.json")
        check(manifest)
        # Synthetic fixture manifest pins the exact checked-in bytes.
        files = {file.name for file in FIXTURES.glob("*.json")} - {"manifest.json"}
        self.assertEqual(files, {entry["path"] for entry in manifest["entries"]})
        for entry in manifest["entries"]:
            path = FIXTURES / entry["path"]
            check(shared["json_read"](path))
            self.assertEqual(shared["seal"](path), {k: entry[k] for k in ("sha256", "size_bytes")})

    def test_company_portfolios_and_prd_arithmetic(self):
        companies = {row["id"]: row for row in records("companies")}
        products = {row["id"]: row for row in records("portfolios")}
        self.assertTrue(3 <= len(companies) <= 5)
        for company in companies.values():
            listed = [products[key] for key in company["portfolio"]]
            self.assertTrue(all(row["company_id"] == company["id"] and row["form"] in company["forms"]
                                for row in listed))
            self.assertLessEqual(sum(row["local_units_sold"] for row in listed),
                                 company["line_capacity_units_per_year"])
        for row in products.values():
            self.assertAlmostEqual(row["net_sales_thb"], row["local_units_sold"] *
                                   row["net_price_thb_per_unit"])
        for row in records("studio"):
            units = row["selling_months"] * row["units_per_selling_month"]
            margin = row["unit_price"] - row["unit_variable_cost"]
            net = units * margin - row["fixed_cost"] - row["investment"]
            expected = row["expected"]
            self.assertEqual(expected["revenue"], units * row["unit_price"])
            self.assertEqual(expected["contribution"], units * margin)
            self.assertEqual(expected["net_after_investment"], net)
            self.assertAlmostEqual(expected["simple_roi"], net / row["investment"])
            self.assertEqual(expected["break_even_units"],
                             -(-(row["fixed_cost"] + row["investment"]) // margin))
        base = records("studio")[0]["expected"]
        self.assertEqual([base[key] for key in ("revenue", "contribution", "net_after_investment",
                                                "simple_roi", "break_even_units")],
                         [100000, 40000, 15000, 0.75, 625])

    def test_pattern_privacy_and_size(self):
        paths = [path for path in PACK.rglob("*") if path.is_file() and path.suffix in (".py", ".md", ".json")]
        paths += [ROOT / "docs/research/THAI-OPEN-DATA-G3.md", ROOT / "docs/receipts/MW-G3-DATA-TH.md"]
        self.assertLess(sum(path.stat().st_size for path in paths if path.is_file()), 1_000_000)
        for path in paths:
            content = path.read_text(encoding="utf-8")
            # Public source locators can contain long opaque IDs or dates.
            content = re.sub(r"https://[^\s)]+", "", content)
            # The detector defines honorific fragments as regex literals.
            if path.name == "project.py":
                content = re.sub(r"(?ms)^PERSONAL_PATTERN = re\.compile\(.*?^\)\s*", "", content)
            self.assertIsNone(project["PERSONAL_PATTERN"].search(content), path.name)
            self.assertNotRegex(content, r"(?i)[A-Z]:[/\\]Users[/\\]")
            if path.suffix == ".md":
                self.assertNotRegex(content, r"\u2014|\u00b7")

    def test_award_mapping_states_and_duplicate_project(self):
        matcher = project["Matcher"](
            [{"active_moiety_unii": ["NDU3J18APO"], "drug_id": "U:NDU3J18APO", "normalized_names": []},
             {"active_moiety_unii": ["N0F8P22L1P"], "drug_id": "U:N0F8P22L1P", "normalized_names": []}],
            [{"preferred_name": "Edoxaban", "unii": "NDU3J18APO"},
             {"preferred_name": "Norfloxacin", "unii": "N0F8P22L1P"}])
        payloads = [
            {"ชื่อโครงการ": title, "รหัสโครงการ": str(25681100000 + index), "ปีงบประมาณ": "2568",
             "ราคาตกลงซื้อ/จ้าง": "3,200.00", "วันที่ลงนามสัญญา": "18 มิ.ย. 68",
             "ชื่อหน่วยงาน": "โรงพยาบาลสมมติ", "ชื่อผู้ชนะ": "ผู้เสนอราคาที่เป็นบุคคล"}
            for index, title in enumerate(("ซื้อยา Edoxaban", "ซื้อยา Edoxaban และ Norfloxacin", "ซื้อยา"))]
        rows = [project["award_row"](payload, {"fiscal_year_be": 2568}, matcher) for payload in payloads]
        self.assertEqual([r["match_state"] for r in rows], ["candidate", "ambiguous", "unknown"])
        self.assertEqual(rows[0]["matches"][0]["matched_text"], "Edoxaban")
        self.assertTrue(all(r["organisation_winner"] is None and not r["confirmed"] and
                            r["ingredient_allocated_thb"] is None for r in rows))
        rows[0]["source"] = {"locator": "a"}
        merged = list(shared["unique_awards"](rows + [dict(rows[0], source={"locator": "b"})]))
        self.assertEqual(len(merged), 3)
        self.assertEqual(merged[0]["occurrences"], 2)
        conflict = list(shared["unique_awards"]([rows[0], dict(rows[0], agreed_project_thb="1")]))[0]
        self.assertIsNone(conflict["agreed_project_thb"])
        self.assertEqual(conflict["match_state"], "conflict")

    def test_stream_projection_retains_only_organisation_columns(self):
        original = ("ชื่อสถานที่,จังหวัด,ignored\nบริษัท สมมติ จำกัด,กรุงเทพมหานคร,kept-out\n"
                    "ผู้ถือใบอนุญาตที่เป็นบุคคล,กรุงเทพมหานคร,kept-out\n").encode()
        output = io.BytesIO()
        stats = project["project"](io.BytesIO(original), output, {
            "projection": "licensees", "max_bytes": 4096, "licence_type": "ผย1",
            "role": "manufacturer"}, None)
        self.assertEqual((stats["input_rows"], stats["retained_rows"]), (2, 1))
        row = json.loads(output.getvalue())
        self.assertEqual(row["organisation_th"], "บริษัท สมมติ จำกัด")
        self.assertNotIn("ignored", row)


if __name__ == "__main__":
    unittest.main()
