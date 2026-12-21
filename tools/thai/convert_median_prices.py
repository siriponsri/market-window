#!/usr/bin/env python3
"""Convert the Thai MOPH median drug price workbook (16 Nov 2026) to the app JSON.

Source (read-only): the MOPH announcement workbook thai-median-drug-prices-20261116.xlsx,
placed at local-data/thai/ (not committed) or passed with --input, sheet "แนบท้ายป. 1-69 inc vat" (the full list, 1 to 69
plus the Others group; "working sheet" and "Sheet1" are working copies and are not converted).

Every data row (a row with a numeric sequence number in column A) is kept. A field that cannot
be parsed is left empty or null and its original cell text is stored under `raw`.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

import openpyxl

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_INPUT = REPO_ROOT / "local-data" / "thai" / "thai-median-drug-prices-20261116.xlsx"
DEFAULT_OUTPUT = REPO_ROOT / "app" / "public" / "thai" / "median-prices-20261116.json"

SOURCE_SHEET = "แนบท้ายป. 1-69 inc vat"
SOURCE_FILE = "thai-median-drug-prices-20261116.xlsx"
EXPECTED_SHA256 = "6493556d5ded6df451ab0a455acbbbafc9ad2275702dfd8342348d7ef5f1cb55"
EXPECTED_ROWS = 2546
EXPECTED_PRICE_FAILURES = 20
EXPECTED_UNIT_FAILURES = 20
EXPECTED_FORM_FAILURES = 4
EXPECTED_RAW_ROWS = 23  # 20 price/unit rows, 3 form-only rows, 1 row in both groups

THAI_DIGITS = str.maketrans("๐๑๒๓๔๕๖๗๘๙", "0123456789")
# Leading dosage-form words before the strength starts (a digit or an opening bracket).
FORM_RE = re.compile(r"^([A-Za-z][A-Za-z/.\-]*(?:\s+[A-Za-z][A-Za-z/.\-]*)*)\s*(.*)$")
PRICE_RE = re.compile(r"^\d+(?:\.\d+)?$")


def clean_text(value: object) -> str:
    if value is None:
        return ""
    text = str(value).replace("\r\n", "\n").replace("\r", "\n")
    return re.sub(r"\s+", " ", text).strip()


def parse_price(value: object) -> float | None:
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, (int, float)):
        return round(float(value), 2)
    text = clean_text(value).translate(THAI_DIGITS).replace(",", "").replace(" ", "")
    text = re.sub(r"(บาท|THB|baht)$", "", text, flags=re.IGNORECASE)
    if PRICE_RE.fullmatch(text):
        return round(float(text), 2)
    return None


def split_form_strength(raw_value: object) -> tuple[str, str, bool]:
    """Return (dosageForm, strength, parsed). Parsed is False when no form prefix was found."""
    text = clean_text(raw_value)
    if not text:
        return "", "", True
    match = FORM_RE.match(text)
    if match:
        form = match.group(1).strip()
        strength = match.group(2).strip()
        # A form token without a strength (for example "tab") is a complete row entry.
        return form, strength, True
    # No leading English form word: keep the whole text as strength when it carries a number,
    # otherwise it is a free-text entry ("all forms and strengths") and stays unparsed.
    return "", text, False


def convert(input_path: Path, output_path: Path) -> dict:
    raw_bytes = input_path.read_bytes()
    sha256 = hashlib.sha256(raw_bytes).hexdigest()

    workbook = openpyxl.load_workbook(input_path, data_only=True, read_only=True)
    sheet = workbook[SOURCE_SHEET]
    header = [clean_text(cell) for cell in next(sheet.iter_rows(min_row=1, max_row=1, values_only=True))]

    rows: list[dict] = []
    price_failures = 0
    unit_failures = 0
    form_failures = 0
    thai_digit_cells = 0
    thai_digit_re = re.compile(r"[\u0e50-\u0e59]")

    for excel_row, values in enumerate(sheet.iter_rows(min_row=2, values_only=True), start=2):
        cols = list(values) + [None] * 6
        seq = cols[0]
        # Group headings and notes have no sequence number in column A.
        if seq is None or isinstance(seq, bool) or not str(seq).strip().isdigit():
            continue
        for cell in cols[:5]:
            if isinstance(cell, str) and thai_digit_re.search(cell):
                thai_digit_cells += 1

        name_en = clean_text(cols[1])
        form_raw = cols[2]
        unit_raw = cols[3]
        price_raw = cols[4]
        raw: dict[str, str] = {}

        dosage_form, strength, form_ok = split_form_strength(form_raw)
        if not form_ok:
            form_failures += 1
            raw["dosageForm"] = clean_text(form_raw)
            if not re.search(r"\d", strength):
                raw["strength"] = clean_text(form_raw)
                strength = ""

        unit = ""
        unit_parsed = False
        if isinstance(unit_raw, bool) or unit_raw is None:
            unit_parsed = True
        elif isinstance(unit_raw, (int, float)):
            unit = str(int(unit_raw)) if float(unit_raw).is_integer() else str(unit_raw)
            unit_parsed = True
        else:
            unit = clean_text(unit_raw)
            # Every real unit in the workbook carries a quantity digit ("1 เม็ด", "30", ...).
            # Thai pricing notes ("ราคาตามที่สนง.อย.กำหนด") are not units.
            unit_parsed = bool(re.search(r"\d", unit))
        if not unit_parsed:
            unit_failures += 1
            raw["unit"] = unit
            unit = ""

        price = parse_price(price_raw)
        if price is None:
            price_failures += 1
            if clean_text(price_raw):
                raw["priceThb"] = clean_text(price_raw).translate(THAI_DIGITS)

        row: dict = {
            "id": f"mp-{len(rows) + 1:04d}",
            "nameEn": name_en,
            "strength": strength,
            "dosageForm": dosage_form,
            "unit": unit,
            "priceThb": price,
        }
        if raw:
            row["raw"] = raw
        rows.append(row)

    workbook.close()

    converted_at = datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    payload = {
        "source": {
            "titleTh": "บัญชีราคากลางยาต่อหน่วย (รวมภาษีมูลค่าเพิ่ม) ฉบับลงวันที่ 16 พฤศจิกายน 2569",
            "titleEn": "Thai MOPH median drug prices per unit, including VAT, dated 16 November 2026",
            "issuer": "Ministry of Public Health, Thailand",
            "announcementDate": "2026-11-16",
            "sourceFile": input_path.name,
            "sourceSha256": sha256,
            "convertedAt": converted_at,
            "note": (
                f"Converted from sheet '{SOURCE_SHEET}' (columns A to F: sequence, drug name, "
                "dosage form and strength, unit, median price per unit including VAT in THB, note). "
                f"{price_failures} rows carry no numeric price in the source (set by the Thai FDA or the "
                "Thai Red Cross) and keep priceThb null with the original Thai text under raw. "
                "Rows with raw fields could not be fully parsed; no values were inferred."
            ),
        },
        "rows": rows,
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    print(f"sheet: {SOURCE_SHEET}")
    print(f"header columns: {header[:6]}")
    print(f"input sha256: {sha256}")
    print(f"rows written: {len(rows)}")
    print(
        "parse failures: "
        f"priceThb {price_failures}, unit {unit_failures}, dosageForm {form_failures} "
        f"(rows with any raw field: {sum(1 for r in rows if 'raw' in r)})"
    )
    print(f"thai-digit cells translated: {thai_digit_cells}")
    print(f"output: {output_path}")

    self_check(payload, output_path, sha256, price_failures, unit_failures, form_failures)
    print("self-check: PASS")
    return payload


def self_check(
    payload: dict,
    output_path: Path,
    sha256: str,
    price_failures: int,
    unit_failures: int,
    form_failures: int,
) -> None:
    rows = payload["rows"]
    assert sha256 == EXPECTED_SHA256, "source workbook hash changed"
    assert payload["source"]["announcementDate"] == "2026-11-16"
    assert payload["source"]["sourceSha256"] == EXPECTED_SHA256
    assert len(rows) == EXPECTED_ROWS, f"row count {len(rows)} != {EXPECTED_ROWS}"
    assert len({r["id"] for r in rows}) == EXPECTED_ROWS, "ids are not unique"
    assert price_failures == EXPECTED_PRICE_FAILURES, price_failures
    assert unit_failures == EXPECTED_UNIT_FAILURES, unit_failures
    assert form_failures == EXPECTED_FORM_FAILURES, form_failures
    for r in rows:
        assert r["nameEn"], r["id"]
        assert r["priceThb"] is None or r["priceThb"] > 0, r["id"]
        if r["priceThb"] is not None:
            assert r["priceThb"] == round(r["priceThb"], 2), r["id"]
        assert isinstance(r["strength"], str) and isinstance(r["dosageForm"], str)
        assert isinstance(r["unit"], str)
        assert "nameTh" not in r  # the workbook has a single drug-name column
    with_raw = [r for r in rows if "raw" in r]
    assert len(with_raw) == EXPECTED_RAW_ROWS, len(with_raw)
    assert sum(1 for r in rows if "priceThb" in r.get("raw", {})) == 0
    assert all(r["priceThb"] is None for r in with_raw if "unit" in r.get("raw", {}))
    metformin = [r for r in rows if r["nameEn"] == "Metformin hydrochloride"]
    assert len(metformin) == 5, len(metformin)
    assert metformin[0]["strength"] == "500 mg" and metformin[0]["dosageForm"] == "tab"
    assert metformin[0]["priceThb"] == 0.4 and metformin[0]["unit"] == "1 เม็ด"
    reloaded = json.loads(output_path.read_text(encoding="utf-8"))
    assert len(reloaded["rows"]) == len(rows)
    assert reloaded["rows"][-1]["nameEn"] == "Water for injection"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args(argv)
    if not args.input.exists():
        print(f"input not found: {args.input}", file=sys.stderr)
        return 1
    convert(args.input, args.output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
