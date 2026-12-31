import json

import pytest

from build_g3b import HERE, cms_series, competitors, digest, fixture_entries, resolve_awards
from us_products import NOT_WITHDRAWN, entries, matched


def fixture():
    return json.loads((HERE / "fixture-input.json").read_bytes())


def test_reproducible_fixture_member_and_pins():
    manifest = json.loads((HERE / "manifest.json").read_bytes())
    for name, pin in manifest["members"].items():
        file = HERE / name
        assert pin == {"sha256": digest(file), "size_bytes": file.stat().st_size}
        assert b"\r" not in file.read_bytes()
    assert b"\r" not in (HERE / "manifest.json").read_bytes()
    stored = json.loads((HERE / "modules.json").read_bytes())
    assert [entry for entry in stored["entries"] if entry["sources"][0].get("synthetic")] == list(
        fixture_entries(fixture())
    )


def test_award_duplicates_and_conflict():
    rows = fixture()["market"]["awards"]
    award, tender = [item for item, _ in resolve_awards(rows)]
    assert award["value"] == 1000 and award["duplicateCount"] == 1 and award["itemPrice"] == "10.00"
    assert tender["tenderValue"] == 9000 and tender["value"] is None and tender["itemPrice"] is None
    conflict, _ = next(resolve_awards([rows[0], dict(rows[0], amount=2000)]))
    assert conflict["coverage"] == "review" and conflict["value"] is None and conflict["amount"] is None


@pytest.mark.parametrize(("field", "missing"), [("quantity", None), ("quantity", 0), ("pack", ""), ("currency", None)])
def test_item_price_requires_quantity_pack_and_currency(field, missing):
    row = dict(fixture()["market"]["awards"][0], **{field: missing})
    assert next(resolve_awards([row]))[0]["itemPrice"] is None


def test_medicaid_denominators_suppression_and_observation_end():
    rows = fixture()["market"]["cms"]
    points = {point["id"]: point for point, _ in cms_series(rows, "2025-Q1", "2026-Q1")}
    assert points["cms:FFSU:prescriptions:2025-Q2"]["coverage"] == "suppressed"
    assert points["cms:FFSU:reimbursement:2025-Q2"]["value"] is None
    assert points["cms:FFSU:prescriptions:2025-Q3"]["coverage"] == "missing-quarter"
    assert points["cms:FFSU:prescriptions:2025-Q4"]["value"] == 0
    assert points["cms:MCOU:prescriptions:2025-Q4"]["value"] == 111
    assert points["cms:FFSU:prescriptions:2026-Q1"]["coverage"] == "after-observation"
    with pytest.raises(ValueError, match="Duplicate Medicaid"):
        list(cms_series([rows[0], rows[0]], "2025-Q1", "2026-Q1"))


def test_role_join_rejects_cross_country_id():
    data = fixture()["competitor"]
    data["roles"][0]["country"] = "US"
    with pytest.raises(ValueError, match="same-country"):
        list(competitors(data))


def test_orange_book_never_joins_across_product_keys():
    orange = json.loads((HERE / "orange-book.json").read_bytes())
    assert orange["source"]["rawBytes"] <= 25 * 1024**2
    assert orange["source"]["expandedBytes"] <= 100 * 1024**2
    for name in ("patents", "exclusivities"):
        assert set(orange[name]) <= set(orange["products"])
        assert all(record["locator"].startswith(("patent.txt line ", "exclusivity.txt line "))
                   for records in orange[name].values() for record in records)
        assert sum(map(len, orange[name].values())) == orange["counts"][name]["admittedRows"]
    assert all(record["drugId"] in orange["seedIngredients"] for rows in orange["products"].values() for record in rows)

def product(number, **changes):
    row = {"Ingredient": "ALPHA HYDROCHLORIDE", "DF;Route": "TABLET;ORAL", "Trade_Name": "ALPHA", "Strength": "5MG",
           "Appl_Type": "N", "Appl_No": number, "Product_No": "001", "Approval_Date": "Jan 8, 2015", "Type": "RX",
           "Applicant_Full_Name": "ALPHA CO"}
    return dict(row, **changes)


