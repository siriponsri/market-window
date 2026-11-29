"""Project CSVs before persisting fields from sources that may include personal data."""
from collections import defaultdict
import csv
import hashlib
import io
import json
from pathlib import Path
import re

RECIPES = Path(__file__).resolve().parent
PERSONAL_PATTERN = re.compile(
    r"(?i)[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?<!\d)\d{13}(?!\d)|"
    r"(?<!\d)(?:\+66|0)[\s-]?\d(?:[\s-]?\d){7,8}(?!\d)|"
    r"(?:นายแพทย์|นางสาว|เภสัชกร(?!รม)|ภญ\.|ภก\.|(?:นาย|นาง)\s)"
)
LEGAL_ENTITY = re.compile(r"^(?:บริษัท\s*.+(?:จำกัด|จํากัด)|ห้างหุ้นส่วนจำกัด\s*.+|"
                          r"องค์การเภสัชกรรม(?:\s|$)|"
                          r"(?:โรงพยาบาล|มหาวิทยาลัย|สถาบัน)\S+)")
THAI_ALIASES = {
    "อะโลกลิปติน": "JHC049LO86", "เอดอกซาบัน": "NDU3J18APO",
    "นอร์ฟลอกซาซิน": "N0F8P22L1P", "เลนวาทินิบ": "EE083865G2",
    "อะเลกทินิบ": "LIJ4CT1Z3Y", "รูโซลิทินิบ": "82S8X8XX8H",
    "เซมากลูไทด์": "53AXN4NNHX",
}
DRUG_SCOPE = re.compile(r"จัดซื้อยา|ซื้อยา|เวชภัณฑ์ยา|ซื้อเวชภัณฑ์ยา|\b(?:mg|mcg)\b|\b(?:tablet|capsule|vial)\b", re.IGNORECASE)


def pack_identity(folder):
    root = RECIPES.parents[2]
    pins = json.loads((root / "data-pack/track-a-v1-names.manifest.json").read_text(
        encoding="utf-8"))["files"]
    found = {}
    for name in ("names.json", "identities.json", "roster.jsonl"):
        data = (folder / name).read_bytes()
        if hashlib.sha256(data).hexdigest() != pins[name]["sha256"]:
            raise ValueError(f"Track A digest mismatch: {name}")
        found[name] = data.decode("utf-8")
    identities = json.loads(found["identities.json"])
    roster = defaultdict(set)
    for line in found["roster.jsonl"].splitlines():
        row = json.loads(line)
        roster[row["horizon_months"]].add(row["key"])
    keys = {row["drug_id"] for row in identities}
    if len(keys) != 651 or set(roster) != {12, 24} or any(
            horizon_keys != keys for horizon_keys in roster.values()):
        raise ValueError("Track A roster scope mismatch")
    return identities, json.loads(found["names.json"])["rows"]


class Matcher:
    def __init__(self, identities, names):
        singles = {row["active_moiety_unii"][0]: row["drug_id"] for row in identities
                   if len(row["active_moiety_unii"]) == 1 and not row["normalized_names"]}
        index = defaultdict(set)
        for row in names:
            key = singles.get(row["unii"])
            label = row["preferred_name"].casefold()
            if key and re.fullmatch(r"[a-z][a-z0-9 -]{4,}", label):
                index[label].add((key, "preferred_name"))
        for label, unii in THAI_ALIASES.items():
            if unii in singles:
                index[label].add((singles[unii], "curated_thai_alias"))
        self.index = index
        alternatives = "|".join(map(re.escape, sorted(index, key=lambda x: (-len(x), x))))
        self.pattern = re.compile(r"(?<![A-Za-z0-9])(?:" + alternatives + r")(?![A-Za-z0-9])",
                                  re.IGNORECASE) if alternatives else re.compile(r"(?!)")

    def find(self, title):
        return [{"drug_id": key, "matched_text": match[0], "match_method": method,
                 "confidence": "review_required" if method == "curated_thai_alias" else "high_for_moiety"}
                for match in self.pattern.finditer(title)
                for key, method in sorted(self.index[match[0].casefold()])]


class HashedResponse(io.RawIOBase):
    def __init__(self, response, limit):
        self.response = response
        self.limit = limit
        self.hash = hashlib.sha256()
        self.size = 0

    def readable(self):
        return True

    def readinto(self, buffer):
        block = self.response.read(len(buffer))
        self.size += len(block)
        if self.size > self.limit:
            raise ValueError("Download exceeded bound")
        self.hash.update(block)
        buffer[:len(block)] = block
        return len(block)


def clean(value):
    return " ".join((value or "").split())


