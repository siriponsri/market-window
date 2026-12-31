"""Build `fto.json`, the FTO review rows for the Track A packs, from the Orange Book and captured US claims.

Row rule, fixed on 2026-12-23 before the first full build. The claim source changed that day, also before the first
full build, because the pages used first stopped answering automated reads.

1. One US row for each pack drug and each patent listed in the Orange Book under one of its applications,
   when the listing is not delisted and its listed expiry is on or after the assembly date.
2. The dated status is the latest listed expiry, including a paediatric extension.
3. The listed types come from the FDA flags. A listing without a flag or use code is reported as having none.
4. Form and route come from the listed products that carry the patent. The evidence is that same listing.
5. The claim is the first independent claim of the grant or reissue. Whitespace is collapsed and the claim number
   moved to its own field. The source leaves an empty block where the patent has a drawing; it is replaced with
   "[drawing]", never described. A span over the limit is cut at a word and marked.
6. A patent without a readable claim yields a row with no claim text that cites the Orange Book alone. The app does
   not let anyone verify such a row. The builder prints every such patent.
7. The intended act is always "manufacture", the act the app asks about.
8. Each drug with a US row gets one Thai row that says the Thai record has not been searched.

The rows record listings and claim text. They do not say whether a product infringes.
"""
import argparse
from collections import Counter, defaultdict
from datetime import date
import hashlib
import json
from pathlib import Path
import re
import zipfile

from acquire_fto import base_number, expiry, listings, table


LIMIT = 600
MAX_MEMBER = 8 * 1024 * 1024
OB_SOURCE = "fda-orange-book"
OB_URL = "https://www.accessdata.fda.gov/scripts/cder/ob/index.cfm"
FDA_POLICY = "https://www.fda.gov/about-fda/about-website/website-policies"
CC_BY = "https://creativecommons.org/licenses/by/4.0/"
# A number with nothing after it but the next claim number is a table value, not a claim.
CLAIM = re.compile(r"(?:\A|\n)[^\S\n]*(\d{1,4})\s*\.\s+(?=\S)(?!\d{1,4}\s*\.\s)")
DRAWING = re.compile(r"\n( +)\n\1\n\1 {4}\n\1 {4}\n\1(?=\n)")
DEPENDENT = re.compile(r"\b(?:any(?: one)? of|of|in|to|by|with|from|per|under|using) (?:the )?(?:preceding |any (?:one )?of )?claims? ?\d", re.I)


def grant(records):
    """Return the original grant or reissue, and any later certificate under the same number."""
    records = sorted((r for r in records if r[2]), key=lambda r: (r[3] or "", r[0]))
    first = next((r for r in records if r[0].split("-")[2][0] in "ABE"), None)
    return first, [r[0] for r in records if first and r is not first]


def first_independent(text):
    marks, last = [], 0
    for mark in CLAIM.finditer(text):
        if int(mark[1]) == last + 1:
            marks.append(mark)
            last += 1
    ends = [mark.start() for mark in marks[1:]] + [len(text)]
    for mark, end in zip(marks, ends):
        body = " ".join(DRAWING.sub(" [drawing] ", text[mark.end():end]).split())
        if body and not re.match(r"\(?cancel", body, re.I) and not DEPENDENT.search(body[:250]):
            return {"number": mark[1], "text": body}
    return None


def shorten(text):
    if len(text) <= LIMIT:
        return text, False
    return text[:LIMIT + 1].rsplit(" ", 1)[0], True


