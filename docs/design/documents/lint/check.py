"""Check the ten frozen specimens and report extraction results by parser."""
import argparse
import hashlib
import json
import re
import unicodedata
from pathlib import Path

import pymupdf
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
KINDS = {"dossier": 2, "fto": 2, "investment": 2, "letter": 3, "portfolio": 2}
LOCALES = ("en", "th")
FIELDS = {
    "en": ("Document ID", "Version and language", "Issue date", "Prepared by",
           "Prepared for", "Distribution", "Revision history"),
    "th": ("รหัสเอกสาร", "ฉบับและภาษา", "วันที่จัดทำ", "จัดทำโดย",
           "จัดทำเพื่อ", "การแจกจ่าย", "ประวัติการแก้ไข"),
}
BOILERPLATE = ("it is important to note", "in today's fast-paced", "key insights",
               "เป็นที่ทราบกันดีว่า", "กล่าวโดยสรุปแล้วว่า")
NUMBER_PATTERN = re.compile(
    r"(?:ทะเบียนตำรับยาเลขที่|registration (?:no\.?|number)|(?:patent|application) no\.?)"
    r"\s*[:#]?\s*[A-Z]*\d|\b(?:TH|WO|US)\s*\d{5,}", re.I
)
FOOTER = {"en": ("Page", "of"), "th": ("หน้า", "จาก")}
ROUTES = ("DIP", "FDA", "COUNSEL")


def norm(text):
    return re.sub(r"\s+", "", unicodedata.normalize("NFC", text))


def check_source(html, kind, lang, fixture_sha, template):
    issues = []
    visible = re.sub(r"<[^>]+>", "", html)
    if re.search(r"[\u2014\u00b7\U0001f300-\U0001faff]", visible):
        issues.append("Forbidden mark or emoji")
    if any(phrase in visible.lower() for phrase in BOILERPLATE):
        issues.append("Banned boilerplate")
    if NUMBER_PATTERN.search(visible):
        issues.append("Unconfirmed registration or patent identifier pattern")
    if '<html lang="' + lang + '"' not in html or 'class="scope"' not in html:
        issues.append("Missing edition language or scope notice")
    for field in FIELDS[lang]:
        if field not in visible:
            issues.append(f"Missing document-control field: {field}")
    if template["id"] not in html or fixture_sha not in html:
        issues.append("Control ID or canonical fixture digest missing")
    figures = re.findall(r"<figure>.*?</figure>", html, flags=re.S)
    if kind == "portfolio" and len(figures) != 1:
        issues.append("Expected one portfolio figure")
    for fig in figures:
        if not all(term in fig for term in ("<figcaption>", 'class="source-note"', "P01", "29 ")):
            issues.append("Figure needs caption, source and retrieval date")
    if kind == "letter":
        signatures = re.findall(r'<div class="signature-line">(.*?)</div>', html, flags=re.S)
        expected = ("[Name and title confirmed by authorised signer]" if lang == "en"
                    else "[ชื่อและตำแหน่งที่ผู้ลงนามยืนยัน]")
        route_pattern = r'data-route="([^"]+)"'
        if signatures != [""] * len(ROUTES) or html.count(expected) != len(ROUTES):
            issues.append("Unexpected signature content")
        if tuple(re.findall(route_pattern, html)) != ROUTES:
            issues.append("Missing or unordered hand-off variant")
        control_sections = re.findall(r'<section class="review-copy">(.*?)</section>', html, re.S)
        if len(control_sections) != len(ROUTES):
            issues.append("Missing route control record")
        for section in control_sections:
            if any(field not in section for field in FIELDS[lang]) or fixture_sha not in section:
                issues.append("Hand-off variant missing document controls")
    return issues


def verify_text(text, expected, lang, index, total, doc_id):
    prefix, between = FOOTER[lang]
    page_number = norm(f"{prefix} {index} {between} {total}")
    identity = norm(f"{doc_id} / 0.1")
    cleaned = norm(text)
    complete_footer = page_number in cleaned and identity in cleaned
    body = cleaned.replace(page_number, "", 1).replace(identity, "", 1)
    return body == norm(expected), complete_footer