def test_us_products_match_exact_ingredient_and_keep_status():
    rows = [
        product("000001"),
        product("000002", Appl_Type="A", Type="DISCN", Applicant_Full_Name="BETA CO", Strength="5MG  " + NOT_WITHDRAWN),
        product("000003", Ingredient="ALPHA HYDROCHLORIDE; BETA"),
        product("000001", Product_No="002", Approval_Date="Approved Prior to Jan 1, 1982"),
    ]
    found = [entry["row"] for entry in entries(rows, {"N000001": "U:1"}, {"capturedAt": "2026-12-23"})]
    assert [row["id"] for row in found] == ["orange-book:NDA000001-001", "orange-book:ANDA000002-001",
                                            "orange-book:NDA000001-002", "orange-book:NDA000001-001:applicant",
                                            "orange-book:ANDA000002-001:applicant"]
    assert [row["registrationDate"] for row in found[:3]] == ["2015-01-08", "2015-01-08", None]
    assert found[1]["marketingStatus"] == "discontinued" and found[1]["notWithdrawnForSafety"]
    assert found[1]["strength"] == "5MG" and found[1]["launchDate"] is None
    assert found[3]["presentationIds"] == ["orange-book:NDA000001-001", "orange-book:NDA000001-002"]


def test_us_products_reject_an_ingredient_shared_by_two_drugs():
    with pytest.raises(ValueError, match="share the ingredient"):
        list(matched([product("000001"), product("000004")], {"N000001": "U:1", "N000004": "U:2"}))


def test_thai_names_drop_counter_ions_but_keep_esters_minerals_and_combinations():
    from thai import base, thai_name

    assert base("Osimertinib mesilate") == ("osimertinib",)
    assert base("Triptorelin pamoate [USAN]") == ("triptorelin",)
    assert base("Fluticasone propionate") == ("fluticasone", "propionate")
    assert base("Potassium chloride") == ("potassium", "chloride")
    assert base("Dolutegravir sodium + Lamivudine") == () == base("Alpha and beta")
    assert thai_name("Thioguanine (6-TG)") == ("thioguanine",)
    assert base("Calcitonin (human)") == ("calcitonin", "human")


def test_thai_names_skip_shared_and_merck_index_names(tmp_path):
    from thai import drug_names

    def drug(unii, *names):
        return {"unii": unii, "preferred_name": names[0], "synonyms": [{"name": name} for name in names[1:]]}

    (tmp_path / "roster.jsonl").write_text('{"key":"U:1"}\n{"key":"U:2"}\n{"key":"PLAIN"}\n', encoding="utf-8")
    (tmp_path / "names.json").write_text(json.dumps({"rows": [
        drug("1", "TINZAPARIN SODIUM", "HEPARIN [MI]", "SHARED"), drug("2", "BETA", "SHARED"), drug("3", "OTHER"),
    ]}), encoding="utf-8")
    assert drug_names(tmp_path) == {("tinzaparin",): "U:1", ("beta",): "U:2", ("plain",): "PLAIN"}


def test_thai_medicine_list_reads_wrapped_rows_and_rejects_a_class_without_a_number():
    from thai import page_items

    def words(*items):
        return [(x, y, x, y, text) for x, y, text in items]

    first = [(75, 100, "1."), (100, 100, "Alpha"), (360, 100, "tab"), (530, 100, "b"), (100, 115, "sodium"),
             (75, 130, "2."), (100, 130, "Beta"), (360, 130, "inj"), (530, 130, "ex")]
    assert list(page_items(words(*first))) == [("Alpha sodium", "tab", "basic"), ("Beta", "inj", "exclusive")]
    with pytest.raises(ValueError, match="without an item number"):
        list(page_items(words((530, 100, "b"))))