def words(value):
    return value.strip().lower()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("orange_book", type=Path)
    parser.add_argument("pack", type=Path)
    parser.add_argument("claims", type=Path, help="JSON Lines file from acquire_fto.py")
    parser.add_argument("output", type=Path)
    parser.add_argument("--as-of", type=date.fromisoformat, required=True)
    parser.add_argument("--orange-book-edition", type=date.fromisoformat, required=True)
    parser.add_argument("--base-digest", action="append", required=True)
    parser.add_argument("--claims-revision", required=True, help="Commit of the claims dataset")
    parser.add_argument("--partial", action="store_true", help="Skip patents that have not been captured yet")
    args = parser.parse_args()
    as_of = args.as_of.isoformat()

    with zipfile.ZipFile(args.orange_book) as archive:
        products = {(p["Appl_Type"], p["Appl_No"], p["Product_No"]): p["DF;Route"]
                    for p in table(archive, "products.txt")}
    pairs = defaultdict(list)
    for _, drug, row in listings(args.orange_book, args.pack, args.as_of):
        pairs[drug, base_number(row["Patent_No"])].append(row)

    captured = {}
    for line in args.claims.read_text(encoding="utf-8").splitlines():
        item = json.loads(line)
        captured[item["number"]] = item
    missing = sorted({n for _, n in pairs} - set(captured))
    if missing and not args.partial:
        raise SystemExit(f"{len(missing)} patents have not been captured: {missing[:10]}")
    pairs = {key: value for key, value in pairs.items() if key[1] not in set(missing)}

    sources = [{
        "sourceId": OB_SOURCE, "edition": args.orange_book_edition.isoformat(),
        "sha256": hashlib.sha256(args.orange_book.read_bytes()).hexdigest(),
        "locator": "patent.txt and products.txt, by application and patent number", "url": OB_URL,
        "issuer": "US FDA", "retrievedAt": as_of, "publicDate": args.orange_book_edition.isoformat(),
        "license": "FDA structured facts", "termsUrl": FDA_POLICY, "coverageState": "CAPTURED-SCOPED",
    }]
    claims, no_claim, not_one, certificates = {}, [], [], {}
    for number in sorted({n for _, n in pairs}):
        record, later = grant(captured[number]["records"])
        claim = claims[number] = first_independent(record[2]) if record else None
        if claim is None:
            no_claim.append(number)
            continue
        if claim["number"] != "1":
            not_one.append(f"{number}#{claim['number']}")
        if later:
            certificates[number] = later
        sources.append({
            "sourceId": f"US{number}", "edition": args.claims_revision[:12],
            "sha256": hashlib.sha256(record[2].encode()).hexdigest(),
            "locator": f"claim {claim['number']}",
            "url": f"https://patents.google.com/patent/US{number}/en",
            "issuer": "Google Patents Public Data (IFI CLAIMS Patent Services and Google)",
            "retrievedAt": captured[number]["retrievedAt"], "license": "CC BY 4.0", "termsUrl": CC_BY,
            "coverageState": "CAPTURED-SCOPED",
        })

    rows, unknown_product = [], []
    for (drug, number), listed in sorted(pairs.items(), key=lambda item: (item[0][0], max(map(expiry, item[1])), item[0][1])):
        kinds = [name for name, flag in [("substance", "Drug_Substance_Flag"), ("product", "Drug_Product_Flag")]
                 if any(row[flag] == "Y" for row in listed)]
        codes = sorted({row["Patent_Use_Code"].strip() for row in listed} - {""})
        if codes:
            kinds.append("use")
        forms, routes = set(), set()
        for row in listed:
            presentation = products.get((row["Appl_Type"], row["Appl_No"], row["Product_No"]))
            if presentation is None:
                unknown_product.append((row["Appl_No"], row["Product_No"]))
                continue
            form, _, route = presentation.partition(";")
            forms.add(words(form))
            routes.update(words(part) for part in route.split(",") if part.strip())
        claim = claims[number]
        span, cut = shorten(claim["text"]) if claim else (None, False)
        route = ", ".join(sorted(routes))
        rows.append({
            "id": f"{drug.replace(' ', '_')}/US{number}", "kind": "claimReview", "availableFrom": as_of, "drugId": drug,
            "territory": "US", "intendedAct": "manufacture", "route": route, "evidenceRoute": route,
            "form": "; ".join(sorted(forms)), "feature": f"US {number}", "listedTypes": kinds, "useCodes": codes,
            "sourceIds": [OB_SOURCE] + [f"US{number}"] * bool(claim), "owner": "Patent analyst", "synthetic": False,
            "originalClaimNumber": claim["number"] if claim else None, "originalClaimSpan": span,
            "claimShortened": cut,
            "parentClaimNumber": None, "parentAvailable": True,
            "datedStatus": "listed expiry", "statusDate": max(map(expiry, listed)).isoformat(),
        })
    us_rows = len(rows)
    for drug in sorted({row["drugId"] for row in rows}):
        rows.append({
            "id": f"{drug.replace(' ', '_')}/TH", "kind": "thaiReview", "availableFrom": as_of, "drugId": drug,
            "territory": "TH", "intendedAct": "manufacture", "route": "", "evidenceRoute": None, "form": "",
            "feature": "Thai patent status", "sourceIds": [], "owner": "Patent analyst", "synthetic": False,
            "originalClaimNumber": None, "originalClaimSpan": None, "parentClaimNumber": None,
            "parentAvailable": False, "datedStatus": "not searched", "statusDate": as_of,
        })

    body = (json.dumps({"edition": f"fto/{as_of}", "availableFrom": as_of, "baseDigests": sorted(args.base_digest),
                        "rows": rows, "sources": sources}, ensure_ascii=False, separators=(",", ":")) + "\n").encode()
    if len(body) > MAX_MEMBER:
        raise SystemExit(f"Member is {len(body)} bytes, over the reader limit")
    if len({row["id"] for row in rows}) != len(rows):
        raise SystemExit("Duplicate row id")
    args.output.write_bytes(body)
    print(json.dumps({
        "bytes": len(body), "usRows": us_rows, "thaiRows": len(rows) - us_rows, "patents": len(claims),
        "missing": len(missing), "noClaim": no_claim, "claimNotOne": not_one, "laterCertificates": certificates,
        "unknownProduct": sorted(set(unknown_product)),
        "listedTypes": Counter("+".join(r["listedTypes"]) or "none" for r in rows[:us_rows]),
        "shortened": sum(r["claimShortened"] for r in rows[:us_rows]),
        "drawing": sum("[drawing]" in (r["originalClaimSpan"] or "") for r in rows[:us_rows]),
    }, indent=1))


if __name__ == "__main__":
    main()
