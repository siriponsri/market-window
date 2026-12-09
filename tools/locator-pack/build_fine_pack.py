#!/usr/bin/env python3
"""Build the real evidence-locator pack (mw-locator/0.1.0) from FiNE-Patents TRAIN claims.

FiNE-Patents: boschresearch/fine-patents at commit 33b4fc8a6e5871541a0e6c3997c17842c669e910,
data licence CC BY 4.0 (attribution required). Only TRAIN claims are read. DAPFAM (CC BY-NC-SA) is never
read and must never enter the product.

Inputs are passed on the command line so the repository holds no private path:

  --runtime      label-free runtime file of the scored claims (JSON: rows with query_id, claim, document)
  --predictions  Engine 2 predictions (JSON: arm -> query_id -> ranked [kind, number] locators)
  --dense-dir    directory of per-claim dense retrieval results (<query_id>.json with s0, the per-limitation top five)
  --queries      TRAIN query file (JSONL with query_id and claim), used to join the claim to its provenance
  --provenance   TRAIN provenance file (JSONL with query_id, application_id, cited_id)
  --out          output JSON

Method, fixed before any number was looked at:
  * Limitations are the FiNE semicolon/line-feed split of the claim, fragments longer than 20 characters
    kept before stripping (the same splitter as the S0 arm).
  * A passage is listed for a limitation only when Engine 2 returned it for the claim (arm "P + all
    examiners") AND the limitation's own dense retrieval ranked it in its top five. Within a limitation the
    passages are ordered by that dense score. A limitation with no such passage is UNRESOLVED_LIMITATION.
  * Claim selection uses no gold label: claims with 3 to 7 limitations, at most 1200 characters, at least
    two resolved and at least one unresolved limitation, ordered by SHA-256 of the application ID and
    claim number, first N taken.
Nothing here opens gold, TEST or validation data.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

LOCATOR_VERSION = "mw-locator/0.1.0"
FINE_COMMIT = "33b4fc8a6e5871541a0e6c3997c17842c669e910"
DATASET = "FiNE-Patents TRAIN (boschresearch/fine-patents, commit 33b4fc8a)"
LICENCE = "CC BY 4.0, Bosch Research, attribution required"
METHOD = "engine2-rexp6-p-all-examiners; limitation list = dense top five within the claim result"
RUN_DATE = "2026-12-06"
ARM = "P + all examiners"
MAX_QUOTE = 260


def split_limitations(claim: str) -> list[str]:
    return [s.strip() for s in re.split(r"[;\n]", claim) if len(s) > 20]


def clip(text: str) -> str:
    """Exact prefix of the source text, ended at a sentence boundary when one fits, else at a word."""
    text = " ".join(text.split())
    if len(text) <= MAX_QUOTE:
        return text
    cut = text[:MAX_QUOTE]
    stops = [m.end() for m in re.finditer(r"[.!?](?=\s)", cut)]
    if stops and stops[-1] >= 80:
        return cut[: stops[-1]]
    return cut.rsplit(" ", 1)[0] + " …"


def passage_text(doc: dict, kind: str, number) -> str | None:
    if kind == "paragraph":
        paragraphs = doc.get("description") or []
        return paragraphs[number - 1] if isinstance(number, int) and 1 <= number <= len(paragraphs) else None
    if kind == "claim":
        claims = doc.get("claims") or []
        return claims[number - 1] if isinstance(number, int) and 1 <= number <= len(claims) else None
    return None


def build_claim(row: dict, final: list, dense: dict, prov: dict) -> dict | None:
    claim_text = row["claim"].strip()
    number = re.match(r"(\d+)\.", claim_text)
    if not number:
        return None
    segments = split_limitations(row["claim"])
    if len(segments) != len(dense["s0"]):
        raise SystemExit(f"limitation count differs from the dense result for {row['query_id'][:8]}")
    returned = {(k, n) for k, n in final if k in ("paragraph", "claim")}
    limitations = []
    for i, (text, ranked) in enumerate(zip(segments, dense["s0"]), start=1):
        passages = []
        for (kind, n), _score in ranked:
            if (kind, n) not in returned:
                continue
            source = passage_text(row["document"], kind, n)
            if not source or not source.strip():
                continue
            passages.append(
                {
                    "doc_id": prov["cited_id"],
                    "locator": {"kind": kind, "id": str(n)},
                    "quote": clip(source),
                    "rank": len(passages) + 1,
                    "source_dataset": DATASET,
                    "licence": LICENCE,
                }
            )
        limitations.append(
            {
                "id": f"{prov['application_id']}:{number.group(1)}-L{i}",
                "index": i,
                "text": text,
                "status": "RESOLVED_CANDIDATE" if passages else "UNRESOLVED_LIMITATION",
                "passages": passages,
            }
        )
    return {
        "version": LOCATOR_VERSION,
        "synthetic": False,
        "claim": {"id": f"{prov['application_id']}:{number.group(1)}", "text": claim_text, "limitations": limitations},
        "meta": {"method_version": METHOD, "run_date": RUN_DATE, "legal_clearance_issued": False},
    }


def eligible(pack: dict) -> bool:
    lims = pack["claim"]["limitations"]
    open_ = sum(1 for l in lims if l["status"] == "UNRESOLVED_LIMITATION")
    return 3 <= len(lims) <= 7 and len(pack["claim"]["text"]) <= 1200 and len(lims) - open_ >= 2 and open_ >= 1


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for name in ("runtime", "predictions", "dense-dir", "queries", "provenance", "out"):
        ap.add_argument(f"--{name}", required=True)
    ap.add_argument("--count", type=int, default=10)
    args = ap.parse_args()

    runtime = json.loads(Path(args.runtime).read_text(encoding="utf-8"))
    if runtime.get("split") != "train":
        raise SystemExit("refused: the runtime file is not the TRAIN split")
    final = json.loads(Path(args.predictions).read_text(encoding="utf-8"))[ARM]
    queries = [json.loads(l) for l in Path(args.queries).read_text(encoding="utf-8").splitlines() if l.strip()]
    prov_by_query = {p["query_id"]: p for p in map(json.loads, Path(args.provenance).read_text(encoding="utf-8").splitlines()) if p}
    by_claim = {q["claim"]: prov_by_query[q["query_id"]] for q in queries if q["query_id"] in prov_by_query}

    packs = []
    for row in runtime["rows"]:
        prov = by_claim.get(row["claim"])
        if not prov or row["query_id"] not in final:
            continue
        dense = json.loads((Path(args.dense_dir) / f"{row['query_id']}.json").read_text(encoding="utf-8"))
        pack = build_claim(row, final[row["query_id"]], dense, prov)
        if pack and eligible(pack):
            packs.append(pack)
    packs.sort(key=lambda p: hashlib.sha256(p["claim"]["id"].encode()).hexdigest())
    packs = packs[: args.count]
    if not packs:
        raise SystemExit("no eligible claim")

    out = {
        "attribution": {
            "dataset": "FiNE-Patents",
            "owner": "Bosch Research",
            "source": "https://github.com/boschresearch/fine-patents",
            "commit": FINE_COMMIT,
            "licence": "CC BY 4.0",
            "licence_url": "https://creativecommons.org/licenses/by/4.0/",
            "split": "train",
            "changes": "Claims split into limitations and passages ranked by Engine 2; quotes are exact prefixes of the source text, cut at a sentence or word boundary.",
        },
        "engine": {"arm": ARM, "receipt": "R-EXP-6, 6 December 2026"},
        "packs": packs,
    }
    Path(args.out).write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {len(packs)} claims to {args.out}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