def test_thai_price_must_be_on_one_gazette_page():
    from thai import price_page

    row = {"nameEn": "Alpha sodium", "priceThb": 1234.5}
    assert price_page([["Beta 1,234.50"], ["1 Alpha sodium inj 1,234.50"]], row) == 2
    for pages in ([["Alpha 1,234.51"]], [["Alpha 1,234.50"], ["Alpha 1,234.50"]]):
        with pytest.raises(ValueError, match="Gazette pages"):
            price_page(pages, row)


def test_thai_rows_cite_the_gazette_and_leave_registration_unresolved():
    entries = json.loads((HERE / "thai.json").read_bytes())["entries"]
    prices = [item for item in entries if item["module"] == "market"]
    listed = [item for item in entries if item["module"] == "regulatory"]
    assert (len(prices), len({item["drugId"] for item in prices})) == (90, 43)
    assert (len(listed), len({item["drugId"] for item in listed})) == (24, 20)
    assert len({item["row"]["id"] for item in entries}) == len(entries)
    assert all(item["row"]["currency"] == "THB" and item["row"]["value"] > 0 for item in prices)
    assert all(item["row"]["registrationStatus"] is None for item in listed)
    assert {(source["url"], source["sha256"][:8]) for item in entries for source in item["sources"]} == {
        ("https://ratchakitcha.soc.go.th/documents/139596.pdf", "8ec734c1"),
        ("https://ratchakitcha.soc.go.th/documents/111371.pdf", "bff5f491"),
    }


def test_medicaid_package_needs_one_drug():
    from medicaid import application, packages

    assert [application(text) for text in ("0020402", "20402", " 020402 ", "BLA1", "", "0")] == [
        "020402", "020402", "020402", None, None, None]
    rows = [{"NDC": ndc, "FDA Application Number": number} for ndc, number in (
        ("1", "0020402"), ("1", "20402"), ("2", "20402"), ("2", "30000"), ("3", "20402"), ("3", ""), ("4", "40000"))]
    assert packages(rows, {"020402": "A", "030000": "B"}) == {"1": "A"}


def test_medicaid_never_estimates_a_withheld_value():
    from medicaid import series

    def row(ndc, period, count, withheld="false", state="XX"):
        return {"NDC": ndc, "State": state, "Year": period[:4], "Quarter": period[-1], "Suppression Used": withheld,
                "Number of Prescriptions": count, "Total Amount Reimbursed": count and f"{count}.50"}

    rows = [row("1", "2025-Q1", "", "true"), row("1", "2025-Q2", "10"), row("2", "2025-Q2", "5"),
            row("1", "2025-Q2", "", "true"), row("9", "2025-Q3", "7"), row("1", "2025-Q4", "3"), row("1", "2026-Q1", "8"),
            row("3", "2025-Q1", "", "true")]
    periods, result = series(rows, {"1": "A", "2": "A", "9": "B", "3": "C"}, "2025-Q4")
    assert periods == ["2025-Q1", "2025-Q2", "2025-Q3", "2025-Q4"]
    assert result == {
        "A": {"packages": 2, "from": "2025-Q1", "national-prescriptions": ["suppressed", 15, None, 3],
              "national-reimbursement": ["suppressed", 16, None, 4]},
        "B": {"packages": 1, "from": "2025-Q3", "national-prescriptions": [7, None],
              "national-reimbursement": [8, None]}}
    with pytest.raises(ValueError, match="national"):
        series([row("1", "2025-Q1", "1", state="AK")], {"1": "A"}, "2025-Q4")


