"""Render the selected preparation editions from an approved offline pack."""
import argparse
from base64 import b64encode
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from html import escape
from io import BytesIO
import json
import os
from pathlib import Path
import re
from string import Template
import subprocess
import unicodedata

from pypdf import PdfWriter
from pypdf.generic import ArrayObject, ContentStream, DictionaryObject, NameObject, TextStringObject
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

from content import BUILDERS, ROUTES, Span, edition
from sources import ROOT, Inputs, regular, sha

HERE = Path(__file__).resolve().parent
REVISION = "0.1"
WEASY_VERSION = "WeasyPrint version 69.0"
FONTS = {
    "latin": ("source-sans-3-latin-wght-normal.woff2",
              "19143dca075972bc84e3fd9eab7416dd40cc565dccb2435a044bdfabe060c7d5"),
    "thai": ("noto-sans-thai-thai-wght-normal.woff2",
             "1f5a173641bbcb3ca4fb0a986858b6b07f8cd5dd2ed61236b40548c7a3c7292f"),
}
# The two web fonts hold Latin and Thai only. Drug names, trial titles and claims also use Greek letters,
# comparison signs and a drawn double bond. These unmodified open fonts supply those characters.
EXTRA_FONTS = {
    "symbols": ("SourceSans3VF-Upright.ttf",
                "1147db9a3f0edd4956068de77930148acce2742dd76d57f7239b2b1c687ac63f",
                (range(0x100, 0x250), range(0x370, 0x400), range(0x2000, 0x2300))),
    "drawing": ("DejaVuSans.ttf", "3fdf69cabf06049ea70a00b5919340e2ce1e6d02b0cc3c4b44fb6801bd1e0d22",
                (range(0x2266, 0x2268), range(0x2500, 0x2580))),
}
REPLACEMENTS = {"—", "·"}
FORBIDDEN = re.compile(r"\b(?:chance|probabilit(?:y|ies))\b|ความน่าจะเป็น", re.I)
CITATION = re.compile(r"\[(\d+)\]")
# A long chemical name or sequence stays in one piece: cut at each letter group it could not wrap.
LATIN_LABEL = re.compile(r"([!-~\u0370-\u03ff]{25,}|[A-Za-z][A-Za-z0-9]*(?: (?![!-~\u0370-\u03ff]{25,})[A-Za-z0-9]+)*)")


def text_value(value):
    # Explicit decomposition preserves sara am in the Thai font's PDF Unicode map.
    return "".join(unicodedata.normalize("NFKD", char) if char == "ำ" else char for char in value)


@lru_cache
def printable():
    covered = set()
    for name, _ in FONTS.values():
        with TTFont(ROOT / "app/src/assets/fonts" / name) as face:
            covered.update(face.getBestCmap())
    for name, _, blocks in EXTRA_FONTS.values():
        with TTFont(HERE / "fonts" / name) as face:
            covered.update(set(face.getBestCmap()).intersection(set().union(*blocks)))
    return covered


def clean(value):
    # Shaping uses the canonical form, for example the letter for the angstrom sign.
    missing = {char for char in unicodedata.normalize("NFC", text_value(value))
               if ord(char) not in printable() and unicodedata.category(char) not in ("Cc", "Cf", "Zs")}
    if missing:
        raise ValueError(f"No font can print: {' '.join(sorted(missing))}")
    if REPLACEMENTS.intersection(value) or FORBIDDEN.search(value):
        raise ValueError(f"Disallowed wording: {value[:100]}")
    return escape(text_value(value))


def localized(value, lang):
    if lang == "en":
        return clean(value)
    return "".join(f'<span lang="en">{clean(part)}</span>' if index % 2 else clean(part)
                   for index, part in enumerate(LATIN_LABEL.split(value)))


def parts_html(parts, lang):
    output = []
    for part in parts:
        if isinstance(part, Span):
            value = clean(part.value)
            output.append(f'<span lang="{part.lang}">{value}</span>' if part.lang != lang else value)
        else:
            output.append(localized(part, lang))
    return " ".join(output)


