"""Check the final PDF bytes with independent extractors and veraPDF."""
import argparse
import json
from pathlib import Path
import re
import subprocess
import unicodedata
import xml.etree.ElementTree as ET

import pymupdf
from pypdf import PdfReader

from content import NOTICE, Span, edition
from render import FORBIDDEN, REPLACEMENTS, REVISION, structure_nodes
from sources import Inputs, sha


def normalized(value):
    return "".join(unicodedata.normalize("NFKD", value).split())


def expected(doc):
    for tag, value in doc.blocks:
        if tag == "h2":
            yield value
        elif tag == "p":
            yield " ".join(part.value if isinstance(part, Span) else part for part in value)
        elif tag == "table":
            headings, rows = value
            yield from headings
            for row in rows:
                for item in row:
                    yield item.value if isinstance(item, Span) else item
    for source_id, _, _, locator, digest, _ in doc.sources:
        yield source_id
        yield locator
        yield digest


def embedded_families(reader):
    names = set()
    for page in reader.pages:
        for ref in page["/Resources"].get("/Font", {}).get_object().values():
            font = ref.get_object()
            descendants = font.get("/DescendantFonts")
            descendant = descendants[0].get_object() if descendants else font
            descriptor = descendant.get("/FontDescriptor", {}).get_object()
            assert any(key in descriptor for key in ("/FontFile", "/FontFile2", "/FontFile3")), font
            name = str(font["/BaseFont"])
            assert re.match(r"/[A-Z]{6}\+", name), f"Expected a subset font: {name}"
            assert "/ToUnicode" in font, f"Missing ToUnicode on {name}"
            names.add(re.sub("[^a-z0-9]", "", name.split("+", 1)[1].lower()))
    return names


def inspect(path, doc, raster_dir=None):
    reader = PdfReader(path)
    root = reader.root_object
    assert root["/Lang"] == doc.lang
    assert root["/MarkInfo"]["/Marked"]
    assert root["/ViewerPreferences"]["/DisplayDocTitle"]
    assert normalized(reader.metadata.title) == normalized(doc.title)
    assert reader.metadata.creation_date.isoformat().startswith(doc.issue + "T00:00:00")
    assert reader.metadata.modification_date == reader.metadata.creation_date
    structure = root["/StructTreeRoot"]
    nodes = list(structure_nodes(structure))
    assert sum(node.get("/S") == "/H1" for node in nodes) == 1
    number_by_page = {page.indirect_reference.idnum: number for number, page in enumerate(reader.pages)}
    tagged_pages = [number_by_page[node.raw_get("/Pg").idnum] for node in nodes if "/Pg" in node]
    assert tagged_pages == sorted(tagged_pages), "Structure tree moves backwards through pages"
    if doc.lang == "th":
        assert any(node.get("/Lang") == "en" for node in nodes), "English span language missing"
        assert any(node.get("/Lang") == "th" for node in nodes), "Thai span language missing"
    if doc.kind == "portfolio":
        assert any(node.get("/S") == "/Figure" and node.get("/Alt") for node in nodes), "Figure alt missing"
    if any(tag == "table" for tag, _ in doc.blocks):
        headers = {node["/ID"] for node in nodes if node.get("/S") == "/TH"}
        assert headers and headers == set(structure["/IDTree"]["/Names"][::2]), "Table headers missing"
        cells = [node["/A"]["/Headers"] for node in nodes if node.get("/S") == "/TD"]
        assert cells and all(cell and all(ref in headers for ref in cell) for cell in cells)
    font_names = embedded_families(reader)
    assert any("sourcesans3" in name for name in font_names), font_names
    if doc.lang == "th":
        assert any("notosansthai" in name for name in font_names), font_names
    assert all("sourcesans3" in name or "notosansthai" in name for name in font_names), font_names

    with pymupdf.open(path) as pdf:
        mu = [page.get_text() for page in pdf]
        py = [page.extract_text() for page in reader.pages]
        for engine, pages in (("MuPDF", mu), ("pypdf", py)):
            raw = "\n".join(pages)
            assert not ({"\x00", "\ufffd"} | REPLACEMENTS).intersection(raw), engine
            assert not FORBIDDEN.search(raw), engine
            all_text = normalized(raw)
            for value in expected(doc):
                assert normalized(value) in all_text, f"{engine} missing text: {value}"
            headings = [doc.title] + [value for tag, value in doc.blocks if tag == "h2"]
            cursor = 0
            for heading in headings:
                found = all_text.find(normalized(heading), cursor)
                assert found >= 0, f"{engine} heading is out of order: {heading}"
                cursor = found + len(normalized(heading))
            if doc.kind == "fto" or (doc.kind == "letter" and doc.route in {"counsel", "dip"}):
                assert normalized(NOTICE) in all_text, engine
            if doc.kind == "dossier" and any("M3" in str(v) for _, v in doc.blocks):
                label = doc.tr("Model estimate (M3)", "ค่าประมาณจากแบบจำลอง (M3)")
                assert normalized(label) in all_text, engine

        table_pages = 0
        if doc.kind == "portfolio":
            headers, rows = next(args for tag, args in doc.blocks if tag == "table")
            identifiers = [normalized(row[1].value) for row in rows]
            laid_out = [normalized(page) for page in mu]
            queue_order = []
            for candidate in identifiers:
                matches = [(number, page.index(candidate)) for number, page in enumerate(laid_out)
                           if candidate in page]
                assert len(matches) == 1, f"Split or repeated row: {candidate}"
                queue_order.append(matches[0])
            assert queue_order == sorted(queue_order), "The printed queue changed the selected order"
            for page in laid_out:
                if any(candidate in page for candidate in identifiers):
                    table_pages += 1
                    assert all(normalized(header) in page for header in headers), "Missing repeated header"
            assert table_pages > 1, "The real queue must exercise pagination"

        for number, page in enumerate(pdf, 1):
            assert abs(page.rect.width - 595.28) < 0.1 and abs(page.rect.height - 841.89) < 0.1
            footer = doc.tr(f"Page {number} of {len(pdf)}", f"หน้า {number} จาก {len(pdf)}")
            assert normalized(footer) in normalized(mu[number - 1])
            assert normalized(f"{doc.document_id} / {REVISION}") in normalized(mu[number - 1])
            for block in page.get_text("blocks"):
                if block[-1] == 0:
                    box = pymupdf.Rect(block[:4])
                    assert page.rect.contains(box), f"Page {number} text outside page: {block[4]}"
                    assert box.x0 >= 66 and box.x1 <= 538, f"Page {number} text outside horizontal body grid: {block[4]}"
                    is_footer = box.y0 > 785
                    assert box.y0 >= 55 and (box.y1 < 790 or is_footer), f"Page {number} text crosses page grid"
            if raster_dir:
                raster_dir.mkdir(parents=True, exist_ok=True)
                page.get_pixmap(dpi=144, alpha=False).save(raster_dir / f"{path.stem}-{number:02}.png")
        return {"pages": len(pdf), "table_pages": table_pages, "mupdf": "PASS",
                "pypdf": "PASS", "lint": "PASS"}


