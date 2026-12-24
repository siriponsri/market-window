"""List Thai median prices and essential medicines for the pack's drugs.

A drug is matched by name only. A Thai name counts when it equals one of the drug's own names after counter-ion and
hydrate words are removed from its end. Esters, combinations and other wordings are left out, so a missing row
proves nothing.
"""
import argparse
from datetime import date
import hashlib
import json
from pathlib import Path
import re
import unicodedata

from us_products import write_lines

HERE = Path(__file__).resolve().parent
LAW = "https://www.wipo.int/wipolex/en/text/129762"
LICENSE = "Not a copyright work: Thai Copyright Act B.E. 2537, section 7"
# Words that name a counter-ion or water. Esters such as propionate, valerate and acetate are not here.
SALTS = frozenset("""hydrochloride dihydrochloride hydrobromide bromide chloride iodide sulfate sulphate bisulfate
    maleate tartrate bitartrate fumarate citrate phosphate succinate mesilate mesylate besilate besylate tosilate
    tosylate nitrate gluconate lactate malate xinafoate pamoate embonate hydrogen sodium disodium potassium calcium magnesium dihydrate
    monohydrate trihydrate hemihydrate hydrate anhydrous""".split())
# A name that would shrink to one of these is a mineral salt, so all its words stay.
MINERALS = frozenset("""aluminium aluminum ammonium barium bismuth calcium cobalt copper ferric ferrous gallium gold
    iron lithium magnesium manganese potassium rubidium selenium silver sodium strontium thallous zinc""".split())
CLASSES = {"b": "basic", "s": "supplemental", "ex": "exclusive", "R1": "restricted-1", "R2": "restricted-2"}  # PDF page 3
APPENDIX_1 = range(21, 129)  # PDF pages with the hospital list; later appendices hold herbal medicines and criteria
THAI = re.compile("[฀-๿]")


def words(name):
    """Split a name and drop its source tag. A name that joins ingredients gives no words."""
    text = unicodedata.normalize("NFKC", name).lower()
    if "+" in text or re.search(r"\band\b", text):
        return ()
    return tuple(re.findall(r"[\w-]+", re.sub(r"\[[^]]*\]", " ", text)))


def base(name):
    kept = full = words(name)
    while len(kept) > 1 and kept[-1] in SALTS:
        kept = kept[:-1]
    return full if len(kept) == 1 and kept[0] in MINERALS else kept


def thai_name(name):
    """The notes in round brackets of a Thai list are remarks. In a drug's own names they can be part of the name."""
    return base(re.sub(r"\([^)]*\)", " ", name))


def drug_names(pack):
    """Map every name of every single-ingredient drug to its key. A name that two drugs share is dropped.

    Names tagged [MI] are titles of Merck Index entries, which can cover a whole family: heparin for tinzaparin.
    """
    keys = {json.loads(line)["key"] for line in (pack / "roster.jsonl").read_text(encoding="utf-8").splitlines()}
    known = {f"U:{row['unii']}": [row["preferred_name"], *(item["name"] for item in row["synonyms"])]
             for row in json.loads((pack / "names.json").read_text(encoding="utf-8"))["rows"]}
    names = {}
    for key in sorted(keys):
        for name in known.get(key, [] if ":" in key else [key]):
            if base(name) and not name.endswith("[MI]"):
                names.setdefault(base(name), set()).add(key)
    return {name: next(iter(owners)) for name, owners in names.items() if len(owners) == 1}


def page_items(page_words):
    """Yield (name, form, class) from the words of one page: number, name, form at x 355 and class at x 520."""
    lines = []
    for x, y, text in sorted(((w[0], w[1], w[4]) for w in page_words), key=lambda w: (w[1], w[0])):
        if lines and abs(lines[-1][0] - y) < 4:
            lines[-1][1].append((x, text))
        else:
            lines.append((y, [(x, text)]))
    lines = [(y, sorted(line)) for y, line in lines]
    for index, (y, line) in enumerate(lines):
        group = [text for x, text in line if x > 520 and text in CLASSES]
        number = line[0][0] < 86 and re.fullmatch(r"\d+\.?", line[0][1])
        if not group or not number:
            if group:
                raise ValueError(f"Class without an item number: {line}")
            continue
        name = [text for x, text in line[1:] if x < 355]
        form = [text for x, text in line if 355 <= x <= 520]
        for next_y, following in lines[index + 1:]:
            left = [text for x, text in following if x < 355]
            if (next_y - y > 20 or following[0][0] < 86 or left and THAI.search(left[0])
                    or left and re.fullmatch(r"\d+\.", left[0])):
                break
            name += left
            form += [text for x, text in following if x >= 355]
            y = next_y
        yield " ".join(name), " ".join(form), CLASSES[group[0]]


