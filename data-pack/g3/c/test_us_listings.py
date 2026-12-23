import io
import json
import unittest
import zipfile

from build_replay import HERE
from us_listings import project

PRODUCTS = ["Appl_Type~Appl_No~Product_No~Trade_Name", "N~000001~001~ALFA", "N~000001~002~ALFA XR", "N~000009~001~OTHER"]
PATENTS = [
    "Appl_Type~Appl_No~Product_No~Patent_No~Patent_Expire_Date_Text~Drug_Substance_Flag~Drug_Product_Flag~Patent_Use_Code~Delist_Flag",
    "N~000001~001~1111111~Jan 2, 2030~Y~~U-20~",
    "N~000009~001~1111111~Jan 2, 2030~Y~~~",
    "N~000001~001~1111111~Jan 2, 2030~Y~~U-3~",
    "N~000001~002~1111111~Jan 2, 2030~Y~~U-3~",
    "N~000001~002~1111111~Jan 2, 2030~Y~~U-20~",
    "N~000001~001~1111111*PED~Jul 2, 2030~~~~",
    "N~000001~001~2222222~Mar 1, 2020~~Y~~Y",
    "N~000001~002~2222222~Mar 1, 2020~~Y~~",
]
EXCLUSIVITIES = [
    "Appl_Type~Appl_No~Product_No~Exclusivity_Code~Exclusivity_Date",
    "N~000001~001~ODE-10~Feb 3, 2031",
    "N~000001~002~ODE-10~Feb 3, 2031",
    "N~000009~001~NCE~Feb 3, 2031",
]


def build(patents=PATENTS):
    body = io.BytesIO()
    with zipfile.ZipFile(body, "w") as archive:
        for name, lines in ("products", PRODUCTS), ("patent", patents), ("exclusivity", EXCLUSIVITIES):
            archive.writestr(f"{name}.txt", "\n".join(lines) + "\n")
    with zipfile.ZipFile(body) as archive:
        return project(archive, {"N000001": "U:ALFA"}, {"edition": "2026-12-11"}, "2026-12-23")


class UsListings(unittest.TestCase):
    def test_products_share_a_row_only_when_fda_lists_them_alike(self):
        rows, sources = build()
        self.assertEqual({row["drugId"] for row in rows}, {"U:ALFA"})
        patents = {row["id"]: row for row in rows if row["kind"] == "orangeBookPatentListing"}
        self.assertEqual(len(patents), 4)
        shared = patents["us-listing/patent/2"]
        self.assertEqual((shared["productNumbers"], shared["tradeName"]), (["001", "002"], "ALFA, ALFA XR"))
        self.assertEqual((shared["useCodes"], shared["listedDate"]), (["U-3", "U-20"], "2030-01-02"))
        extended = patents["us-listing/patent/7"]
        self.assertEqual((extended["listedPatentNumber"], extended["paediatricExtension"]), ("1111111", True))
        self.assertEqual([patents[f"us-listing/patent/{line}"]["delistRequested"] for line in (8, 9)], [True, False])
        locators = {source["sourceId"]: source["locator"] for source in sources}
        self.assertEqual(locators["fda-orange-book/patent/2"], "patent.txt line 2, 4, 5, 6")

    def test_exclusivities_stay_apart_from_patents(self):
        rows, _ = build()
        [row] = [row for row in rows if row["kind"] == "orangeBookExclusivity"]
        self.assertEqual((row["exclusivityCode"], row["listedDate"], row["productNumbers"]),
                         ("ODE-10", "2031-02-03", ["001", "002"]))
        self.assertNotIn("listedPatentNumber", row)

    def test_unknown_patent_number_stops_the_build(self):
        with self.assertRaisesRegex(ValueError, "line 2"):
            build([PATENTS[0], "N~000001~001~1111111*NEW~Jan 2, 2030~Y~~~"])

    def test_member_rows_keep_one_source_line_reference_each(self):
        member = json.loads((HERE / "us-listings.json").read_text(encoding="utf-8"))
        sources = {source["sourceId"]: source for source in member["sources"]}
        self.assertEqual(len(sources), len(member["rows"]))
        for row in member["rows"]:
            [ref] = row["sourceIds"]
            self.assertEqual(row["territory"], "US")
            self.assertRegex(sources[ref]["locator"], r"^(patent|exclusivity)\.txt line \d+(, \d+)*$")


if __name__ == "__main__":
    unittest.main()