def validate(verapdf, paths, out):
    result = {path.name: {} for path in paths}
    exits = {}
    for flavor in ("2u", "ua1"):
        proc = subprocess.run([str(verapdf), "--format", "xml", "--flavour", flavor, *map(str, paths)],
                              capture_output=True, check=False)
        (out / f"verapdf-{flavor}.xml").write_bytes(proc.stdout)
        (out / f"verapdf-{flavor}.stderr.txt").write_bytes(proc.stderr)
        exits[flavor] = proc.returncode
        xml = ET.fromstring(proc.stdout)
        for job in xml.findall(".//job"):
            file = job.find("item/name")
            report = job.find("validationReport")
            if file is not None and report is not None:
                result[Path(file.text).name][flavor] = report.get("isCompliant") == "true"
    return result, exits


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pack", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--verapdf", type=Path, required=True)
    parser.add_argument("--raster-dir", type=Path)
    args = parser.parse_args()
    out = args.out.resolve()
    manifest = json.loads((out / "manifest.json").read_bytes())
    inputs = Inputs(args.pack.resolve(), manifest["horizon"])
    if inputs.digest != manifest["pack_manifest_sha256"]:
        raise ValueError("Different release than the rendered manifest")
    observations = {}
    paths = []
    for name, pin in manifest["outputs"].items():
        path = out / name
        paths.append(path)
        kind, lang = path.stem.split(".")
        doc = edition(inputs, kind, lang, manifest["drug_id"], manifest["letter_route"])
        try:
            data = path.read_bytes()
            assert sha(data) == pin["sha256"] and len(data) == pin["size_bytes"], "Output digest mismatch"
            observations[name] = inspect(path, doc, args.raster_dir)
        except AssertionError as error:
            observations[name] = {"lint": "FAIL", "error": str(error)}
    profile, exits = validate(args.verapdf.resolve(), paths, out)
    report = {"editions": observations, "veraPDF": profile, "exit_codes": exits}
    (out / "audit.json").write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2, ensure_ascii=False))
    return 0 if (all(value["lint"] == "PASS" for value in observations.values())
                 and all(value == {"2u": True, "ua1": True} for value in profile.values())
                 and exits == {"2u": 0, "ua1": 0}) else 1


if __name__ == "__main__":
    raise SystemExit(main())