def figure_html(doc, args):
    eligible, capacity, ref = args
    alt = doc.tr(f"{capacity} review slots for {eligible} eligible candidates",
                 f"โควตาทบทวน {capacity} จาก {eligible} รายการ")
    width = 1000 * capacity / eligible
    image = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 80"
                    preserveAspectRatio="none">
                    <path d="M0,0h1000v80H0z" fill="#edf0f2"/>
                    <path d="M0,0h{width:.3f}v80H0z" fill="#20394f"/>
                </svg>"""
    uri = b64encode(image.encode()).decode()
    caption = clean(doc.tr("Figure 1. Review capacity as a share of the eligible roster.",
                           "รูปที่ 1 สัดส่วนโควตาทบทวนต่อรายการที่เข้าเกณฑ์"))
    return (f'<figure><img src="data:image/svg+xml;base64,{uri}" alt="{clean(alt)}">'
            f'<figcaption>{caption} {clean(doc.cutoff)} {clean(ref)}</figcaption></figure>')


@lru_cache
def stylesheet():
    fonts = {}
    notices = []
    directory = ROOT / "app/src/assets/fonts"
    for script, (name, digest) in FONTS.items():
        raw = regular(directory / name, 128 * 1024)
        if sha(raw) != digest:
            raise ValueError(f"Font does not match its pin: {name}")
        notice = "SourceSans3" if script == "latin" else "NotoSansThai"
        notices.append((directory / f"OFL-{notice}.txt").read_text(encoding="utf-8"))
        for style, weight in (("regular", 400), ("bold", 700)):
            with TTFont(BytesIO(raw), recalcTimestamp=False) as variable:
                face = instantiateVariableFont(variable, {"wght": weight}, updateFontNames=True)
                face.flavor = None
                binary = BytesIO()
                face.save(binary)
            fonts[f"{script}_{style}"] = "data:font/ttf;base64," + b64encode(binary.getvalue()).decode()
    notices.append((HERE / "fonts/LICENSE-DejaVu.txt").read_text(encoding="utf-8"))
    for script, (name, digest, blocks) in EXTRA_FONTS.items():
        raw = regular(HERE / "fonts" / name, 1024 * 1024)
        if sha(raw) != digest:
            raise ValueError(f"Font does not match its pin: {name}")
        for style, weight in (("regular", 400), ("bold", 700)):
            with TTFont(BytesIO(raw), recalcTimestamp=False) as face:
                if "fvar" in face:
                    face = instantiateVariableFont(face, {"wght": weight}, updateFontNames=True)
                subset = Subsetter(Options(notdef_outline=True))
                # A space next to a symbol is set in the same font as the symbol.
                subset.populate(unicodes={0x20, 0xA0}.union(*blocks))
                subset.subset(face)
                binary = BytesIO()
                face.save(binary)
            fonts[f"{script}_{style}"] = "data:font/ttf;base64," + b64encode(binary.getvalue()).decode()
    css = Template((HERE / "print.css").read_text(encoding="utf-8")).substitute(fonts)
    return "/*\n" + "\n\n".join(notices) + "\n*/\n" + css


def html(doc):
    live = getattr(doc, "live", False)

    def local(parts):
        body = parts_html(parts, doc.lang)
        # Citation numbers lead to the source register.
        return CITATION.sub(lambda m: f'<a class="cite" href="#source-{m[1]}">{m[0]}</a>', body) if live and doc.kind != "portfolio" else body

    blocks = []
    for index, (tag, value) in enumerate(doc.blocks, 1):
        if tag == "table":
            headings, rows = value
            ids = [f"table-{index}-column-{column}" for column in range(1, len(headings) + 1)]
            headers = "".join(f'<th id="{key}" scope="col">{localized(title, doc.lang)}</th>'
                              for key, title in zip(ids, headings, strict=True))
            data = "".join(
                "<tr>" + "".join(f'<td headers="{key}">{local([cell])}</td>'
                                 for key, cell in zip(ids, row, strict=True)) + "</tr>" for row in rows)
            blocks.append(f"<table><thead><tr>{headers}</tr></thead><tbody>{data}</tbody></table>")
        elif tag == "pagebreak":
            blocks.append('<div class="pagebreak"></div>')
        elif tag == "patent":
            blocks.append(f'<p class="patent"><strong>{localized(value[0], doc.lang)}</strong> {local(value[1])}</p>')
        elif tag == "notes":
            blocks.append('<div class="notes"></div>')
        elif tag == "figure":
            blocks.append(figure_html(doc, value))
        else:
            body = local(value) if tag == "p" else localized(value, doc.lang)
            blocks.append(f"<{tag}>{body}</{tag}>")

    if doc.sources:
        blocks.append(f'<h2>{clean(doc.tr("Source register", "ทะเบียนแหล่งข้อมูล"))}</h2>')
    if live and doc.kind != 'portfolio':
        groups = {}
        for index, (issuer, version, locator, url, rights, _) in enumerate(doc.sources, 1):
            groups.setdefault((issuer, version, rights), []).append((index, locator, url if url and url.startswith("https://") else None))
        for (issuer, version, rights), entries in groups.items():
            label = clean(f"{issuer} / {version}")
            urls = {url for _, _, url in entries}
            if len(urls) == 1 and None not in urls:
                label = f'<a href="{escape(entries[0][2])}" lang="en">{label}</a>'
            items = []
            for index, locator, url in entries:
                text = localized(f"[{index}] {locator}", doc.lang)
                if len(urls) > 1 and url:
                    text = f'<a href="{escape(url)}" lang="en">{clean(f"[{index}] {locator}")}</a>'
                items.append(f'<span id="source-{index}">{text}</span>')
            blocks.append(f'<p class="source">{label} / {localized(rights, doc.lang)}<br>{"; ".join(items)}</p>')
    for index, source in enumerate(doc.sources if not live or doc.kind == 'portfolio' else [], 1):
        if live:
            issuer, version, locator, url, rights, digest = source
            label = clean(f"[{index}] {issuer} / {version}")
            if url and url.startswith("https://"):
                label = f'<a href="{escape(url)}" lang="en">{label}</a>'
            blocks.append(f'<p class="source">{label}<br>{localized(f"{locator} / {rights}", doc.lang)}</p>')
            continue
        source_id, issuer, version, locator, digest, url = source
        label = clean(f'[{index}] {source_id} / {issuer} / {version}')
        if url and url.startswith("https://"):
            label = f'<a href="{escape(url)}">{label}</a>'
        detail = clean(f'{locator} / SHA-256 {digest}')
        blocks.append(f'<p class="source" lang="en">{label}<br>{detail}</p>')

    control = local([doc.tr("Release date", "วันที่เผยแพร่ข้อมูล"), Span(doc.issue, "en"),
                     doc.tr("Evidence cutoff", "วันตัดข้อมูล"), Span(doc.cutoff, "en"),
                     doc.tr("Release", "รุ่นข้อมูล"), Span(doc.release, "en"),
                     doc.tr("Preparation draft", "ร่างสำหรับเตรียมงาน")])
    if live:
        control = local([doc.tr("Evidence cutoff", "วันตัดข้อมูล"), Span(doc.cutoff, "en"),
                         doc.tr("Release", "รุ่นข้อมูล"), Span(doc.release, "en")])
    template = Template((HERE / "document.html").read_text(encoding="utf-8"))
    return template.substitute(
        lang=doc.lang, kind=doc.kind + (" live" if live else ""), title=clean(doc.title), heading=localized(doc.title, doc.lang),
        id=doc.document_id, revision=REVISION,
        timestamp=f"{doc.issue}T00:00:00Z", stylesheet=stylesheet(),
        page=clean(doc.tr("Page ", "หน้า ")), of=clean(doc.tr(" of ", " จาก ")),
        control=control, body="\n".join(blocks),
    )


def structure_nodes(node):
    node = node.get_object() if hasattr(node, "get_object") else node
    if isinstance(node, list):
        for child in node:
            yield from structure_nodes(child)
    elif isinstance(node, dict):
        yield node
        yield from structure_nodes(node.get("/K"))


def stabilize_table_ids(root):
    # WeasyPrint 69 uses process-local layout box identities for table headers.
    nodes = list(structure_nodes(root))
    mapping = {}
    names = ArrayObject()
    for node in nodes:
        if node.get("/S") != "/TH":
            continue
        old_id = node["/ID"]
        if old_id in mapping:
            raise ValueError("Duplicate source table header ID")
        header_id = TextStringObject(f"mw-th-{len(mapping) + 1:06d}")
        mapping[old_id] = header_id
        node[NameObject("/ID")] = header_id
        names.extend([header_id, node.indirect_reference])
    if not names:
        return
    root[NameObject("/IDTree")] = DictionaryObject({NameObject("/Names"): names})
    for node in nodes:
        if node.get("/S") == "/TD":
            table = node["/A"]
            table[NameObject("/Headers")] = ArrayObject(mapping[value] for value in table["/Headers"])


def tag_text_languages(writer):
    # WeasyPrint 69 creates a marked text span per layout run but omits its language.
    parent_tree = writer.root_object["/StructTreeRoot"]["/ParentTree"]["/Nums"]
    page_parents = dict(zip(parent_tree[::2], parent_tree[1::2]))
    for page in writer.pages:
        parents = page_parents[page["/StructParents"]]
        font_languages = {}
        for name, font in page["/Resources"]["/Font"].items():
            family = re.sub("[^a-z]", "", str(font.get_object()["/BaseFont"]).lower())
            if "notosansthai" in family:
                font_languages[name] = "th"
            elif "sourcesans" in family:
                font_languages[name] = "en"
        active_marks, languages = [], {}
        font_stack = []
        language = None
        for operands, operator in ContentStream(page.get_contents(), writer).operations:
            if operator == b"q":
                font_stack.append(language)
            elif operator == b"Q":
                language = font_stack.pop()
            elif operator in (b"BDC", b"BMC"):
                active_marks.append(operands[1].get("/MCID") if operator == b"BDC" else None)
            elif operator == b"EMC":
                active_marks.pop()
            elif operator == b"Tf":
                language = font_languages.get(operands[0])
            elif operator in (b"Tj", b"TJ") and active_marks and active_marks[-1] is not None and language:
                languages.setdefault(active_marks[-1], set()).add(language)
        for mcid, seen in languages.items():
            node = parents[mcid].get_object()
            if node.get("/S") == "/Span":
                node[NameObject("/Lang")] = TextStringObject("th" if "th" in seen else "en")


def finalize_pdf(intermediate, output):
    writer = PdfWriter(clone_from=intermediate)
    metadata = writer.root_object["/Metadata"]
    xmp = metadata.get_data()
    closing = b"</rdf:RDF>"
    if xmp.count(closing) != 1:
        raise ValueError("Unexpected renderer XMP")
    metadata.set_data(xmp.replace(closing, (HERE / "ua-xmp.xml").read_bytes() + closing))
    tag_text_languages(writer)
    stabilize_table_ids(writer.root_object["/StructTreeRoot"])
    # PDF/UA readers need a description on the annotation, independent of the visible link.
    for page in writer.pages:
        for annotation in page.get("/Annots", ()):
            link = annotation.get_object()
            action = link.get("/A")
            if link.get("/Subtype") == "/Link" and action and action.get("/URI"):
                link[NameObject("/Contents")] = TextStringObject(f'Source record: {action["/URI"]}')
    # Recompute both identifiers from the canonical content with the pinned pypdf API.
    writer._ID = None
    writer.generate_file_identifiers()
    writer.write(output)


def render_one(doc, weasy, out):
    stem = f"{doc.kind}.{doc.lang}"
    entry = out / f"{stem}.html"
    entry.write_text(html(doc), encoding="utf-8", newline="\n")
    intermediate = out / f".{stem}.working.pdf"
    final = out / f"{stem}.pdf"
    try:
        environment = os.environ | {"FONTCONFIG_FILE": str(HERE / "fontconfig.xml")}
        subprocess.run([str(weasy), "--pdf-variant", "pdf/a-2u", "--pdf-tags",
                        str(entry), str(intermediate)], env=environment, check=True)
        finalize_pdf(intermediate, final)
    finally:
        intermediate.unlink(missing_ok=True)
    data = regular(final, 8 * 1024 * 1024)
    return final.name, {"sha256": sha(data), "size_bytes": len(data)}


def render(pack, weasy, out, horizon=24, drug="U:NDU3J18APO", route="counsel", kinds=BUILDERS,
           languages=("en", "th"), jobs=3):
    version = subprocess.check_output([str(weasy), "--version"], text=True).strip()
    if version != WEASY_VERSION:
        raise ValueError(f"Expected {WEASY_VERSION}, found {version}")
    inputs = Inputs(pack, horizon)
    out.mkdir(parents=True, exist_ok=True)
    if any(out.iterdir()):
        raise ValueError("Choose an empty output directory")
    docs = [edition(inputs, kind, lang, drug, route)
            for kind in dict.fromkeys(kinds) for lang in dict.fromkeys(languages)]
    stylesheet()
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        output = dict(pool.map(lambda doc: render_one(doc, weasy, out), docs))
    control = {"revision": REVISION, "pack_manifest_sha256": inputs.digest, "release_cutoff": inputs.cutoff,
               "created_utc": f"{inputs.issue}T00:00:00Z", "horizon": horizon, "drug_id": drug,
               "letter_route": route, "renderer": version, "sources": inputs.ledger,
               "fonts": dict(FONTS.values()) | {name: digest for name, digest, _ in EXTRA_FONTS.values()}, "outputs": output}
    (out / "manifest.json").write_text(json.dumps(control, indent=2, sort_keys=True) + "\n",
                                       encoding="utf-8", newline="\n")
    return control


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--pack", type=Path, required=True)
    args.add_argument("--weasy", type=Path, required=True)
    args.add_argument("--out", type=Path, required=True)
    args.add_argument("--horizon", type=int, choices=(12, 24), default=24)
    args.add_argument("--drug", default="U:NDU3J18APO")
    args.add_argument("--route", choices=ROUTES, default="counsel")
    args.add_argument("--kind", choices=BUILDERS, action="append")
    args.add_argument("--language", choices=("en", "th"), action="append")
    args.add_argument("--jobs", type=int, choices=(1, 2, 3), default=3)
    options = args.parse_args()
    result = render(options.pack.resolve(), options.weasy.resolve(), options.out.resolve(), options.horizon,
                    options.drug, options.route, options.kind or BUILDERS, options.language or ("en", "th"),
                    options.jobs)
    print(f'Rendered {len(result["outputs"])} editions')


if __name__ == "__main__":
    main()
