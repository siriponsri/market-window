"""Compare the captured claims with the USPTO's own text (PatentsView claims, release of 31 December 2024).

The release is a separate path from the USPTO grant files (DOI 10.5281/zenodo.15062183, CC BY 4.0). It has no
drawings, so drawing marks are ignored, and only letters and digits are compared, without case. Grants after 2024 are not in it.
"""
import argparse
import csv
import io
import json
from pathlib import Path
import re
import unicodedata
import zipfile

from build_fto import first_independent, grant


def repair(text):
    """Some of the release was stored with UTF-8 read as Windows-1252, so a dash shows as three characters."""
    def undo(run):
        try:
            return b"".join(bytes([ord(c)]) if ord(c) < 0xA0 else c.encode("cp1252") for c in run[0]).decode("utf-8")
        except UnicodeError:
            return run[0]
    return re.sub(r"[^\x00-\x7f]+", undo, text)


def plain(text):
    text = unicodedata.normalize("NFKD", text.replace("[drawing]", ""))
    return re.sub(r"[\W_]+", "", text).lower()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("claims", type=Path, help="JSON Lines file from acquire_fto.py")
    parser.add_argument("release", type=Path, help="Folder with g_claims_YYYY.tsv.zip")
    parser.add_argument("--report", type=Path, required=True)
    args = parser.parse_args()
    csv.field_size_limit(1 << 28)
    captured = {}
    for line in args.claims.read_text(encoding="utf-8").splitlines():
        item = json.loads(line)
        record, _ = grant(item["records"])
        captured[item["number"]] = (first_independent(record[2]) if record else None, record and record[4])
    result = {"same": [], "different": [], "dependent": [], "absent": [], "years": []}
    seen = set()
    for path in sorted(args.release.glob("g_claims_*.tsv.zip")):
        year = path.name[9:13]
        found = {}
        with zipfile.ZipFile(path) as archive:
            with archive.open(archive.namelist()[0]) as raw:
                for row in csv.DictReader(io.TextIOWrapper(raw, encoding="utf-8", newline=""), delimiter="\t"):
                    number = row["patent_id"]
                    if number in captured and captured[number][0]:
                        if int(row["claim_number"]) == int(captured[number][0]["number"]):
                            found[number] = row
        for number, row in found.items():
            seen.add(number)
            mine, theirs = plain(captured[number][0]["text"]), plain(re.sub(r"^\s*\d+\s*\.", "", repair(row["claim_text"])))
            if row["dependent"].strip():
                result["dependent"].append([number, row["dependent"]])
            if mine == theirs:
                result["same"].append(number)
            else:
                at = next((i for i, (a, b) in enumerate(zip(mine, theirs)) if a != b), min(len(mine), len(theirs)))
                result["different"].append({"number": number, "lengths": [len(mine), len(theirs)],
                                            "captured": mine[max(0, at - 30):at + 50],
                                            "uspto": theirs[max(0, at - 30):at + 50]})
        result["years"].append(year)
        print(year, len(found), flush=True)
    result["absent"] = sorted(n for n, (claim, granted) in captured.items()
                              if n not in seen and granted and granted[:4] in result["years"])
    args.report.write_text(json.dumps(result, indent=1, ensure_ascii=False), encoding="utf-8")
    print({key: len(value) for key, value in result.items()})


if __name__ == "__main__":
    main()