def test_first_approval_is_the_earliest_approved_original():
    from approvals import approvals, drug_applications

    def submission(number, kind, sequence, status, day, code="7", priority=""):
        return {"ApplNo": number, "SubmissionType": kind, "SubmissionNo": sequence, "SubmissionStatus": status,
                "SubmissionStatusDate": day and f"{day} 00:00:00", "SubmissionClassCodeID": code, "ReviewPriority": priority}

    def letter(number, sequence, url, kind="ORIG"):
        return {"ApplNo": number, "SubmissionType": kind, "SubmissionNo": sequence, "ApplicationDocsTypeID": "1",
                "ApplicationDocsURL": url}

    page = "http://www.accessdata.fda.gov/drugsatfda_docs/"
    tables = {
        "Applications.txt": [{"ApplNo": "000001", "SponsorName": "ALPHA CO"}, {"ApplNo": "000002", "SponsorName": ""}],
        "SubmissionClass_Lookup.txt": [{"SubmissionClassCodeID": "7", "SubmissionClassCode": "TYPE 1"},
                                       {"SubmissionClassCodeID": "8", "SubmissionClassCode": "UNKNOWN"}],
        "Submissions.txt": [
            submission("000001", "ORIG", "2", "AP", "2011-05-06"), submission("000001", "ORIG", "1", "AP", "2010-02-03", "7", "PRIORITY"),
            submission("000001", "SUPPL", "3", "AP", "2012-01-01"), submission("000001", "SUPPL", "4", "AP", ""),
            submission("000002", "ORIG", "1", "AP", "2009-01-01", "8"), submission("000003", "ORIG", "1", "TA", "2008-01-01")],
        "Products.txt": [{"ApplNo": "000001", "Form": "TABLET;ORAL"}, {"ApplNo": "000001", "Form": "CAPSULE;ORAL"},
                         {"ApplNo": "000002", "Form": "CREAM;TOPICAL"}],
        "MarketingStatus.txt": [{"ApplNo": "000001", "MarketingStatusID": code} for code in ("3", "2", "1")],
        "ApplicationDocs.txt": [letter("000001", "1", page + "one.pdf"), letter("000001", "3", page + "no.pdf", "SUPPL"),
                                letter("000002", "1", page + page + "two.pdf")]}
    result, missing = approvals({"000001": "A", "000002": "A", "000003": "B"}, tables)
    assert missing == ["000003"]  # A tentative approval is not an approval.
    assert list(result) == ["A"]
    second, first = result["A"]  # Oldest approval first.
    assert first == {
        "applicationNumber": "NDA000001", "applicant": "ALPHA CO", "approvalDate": "2010-02-03", "submissionClass": "TYPE 1",
        "reviewPriority": "priority", "supplements": 2, "lastSupplement": "2012-01-01", "status": "prescription",
        "form": "CAPSULE, TABLET", "route": "ORAL", "letter": "https://www.accessdata.fda.gov/drugsatfda_docs/one.pdf"}
    assert [second[key] for key in ("applicationNumber", "applicant", "submissionClass", "status", "letter")] == [
        "NDA000002", None, None, "not-stated", None]
    tables["Submissions.txt"] = [submission("000001", "ORIG", "1", "AP", "")]
    with pytest.raises(ValueError, match="without a date"):
        approvals({"000001": "A"}, tables)

    def entry(drug, application):
        return {"drugId": drug, "row": {"application": application}}

    assert drug_applications([entry("A", "NDA000001"), entry("A", "NDA000001"), entry("B", "ANDA000002")]) == {"000001": "A"}
    with pytest.raises(ValueError, match="share"):
        drug_applications([entry("A", "NDA000001"), entry("B", "NDA000001")])


def test_approvals_member_is_complete_and_dated():
    member = json.loads((HERE / "approvals.json").read_bytes())
    rows = [row for items in member["drugs"].values() for row in items]
    assert (len(member["drugs"]), len(rows), len({row["applicationNumber"] for row in rows})) == (649, 819, 819)
    assert member["availableOn"] == member["source"]["capturedAt"]
    for items in member["drugs"].values():
        assert [row["approvalDate"] for row in items] == sorted(row["approvalDate"] for row in items)
    for row in rows:
        assert "1938-01-01" < row["approvalDate"] <= member["source"]["edition"]
        assert row["lastSupplement"] is None or row["approvalDate"] <= row["lastSupplement"] <= member["source"]["edition"]
        assert row["letter"] is None or row["letter"].count("https://www.accessdata.fda.gov/") == 1