def essential_medicines(document, names, source):
    """The list repeats a product for each use. Rows that differ only in the use become one row with every place."""
    listed = {}
    for page in APPENDIX_1:
        for order, (name, form, group) in enumerate(page_items(document[page - 1].get_text("words")), start=1):
            drug = names.get(thai_name(name))
            if not drug:
                continue
            place = dict(source, locator=f"Appendix 1, PDF page {page}, listed item {order}")
            if (drug, name, form, group) in listed:
                listed[drug, name, form, group]["sources"].append(place)
            else:
                listed[drug, name, form, group] = {
                       "module": "regulatory", "drugId": drug, "availableOn": source["capturedAt"],
                       "row": {"id": f"nlem:{page}-{order}", "kind": "essential-medicine", "country": "TH",
                               "authority": "National Drug System Development Committee", "edition": source["edition"],
                               "status": group, "originalName": name, "form": form, "route": None,
                               "registrationStatus": None, "beWaiverStatus": None, "nationalAdoptionStatus": None},
                       "sources": [place], "tasks": []}
    return listed.values()


def price_page(pages, row):
    """The one Gazette page with a line that shows both the first word of the name and the price."""
    name, price = row["nameEn"].split()[0].lower(), f"{row['priceThb']:,.2f}"
    found = [number for number, lines in enumerate(pages, start=1)
             if any(price in line.split() and name in line.lower() for line in lines)]
    if len(found) != 1:
        raise ValueError(f"{row['nameEn']} at {price} is on Gazette pages {found}")
    return found[0]


def text_lines(page_words):
    lines = []
    for x, y, text in sorted(((w[0], w[1], w[4]) for w in page_words), key=lambda w: (w[1], w[0])):
        if lines and abs(lines[-1][0] - y) < 5:
            lines[-1][1].append((x, text))
        else:
            lines.append((y, [(x, text)]))
    return [" ".join(text for _, text in sorted(line)) for _, line in lines]


def median_prices(document, rows, names, source):
    pages = [text_lines(page.get_text("words")) for page in document]
    for row in rows:
        drug = names.get(thai_name(row["nameEn"]))
        if drug and row["priceThb"] is not None:
            yield {"module": "market", "drugId": drug, "availableOn": source["capturedAt"],
                   "row": {"id": f"th-median-price:{row['id']}", "kind": "reference-price", "country": "TH",
                           "authority": "National Drug System Development Committee", "period": source["edition"],
                           "originalName": row["nameEn"], "form": row["dosageForm"], "strength": row["strength"],
                           "pack": row["unit"], "value": row["priceThb"], "currency": "THB", "includesVat": True},
                   "sources": [dict(source, locator=f"PDF page {price_page(pages, row)}")],
                   "tasks": []}


def main():
    import pymupdf  # only needed to read the Gazette PDF
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("medicines", type=Path, help="Gazette PDF of the National List of Essential Medicines 2569")
    parser.add_argument("notice", type=Path, help="Gazette PDF of the median price notice")
    parser.add_argument("prices", type=Path, help="the same prices as JSON, from tools/thai/convert_median_prices.py")
    parser.add_argument("pack", type=Path)
    parser.add_argument("--captured", type=date.fromisoformat, required=True)
    parser.add_argument("--output", type=Path, default=HERE / "thai.json")
    args = parser.parse_args()
    names = drug_names(args.pack)
    shared = {"license": LICENSE, "termsUrl": LAW, "capturedAt": args.captured.isoformat(),
              "coverageState": "CAPTURED-SCOPED"}
    prices = json.loads(args.prices.read_text(encoding="utf-8"))
    result = [
        *median_prices(pymupdf.open(args.notice), prices["rows"], names, {
            "sourceId": "th-median-price", "edition": prices["source"]["announcementDate"],
            "sha256": hashlib.sha256(args.notice.read_bytes()).hexdigest(),
            "url": "https://ratchakitcha.soc.go.th/documents/139596.pdf",
            "issuer": "National Drug System Development Committee, Thailand", **shared}),
        *essential_medicines(pymupdf.open(args.medicines), names, {
            "sourceId": "th-essential-medicines", "edition": "2026-02-12",
            "sha256": hashlib.sha256(args.medicines.read_bytes()).hexdigest(),
            "url": "https://ratchakitcha.soc.go.th/documents/111371.pdf",
            "issuer": "National Drug System Development Committee, Thailand", **shared}),
    ]
    write_lines(args.output, result)
    for module in ("market", "regulatory"):
        found = [entry for entry in result if entry["module"] == module]
        print(module, len(found), "rows for", len({entry["drugId"] for entry in found}), "drugs")


if __name__ == "__main__":
    main()