def is_organisation(value):
    return bool(LEGAL_ENTITY.match(value)) and not PERSONAL_PATTERN.search(value)


def licence_row(row, source, _matcher):
    organisation = clean(row["ชื่อสถานที่"])
    province = clean(row["จังหวัด"])
    if not is_organisation(organisation):
        return None
    return {"organisation_th": organisation, "organisation_en": None,
            "province_th": province if re.fullmatch(r"[ก-๙ ]+", province) else None,
            "role": source["role"], "licence_type": source["licence_type"]}


def award_row(row, source, matcher):
    title = row.get("ชื่อโครงการจัดซื้อจัดจ้าง", row.get("ชื่อโครงการ")) or ""
    matches = matcher.find(title) if DRUG_SCOPE.search(title) else []
    scope = DRUG_SCOPE.search(title)
    if not matches and not scope:
        return None
    project_id = clean(row["รหัสโครงการ"])
    amount = clean(row.get("ราคาที่ตกลงซื้อ / จ้าง ซึ่งรวมทุกสัญญาในโครงการ (บาท)", row.get("ราคาตกลงซื้อ/จ้าง"))).replace(",", "")
    fiscal_year = source["fiscal_year_be"]
    if clean(row["ปีงบประมาณ"]) != str(fiscal_year) or not re.fullmatch(r"[0-9]{8,12}", project_id):
        return None
    signed = clean(row.get("วันที่ลงนามในสัญญา", row.get("วันที่ลงนามสัญญา")))
    if not re.fullmatch(r"(?:\d{1,2} (?:ม\.ค\.|ก\.พ\.|มี\.ค\.|เม\.ย\.|พ\.ค\.|มิ\.ย\.|ก\.ค\.|ส\.ค\.|ก\.ย\.|ต\.ค\.|พ\.ย\.|ธ\.ค\.) \d{2,4}|\d{1,4}[-/]\d{1,2}[-/]\d{1,4}(?: 00:00:00)?)", signed):
        return None
    if not re.fullmatch(r"\d{1,15}(?:\.\d{1,2})?", amount):
        return None
    keys = sorted({item["drug_id"] for item in matches})
    agency = clean(row["ชื่อหน่วยงาน"])
    winner = clean(row.get("ชื่อผู้ชนะการเสนอราคา", row.get("ชื่อผู้ชนะ")))
    return {"project_id": project_id, "territory": "TH", "fiscal_year_be": fiscal_year,
            "signed_date_source": signed, "agreed_project_thb": amount,
            "organisation_buyer": agency if is_organisation(agency) else None,
            "organisation_winner": winner if is_organisation(winner) else None,
            "scope_text": scope[0] if scope else None, "matches": matches,
            "match_state": ("candidate" if len(keys) == 1 else "ambiguous" if keys else "unknown"),
            "confirmed": False, "ingredient_allocated_thb": None}


def project(response, stream, source, roster):
    mode = source["projection"]
    mapper = {"licensees": licence_row, "awards": award_row}[mode]
    required = ({"ชื่อสถานที่", "จังหวัด"} if mode == "licensees" else
                {"รหัสโครงการ", "ชื่อหน่วยงาน", "ปีงบประมาณ"})
    award_columns = (
        {"ชื่อโครงการจัดซื้อจัดจ้าง", "ชื่อผู้ชนะการเสนอราคา",
         "ราคาที่ตกลงซื้อ / จ้าง ซึ่งรวมทุกสัญญาในโครงการ (บาท)", "วันที่ลงนามในสัญญา"},
        {"ชื่อโครงการ", "ชื่อผู้ชนะ", "ราคาตกลงซื้อ/จ้าง", "วันที่ลงนามสัญญา"},
    )
    matcher = Matcher(*pack_identity(roster)) if mode == "awards" else None
    raw = HashedResponse(response, source["max_bytes"])
    counts = {"input_rows": 0, "retained_rows": 0}
    with io.TextIOWrapper(io.BufferedReader(raw), encoding="utf-8-sig", newline="") as lines:
        rows = csv.DictReader(lines)
        headers = set(rows.fieldnames or [])
        if not required <= headers or (
            mode == "awards" and not any(columns <= headers for columns in award_columns)
        ):
            raise ValueError(f"Unexpected {mode} CSV schema")
        for row in rows:
            counts["input_rows"] += 1
            if projected := mapper(row, source, matcher):
                projected["locator"] = f"csv:line-ending:{rows.line_num}"
                stream.write((json.dumps(projected, ensure_ascii=False, sort_keys=True) + "\n").encode())
                counts["retained_rows"] += 1
    return dict(counts, source_size_bytes=raw.size, source_sha256=raw.hash.hexdigest())