def test_england_counts_one_ingredient_by_name_and_keeps_gaps():
    from england import series

    owners = {("alpha",): "A", ("beta",): "B"}
    tables = {f"2025{month:02}": [] for month in range(1, 10)}
    tables["202502"] = [["01", "Alpha", "10", "1.25"], ["02", "Alpha hydrochloride", "5", "1.25"],
                        ["03", "Alpha/beta", "900", "900"], ["04", "Gamma", "7", "7"]]
    tables["202503"] = [["01", "Alpha (Eye)", "1", "0"]]
    tables["202506"] = [["05", "Beta", "3", "0.49"]]
    tables["202507"] = [["01", "Alpha", "2", "4"]]
    quarters, result = series(tables, owners)
    assert quarters == ["2025-Q1", "2025-Q2", "2025-Q3"]
    assert result == {
        "A": {"substances": 2, "from": "2025-Q1", "england-items": [16, None, 2], "england-cost": [3, None, 4]},
        "B": {"substances": 1, "from": "2025-Q2", "england-items": [3, None], "england-cost": [0, None]}}


def test_england_member_is_complete_and_dated():
    member = json.loads((HERE / "england.json").read_bytes())
    periods = member["periods"]
    assert (len(member["drugs"]), periods[0], periods[-1], len(periods)) == (97, "2021-Q1", "2026-Q3", 23)
    assert set(member["sources"]) == {period[:4] for period in periods}
    for item in member["drugs"].values():
        size = len(periods) - periods.index(item["from"])
        for measure in member["units"]:
            assert len(item[measure]) == size and item[measure][0] is not None
            assert all(value is None or value >= 0 for value in item[measure])


def test_medicaid_member_is_complete_and_dated():
    member = json.loads((HERE / "medicaid.json").read_bytes())
    periods = member["periods"]
    assert (len(member["drugs"]), periods[0], periods[-1], len(periods)) == (322, "2022-Q1", "2026-Q1", 17)
    assert set(member["sources"]) == {"packages", *(period[:4] for period in periods)}
    for item in member["drugs"].values():
        size = len(periods) - periods.index(item["from"])
        for measure in member["units"]:
            assert len(item[measure]) == size and item[measure][0] is not None
            assert all(value in (None, "suppressed") or value >= 0 for value in item[measure])


def test_only_explicit_same_lot_amendment_supersedes():
    row = fixture()["market"]["awards"][0]
    amendment = dict(row, contract="FIC-A1", supersedesContract=row["contract"], date="2025-03-01", amount=1200)
    other_lot = dict(row, lot="2")
    items = [item for item, _ in resolve_awards([row, amendment, other_lot])]
    assert [(item["contract"], item["lot"], item["value"]) for item in items] == [
        ("FIC-A1", "1", 1200), (row["contract"], "2", 1000),
    ]
    unlinked = dict(amendment, lot="unmatched")
    items = [item for item, _ in resolve_awards([row, unlinked])]
    assert [item["coverage"] for item in items] == ["item", "review"]


