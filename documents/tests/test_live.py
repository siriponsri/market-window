"""Public batch contracts and app projection binding."""
import os
from pathlib import Path
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from batch import ACCEPTANCE, digest, load, outputs, slug
from live import GAP, LiveEdition, build, display_rows, module_section, reject_synthetic
from render import clean, html, localized


def test_synthetic_row_and_source_are_rejected():
    for data in ({"rows": [{"synthetic": True}]}, {"sources": [{"label": "synthetic"}]}):
        with pytest.raises(ValueError, match="Synthetic"):
            reject_synthetic(data)


def test_row_selection_preserves_evidence_kinds_and_order():
    rows = [{"id": n, "kind": k} for n, k in enumerate(("trial", "trial", "molecule", "mechanism"))]
    assert [r["id"] for r in display_rows(rows, 3)] == [0, 2, 3]
    assert [r["id"] for r in display_rows(rows, 4)] == [0, 1, 2, 3]


def test_slug_handles_names_and_collisions():
    assert slug({"display_name": "α / β", "drug_id": "U:ABC"}).startswith("drug-")
    assert slug({"display_name": "A / B", "drug_id": "U:ABC"}) != slug(
        {"display_name": "A / B", "drug_id": "U:DEF"})


def test_quarters_are_joined_capped_and_missing_is_not_zero():
    doc = LiveEdition('dossier', 'en', '2026', '2026', 'r', 'k', '')
    rows = [{'kind': 'market-point', 'measure': 'national-prescriptions', 'period': f'2024-Q{i:02}', 'value': i} for i in range(1, 11)]
    rows.append({'kind': 'market-point', 'measure': 'national-reimbursement', 'period': '2024-Q10', 'value': 1250})
    module_section(doc, 'market', {'rows': rows, 'sources': [], 'openTasks': []}, {})
    headings, table = next(value for tag, value in doc.blocks if tag == 'table')
    assert headings == ['Quarter', 'Prescriptions', 'Reimbursement (USD)', 'Source']
    assert len(table) == 8 and table[0][:3] == ['2024-Q10', '10', '1,250']
    assert table[1][2] == 'not reported'
    assert any('8 of 10 quarters' in str(value) for tag, value in doc.blocks if tag == 'p')


def test_fto_claims_are_not_capped():
    doc = LiveEdition('fto', 'en', '2026', '2026', 'r', 'k', '')
    rows = [{'id': str(i), 'kind': 'claimReview', 'feature': f'patent {i}', 'originalClaimNumber': str(i)} for i in range(10)]
    module_section(doc, 'fto', {'rows': rows, 'sources': [], 'openTasks': []}, {}, limit=None)
    assert all(any(f'patent {i}' in str(v) for tag, v in doc.blocks) for i in range(10))


def test_reference_prices_cap_at_twelve_and_omit_empty_columns():
    doc = LiveEdition('dossier', 'en', '2026', '2026', 'r', 'k', '')
    rows = [{'kind': 'reference-price', 'originalName': f'Product {i}', 'value': i, 'currency': 'THB'} for i in range(15)]
    module_section(doc, 'market', {'rows': rows, 'sources': [], 'openTasks': []}, {})
    headings, table = next(value for tag, value in doc.blocks if tag == 'table')
    assert headings == ['Product', 'Price', 'Source']
    assert len(table) == 12 and table[0][1] == '0 THB'
    assert any('12 of 15 rows' in str(value) for tag, value in doc.blocks if tag == 'p')


def test_register_groups_consecutive_sources_and_retains_locators():
    doc = LiveEdition('dossier', 'en', '2026', '2026', 'r', 'k', '')
    for locator in ('line 1', 'line 2'):
        doc.add_source({'edition': 'edition', 'locator': locator, 'sha256': 'a' * 64, 'url': 'https://example.org'}, 'issuer', 'licence')
    page = html(doc)
    assert '<span id="source-1">[1] line 1</span>; <span id="source-2">[2] line 2</span>' in page
    assert page.count('issuer / edition') == 1


def test_symbols_have_a_glyph_and_an_unknown_one_stops_the_batch():
    assert clean("α β θ ≥ ≤ ≦ Δ → ═ Å") == "α β θ ≥ ≤ ≦ Δ → ═ Å"
    with pytest.raises(ValueError, match="No font can print: 漢"):
        clean("漢")


def test_a_long_chemical_name_stays_in_one_piece_in_thai():
    name = "5-(2-fluoro-3-methoxy-phenyl)-1-[2-(2-fluoro-6-methyl-benzyl)]"
    assert localized(f"สาร {name}", "th") == f'สาร <span lang="en">{name}</span>'
    name = "Aptamer=fCmGfCfCGfCmGmGfUfCfU"
    assert localized(f"a linker {name}", "th").endswith(f'<span lang="en">{name}</span>')


def test_public_acceptance_projection():
    directory = os.getenv("MW_DOCS_JSON")
    if not directory:
        pytest.skip("Set MW_DOCS_JSON to the app export")
    inputs = Path(directory)
    for _, data, kind, lang, _, _ in outputs(inputs, ACCEPTANCE):
        doc = build(data, kind, lang)
        content = html(doc)
        if kind == "portfolio":
            selected = [row for row in data["ranks"] if row["inReleasedQueue"]]
            assert len(selected) == data["capacity"] == 130
            for row in selected:
                assert f'{row["calibrated"]:.1%}' in content
        if kind == "dossier" and "dossier" in data:
            for horizon in data["dossier"]["horizons"]:
                assert f'{horizon["m3"]["calibrated"]:.1%}' in content
            if any(not module["rows"] for module in data["modules"].values()):
                assert localized(doc.tr(*GAP), lang) in content
        if kind == "fto":
            for row in data["modules"]["fto"]["rows"]:
                if row.get("statusDate"):
                    assert row["statusDate"] in content
        for source in doc.sources:
            assert len(source[-1]) == 64
    assert load(inputs / (digest(ACCEPTANCE[0].encode()) + ".json"))["dossier"]["drug"]["drug_id"] == ACCEPTANCE[0]

