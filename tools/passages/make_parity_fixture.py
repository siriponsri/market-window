"""Build the synthetic BM25 parity fixture from the reference claim-passage-locator.

Run with Python in isolated mode, for example:

    python -I tools/passages/make_parity_fixture.py \
        --reference-src ../claim-passage-locator/src

The reference source is resolved from --reference-src, the environment variable
CLAIM_PASSAGE_LOCATOR_SRC, or the sibling checkout path. Only reference source
code is imported; no data, predictions or fitted files are read.
"""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "app" / "tests" / "passages" / "fixtures" / "parity.json"
DEFAULT_REFERENCE = ROOT.parent / "claim-passage-locator" / "src"

SYNTHETIC = {
    "abstract": (
        "A water filter cartridge has a cylindrical housing holding a porous ceramic core "
        "and a threaded connector at an inlet end. The ceramic core has a pore size between "
        "0.5 and 5 micrometres."
    ),
    "claims": [
        (
            "1. A water filter cartridge comprising a cylindrical housing, a porous ceramic "
            "core disposed within the housing, and a threaded connector at an inlet end."
        ),
        (
            "2. The cartridge of claim 1, wherein the cylindrical housing has a removable cap "
            "and a seal ring."
        ),
    ],
    "description": [
        "[0001] The present invention relates to water filter cartridges for domestic taps.",
        (
            "[0002] The cartridge includes a cylindrical housing moulded from a polymer. "
            "A porous ceramic core sits within the housing and is sealed at both ends."
        ),
        (
            "[0003] The porous ceramic core is fired from alumina and has a pore size between "
            "0.5 and 5 micrometres. This pore size blocks fine sediment."
        ),
        (
            "[0004] A threaded connector at an inlet end joins the cartridge to a tap adapter. "
            "The connector may be metal or moulded plastic."
        ),
        (
            "[0005] In another embodiment a carbon block is placed around the ceramic core "
            "inside the cylindrical housing."
        ),
        "[0006] The housing may include a removable cap and a seal ring to retain the core.",
        (
            "[0007] A flow meter counts litres passing through the filter and shows when "
            "replacement is due."
        ),
        "[0008] The indicator ring changes colour after ninety days of use.",
        "[0009] Packaging uses recycled cardboard and a printed leaflet.",
    ],
    "claim": (
        "A water filter cartridge comprising a cylindrical housing, a porous ceramic core "
        "disposed within the housing, and a threaded connector at an inlet end, wherein the "
        "porous ceramic core has a pore size between 0.5 and 5 micrometres."
    ),
    "topK": 12,
}

MARKER = re.compile(r"^\s*\[(\d{1,6})\]")


def locator_label(kind: str, number, text: str) -> str:
    if kind == "abstract":
        return "Abstract"
    if kind == "claim":
        return f"Claim {number}"
    match = MARKER.match(text)
    if match:
        return f"[{match.group(1)}]"
    return f"[{number:04d}]"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--reference-src",
        default=os.environ.get("CLAIM_PASSAGE_LOCATOR_SRC", str(DEFAULT_REFERENCE)),
        help="Path to the reference claim-passage-locator src directory",
    )
    parser.add_argument("--output", default=str(OUTPUT), help="Output JSON path")
    args = parser.parse_args()

    reference_src = Path(args.reference_src).resolve()
    sys.path.insert(0, str(reference_src))

    from claim_passage_locator.passages import project_passages  # noqa: E402
    from claim_passage_locator.retrieval import BM25, tokens  # noqa: E402

    document = {
        "abstract": SYNTHETIC["abstract"],
        "claims": SYNTHETIC["claims"],
        "description": SYNTHETIC["description"],
    }
    slots, locators = project_passages(document)
    ranking = BM25(slots).rank(SYNTHETIC["claim"])
    query_terms = set(tokens(SYNTHETIC["claim"]))

    rows = []
    for index, (slot, score) in enumerate(ranking[: SYNTHETIC["topK"]], 1):
        kind, number = locators[slot]
        text = slots[slot]
        shared = sorted(query_terms.intersection(tokens(text)))
        rows.append(
            {
                "rank": index,
                "locator": locator_label(kind, number, text),
                "kind": kind,
                "number": number,
                "score": score,
                "matched_terms": shared,
            }
        )

    payload = {
        "description": (
            "Synthetic parity fixture generated from claim-passage-locator passages.py and "
            "retrieval.py. Invented text only; no benchmark data."
        ),
        "reference": {
            "bm25_k1": 1.2,
            "bm25_b": 0.75,
            "idf": "log1p((N - df + 0.5) / (df + 0.5))",
            "tokenizer": "re.findall(r\"[^\\W_]+\", text.lower())",
            "stopwords": "none removed",
        },
        "input": SYNTHETIC,
        "passage_count": len(slots),
        "ranking": rows,
    }
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {output} ({len(rows)} ranked passages from {len(slots)})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