def test_live_admissions_are_bounded_and_drop_contact_fields():
    observations = json.loads((HERE / "captured-observations.json").read_bytes())["entries"]
    from collections import Counter
    counts = Counter(item["sources"][0]["sourceId"] for item in observations)
    assert counts == {"cms": 40, "shortage": 4, "wdi": 6, "hsa": 740, "psg": 363}
    for source in ("cms", "shortage", "wdi"):
        assert {item["availableOn"] for item in observations
                if item["sources"][0]["sourceId"] == source} == {"2026-11-30"}
    for source, dates in (("hsa", {"2026-12-20"}), ("psg", {"2026-12-20", "2026-12-24"})):
        assert {item["availableOn"] for item in observations
                if item["sources"][0]["sourceId"] == source} == dates
    assert all("contact_info" not in item["row"] and "related_info" not in item["row"] for item in observations)
    hsa_entries = [item for item in observations if item["sources"][0]["sourceId"] == "hsa"]
    assert len({item["drugId"] for item in hsa_entries}) == 92
    # Track A keys are either a UNII key or the roster name itself (MAVACAMTEN).
    assert all(item["drugId"].startswith("U:") or item["drugId"] == item["drugId"].upper()
               for item in hsa_entries)
    psg_entries = [item for item in observations if item["sources"][0]["sourceId"] == "psg"]
    assert {item["row"]["status"] for item in psg_entries} == {"draft", "final"}
    assert {"https://www.accessdata.fda.gov/drugsatfda_docs/psg/PSG_020357.pdf",
            "https://www.accessdata.fda.gov/drugsatfda_docs/psg/PSG_020357-TabC.pdf"} <= {
        item["row"]["documentUrl"] for item in psg_entries}
    assert all(item["row"]["documentUrl"].startswith(
        "https://www.accessdata.fda.gov/drugsatfda_docs/psg/") for item in psg_entries)
    metformin = [item for item in psg_entries if item["drugId"] == "B:FDA:METFORMIN"]
    assert len(metformin) == 2
    assert all(item["row"]["country"] == "US" and item["row"]["authority"] == "FDA" for item in psg_entries)
    tasks = [task for item in psg_entries for task in item["tasks"]]
    assert len(tasks) == len({task["rowId"] for task in tasks})  # one open task per row
    shortage = [item["row"] for item in observations if item["sources"][0]["sourceId"] == "shortage"]
    assert all(item["status"] == "To Be Discontinued" for item in shortage)
    prevalence = [item for item in observations if item["sources"][0]["sourceId"] == "wdi"]
    assert {item["drugId"] for item in prevalence} == {"U:JHC049LO86"}
    assert {item["row"]["country"] for item in prevalence} == {"TH", "SG", "US"}

def test_psg_keeps_draft_and_caps_distinct_document_links():
    from psg_links import project

    def row(document, status):
        fields = ("Metformin Hydrochloride",
                  f"https://www.accessdata.fda.gov/drugsatfda_docs/psg/PSG_{document}.pdf",
                  status, "Oral", "Tablet", document, "11/2026")
        return '<tr class="drugData">' + "".join(f"<td>{field}</td>" for field in fields) + "</tr>"

    result = project("<table>" + row("000001", "Draft") + row("000002", "Final")
                     + row("000003", "Draft") + "</table>")
    assert [link["status"] for link in result["links"]] == ["Draft", "Final"]
    assert result["distinctLinks"] == 3 and result["truncated"] is True


