"""Find at most two metformin PSG document links in a verified FDA search response."""
from html.parser import HTMLParser

from acquire import RAW, write_json
from build_g3b import digest, load


class SearchRows(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows = []
        self.cells = None
        self.in_cell = False
        self.line = None

    def handle_starttag(self, tag, attrs):
        if tag == "tr" and "drugData" in (dict(attrs).get("class") or "").split():
            self.cells = []
            self.line = self.getpos()[0]
        elif self.cells is not None and tag == "td":
            self.in_cell = True
            self.cells.append("")

    def handle_data(self, data):
        if self.in_cell:
            self.cells[-1] += data

    def handle_endtag(self, tag):
        if tag == "td":
            self.in_cell = False
        elif tag == "tr" and self.cells is not None:
            self.rows.append((self.line, [" ".join(cell.split()) for cell in self.cells]))
            self.cells = None


def project(text):
    parser = SearchRows()
    parser.feed(text)
    rows = []
    for line, cells in parser.rows:
        if len(cells) != 7:
            continue
        ingredient, link, status, route, form, application, date = cells
        if ingredient.casefold() != "metformin hydrochloride" or not link.startswith(
            "https://www.accessdata.fda.gov/drugsatfda_docs/psg/PSG_"
        ) or not link.endswith(".pdf"):
            continue
        rows.append({"ingredient": ingredient, "documentUrl": link, "status": status,
                     "route": route, "form": form, "applicationNumber": application,
                     "recommendationDate": date, "locator": f"FDA index HTML line {line}",
                     "documentLocatorToVerify": "Page 1, recommended studies heading"})
    unique = {row["documentUrl"]: row for row in rows}
    links = list(unique.values())[:2]
    return {"tableRows": len(parser.rows), "matchingRows": len(rows), "distinctLinks": len(unique),
            "truncated": len(unique) > 2, "links": links}


if __name__ == "__main__":
    meta = load(RAW / "psg-filtered.json")
    source = RAW / "psg-filtered.raw"
    if meta["status"] != "captured" or meta["truncated"] or digest(source) != meta["sha256"]:
        raise SystemExit("PSG filtered capture unavailable or failed digest verification")
    result = project(source.read_text(encoding="utf-8-sig"))
    write_json(RAW / "psg-links.json", {"capture": meta, **result})
    if len(result["links"]) != 2:
        raise SystemExit("Fewer than two verified index links")
    print("Saved two FDA guidance index links locally. No document body fetched.")