def check_document(stem, pages, fixture_sha, raster_dir):
    kind, lang = stem.split(".")
    source = (ROOT / "html" / f"{stem}.html").read_text(encoding="utf-8")
    template = json.loads((ROOT / "templates/index.json").read_text(encoding="utf-8"))[stem]
    ident = template["id"]
    issues = check_source(source, kind, lang, fixture_sha, template)
    path = ROOT / "pdf" / f"{stem}.pdf"
    pdf_bytes = path.read_bytes()
    if len(pdf_bytes) >= 600_000:
        issues.append("PDF reaches 600 KB size limit")
    if re.search(rb"(?:file:/+|/Users/|/Desktop/myProject)", pdf_bytes, re.I):
        issues.append("Local address in PDF bytes")
    other = PdfReader(path)
    catalog = other.root_object
    if catalog.get("/Lang") != lang or not catalog.get("/StructTreeRoot"):
        issues.append("Missing document language or tag tree")
    if other.metadata.title != template["title"]:
        issues.append("PDF title differs from template")
    if len(other.pages) != KINDS[kind] or len(pages) != KINDS[kind]:
        issues.append("Unexpected number of pages")
    mupdf_pages, pypdf_pages, pypdf_nuls = [], [], []
    with pymupdf.open(path) as pdf:
        for index, page in enumerate(pdf, 1):
            if abs(page.rect.width - 595.28) > 1.5 or abs(page.rect.height - 841.89) > 1.5:
                issues.append(f"Page {index} is not A4")
            fonts = page.get_fonts()
            if not fonts or any("Sarabun" not in font[3] or not pdf.extract_font(font[0])[3]
                                for font in fonts):
                issues.append(f"Page {index} has a missing, non-embedded or unapproved font")
            margins = (30, 20, 25, 22) if kind == "letter" else (24, 21, 21, 20)
            left, right, top, bottom = [mm * 72 / 25.4 for mm in margins]
            for x0, y0, x1, y1, *_ in page.get_text("words"):
                if not page.rect.contains(pymupdf.Rect(x0, y0, x1, y1)):
                    issues.append(f"Text outside page {index}")
                    break
                if (y0 < page.rect.height - bottom and
                    (x0 < left - 1 or x1 > page.rect.width - right + 1 or y0 < top - 1
                     or y1 > page.rect.height - bottom + 1)):
                    issues.append(f"Body text crosses print margin on page {index}")
                    break
            for link in page.get_links():
                if link.get("kind") in (pymupdf.LINK_LAUNCH, pymupdf.LINK_GOTOR):
                    issues.append(f"Local link on page {index}")
            if raster_dir:
                page.get_pixmap(dpi=144, alpha=False).save(raster_dir / f"{stem}-{index}.png")
            if index > len(pages):
                continue
            mu = page.get_text()
            py = other.pages[index - 1].extract_text()
            mu_match, mu_footer = verify_text(mu, pages[index - 1], lang, index, len(pages), ident)
            py_match, py_footer = verify_text(py, pages[index - 1], lang, index, len(pages), ident)
            mupdf_pages.append(mu_match and mu_footer)
            pypdf_pages.append(py_match and py_footer)
            pypdf_nuls.append(py.count(chr(0)))
    return {"sample": stem, "bytes": len(pdf_bytes), "pages": len(other.pages),
            "sha256": hashlib.sha256(pdf_bytes).hexdigest(), "lint_issues": issues,
            "mupdf_exact": mupdf_pages, "pypdf_exact": pypdf_pages, "pypdf_nuls": pypdf_nuls}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("render_record", type=Path)
    parser.add_argument("--raster-dir", type=Path)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--strict", action="store_true", help="Require parity in both parsers")
    args = parser.parse_args()
    if args.raster_dir:
        args.raster_dir.mkdir(parents=True, exist_ok=True)
    source = json.loads(args.render_record.read_text(encoding="utf-8"))
    fixture_sha = hashlib.sha256((ROOT / "data/sample.json").read_bytes()).hexdigest()
    results = []
    for kind in KINDS:
        for lang in LOCALES:
            stem = f"{kind}.{lang}"
            results.append(check_document(stem, source["pages"][stem], fixture_sha, args.raster_dir))
    record = {"chromium": source["chromium"], "mupdf": pymupdf.VersionBind,
              "pypdf": __import__("pypdf").__version__, "results": results}
    output = json.dumps(record, ensure_ascii=False, indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf-8")
    for result in results:
        print(f'{result["sample"]}: {result["pages"]} pages, {result["bytes"]} bytes, '
              f'lint={result["lint_issues"]}, MuPDF={result["mupdf_exact"]}, '
              f'pypdf={result["pypdf_exact"]}, nulls={result["pypdf_nuls"]}')
    return int(any(row["lint_issues"] or not all(row["mupdf_exact"]) or
                   (args.strict and not all(row["pypdf_exact"])) for row in results))


if __name__ == "__main__":
    raise SystemExit(main())