def test_hsa_counter_ion_and_eqv_wordings(tmp_path):
    from admit import hsa_drug
    from thai import drug_names

    def drug(unii, *names):
        return {"unii": unii, "preferred_name": names[0], "synonyms": [{"name": name} for name in names[1:]]}

    (tmp_path / "roster.jsonl").write_text(
        '{"key":"U:1"}\n{"key":"U:2"}\n{"key":"U:3"}\n{"key":"U:4"}\n{"key":"U:5"}\n', encoding="utf-8")
    (tmp_path / "names.json").write_text(json.dumps({"rows": [
        drug("1", "AMIKACIN"), drug("2", "BETAMETHASONE"), drug("3", "VORTIOXETINE (D,L)-LACTATE", "VORTIOXETINE"),
        drug("4", "CLINDAMYCIN"), drug("5", "BETAMETHASONE VALERATE"),
    ]}), encoding="utf-8")
    names = drug_names(tmp_path)
    # A salt counter-ion on both sides of EQV resolves to the same drug.
    assert hsa_drug({"_id": 1, "Activeingredients": "AMIKACIN SULFATE EQV AMIKACIN"}, {}, names) == (
        "U:1", "counter-ion-EQV")
    assert hsa_drug({"_id": 2, "Activeingredients": "CLINDAMYCIN PHOSPHATE EQV TO CLINDAMYCIN"}, {}, names) == (
        "U:4", "counter-ion-EQV")
    # The wording itself is a name of the same drug.
    assert hsa_drug({"_id": 3, "Activeingredients": "VORTIOXETINE (D,L)-LACTATE EQV VORTIOXETINE"}, {}, names) == (
        "U:3", "counter-ion-EQV")
    # An ester wording is a different drug, so the record stays out.
    assert hsa_drug({"_id": 4, "Activeingredients": "BETAMETHASONE VALERATE EQV BETAMETHASONE"}, {}, names) == (
        None, None)
    # A fixed combination stays out.
    assert hsa_drug({"_id": 5, "Activeingredients": "CEFTAZIDIME PENTAHYDRATE EQV CEFTAZIDIME&&SODIUM CARBONATE"},
                    {}, names) == (None, None)
    # An abbreviation such as HCl is not a counter-ion word, so it stays out.
    assert hsa_drug({"_id": 6, "Activeingredients": "LINCOMYCIN HCL EQV LINCOMYCIN"}, {}, names) == (None, None)
    # The exact-label rule keeps its priority and a disagreement stops the build.
    assert hsa_drug({"_id": 7, "Activeingredients": "AMIKACIN"}, {"amikacin": "U:1"}, names) == ("U:1", "exact-label")
    with pytest.raises(ValueError, match="the counter-ion and EQV rule gives"):
        hsa_drug({"_id": 8, "Activeingredients": "ALPHA EQV ALPHA"}, {"alpha eqv alpha": "U:1"},
                 {("alpha",): "U:2"})


def test_psg_url_encodes_spaces():
    from admit import psg_url

    spaced = ("https://www.accessdata.fda.gov/drugsatfda_docs/psg/"
              "Amphetamine sulfate_oral tablet_ANDA 200166_RC11-17.pdf")
    assert psg_url(spaced) == spaced.replace(" ", "%20")
    plain = "https://www.accessdata.fda.gov/drugsatfda_docs/psg/PSG_020357.pdf"
    assert psg_url(plain) == plain


def test_psg_index_admits_single_ingredient_rows_with_stable_ids(tmp_path, monkeypatch):
    import admit
    import hashlib
    from thai import drug_names

    def row(ingredient, url, form, application="200001"):
        return ('<tr class="drugData"><td>' + ingredient + "</td><td>" + url + "</td><td>Draft</td>"
                "<td>Oral</td><td>" + form + "</td><td>" + application + "</td><td>10/30/2024</td></tr>")

    base = "https://www.accessdata.fda.gov/drugsatfda_docs/psg/"
    html = ("<table>"
            + row("AMIKACIN SULFATE", base + "PSG_200001.pdf", "Tablet")
            + row("AMIKACIN SULFATE", base + "PSG_200001-I.pdf", "Injection")
            + row("AMIKACIN SULFATE", base + "PSG_200001.pdf", "Tablet")  # exact duplicate row
            + row("BETAMETHASONE VALERATE", base + "PSG_200002.pdf", "Cream", application="200002")
            + row("ALPHA; BETA", base + "PSG_200003.pdf", "Tablet", application="200003")
            + row("AMIKACIN SULFATE", base + "Amikacin sulfate_ANDA 200004.pdf", "Solution",
                  application="200004")
            + row("AMIKACIN SULFATE", base + "PSG_200005.pdf", "Tablet", application="200005")
            + "</table>")
    (tmp_path / "psg-index.raw").write_text(html, encoding="utf-8")
    body = html.encode()
    (tmp_path / "psg-index.json").write_text(json.dumps({
        "status": "captured", "truncated": False, "bytes": len(body),
        "sha256": hashlib.sha256(body).hexdigest(), "capturedAt": "2026-12-20T02:02:29+00:00",
        "url": base + "../scripts/cder/psg/index.cfm"}), encoding="utf-8")
    (tmp_path / "psg-links.json").write_text(json.dumps({"links": [
        {"applicationNumber": "200005", "form": "Tablet"}]}), encoding="utf-8")
    monkeypatch.setattr(admit, "RAW", tmp_path)
    pack = tmp_path / "pack"
    pack.mkdir()
    (pack / "roster.jsonl").write_text('{"key":"U:1"}\n{"key":"U:5"}\n', encoding="utf-8")
    (pack / "names.json").write_text(json.dumps({"rows": [
        {"unii": "1", "preferred_name": "AMIKACIN", "synonyms": []},
        {"unii": "5", "preferred_name": "BETAMETHASONE VALERATE", "synonyms": []}]}), encoding="utf-8")
    entries = list(admit.psg_index(drug_names(pack)))
    assert [(item["row"]["id"], item["drugId"]) for item in entries] == [
        ("psg:200001:tablet", "U:1"), ("psg:200001:injection", "U:1"),
        ("psg:200002:cream", "U:5"), ("psg:200004:solution", "U:1"),
    ]
    # Two guidances for one application keep distinct stable IDs; the reserved row is skipped.
    assert entries[0]["row"]["applicationNumber"] == entries[1]["row"]["applicationNumber"] == "200001"
    assert all(item["row"]["id"] != "psg:200005:tablet" for item in entries)
    assert entries[-1]["row"]["documentUrl"] == base + "Amikacin%20sulfate_ANDA%20200004.pdf"
    assert [len(item["tasks"]) for item in entries] == [1, 0, 1, 0]  # at most one verification task per drug
    assert entries[0]["tasks"][0]["id"] == "verify:psg:200001:tablet"


def test_capture_stops_at_limit_and_preserves_previous_snapshot(tmp_path, monkeypatch):
    from io import BytesIO
    import acquire

    class Response(BytesIO):
        status = 200
        headers = {"Content-Length": "10"}

    response = Response(b"0123456789")
    monkeypatch.setattr(acquire, "RAW", tmp_path)
    monkeypatch.setattr(acquire, "allowed", lambda url: 0)
    monkeypatch.setattr(acquire, "request", lambda url, delay, data: response)
    (tmp_path / "probe.raw").write_bytes(b"earlier")
    (tmp_path / "probe.json").write_text('{"status":"captured"}', encoding="utf-8")
    result = acquire.capture("probe", "https://example.invalid/source", 4)
    assert result["truncated"] and result["status"] == "partial" and result["bytes"] == 4
    assert (tmp_path / "probe.raw").read_bytes() == b"earlier"
    assert (tmp_path / "probe.partial.raw").read_bytes() == b"0123"
    assert json.loads((tmp_path / "probe.json").read_bytes())["status"] == "captured"


def test_outage_fixture_and_captured_catalogue_have_local_provenance():
    entries = list(fixture_entries(fixture()))
    outage = next(item for item in entries if item["row"]["id"] == "fixture:cms:unavailable")
    assert outage["row"]["coverage"] == "source-unavailable" and outage["row"]["value"] is None
    assert outage["availableOn"] == "2026-06-30"
    assert outage["sources"][0]["coverageState"] == "SOURCE-UNAVAILABLE"
    assert outage["sources"][0]["sha256"] == digest(HERE / "fixture-input.json")
    live = json.loads((HERE / "captured-observations.json").read_bytes())["entries"]
    assert {item["sources"][0]["coverageState"] for item in live} == {"CAPTURED-SCOPED"}
    hsa = next(item for item in live if item["module"] == "regulatory")
    status = hsa["sources"][1]
    assert status["coverageState"] == "CAPTURED-SCOPED" and "capturedAt" not in status
    assert status["sha256"] == digest(HERE / "source-coverage.json")
