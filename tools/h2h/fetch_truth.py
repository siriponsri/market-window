#!/usr/bin/env python3
"""Fetch frozen H2H-CHATBOT ground truth (D122), save raw responses and manifest.

Run from the repository root:
    python tools/h2h/fetch_truth.py

All raw responses are written under local-data/h2h/truth/, which is git-ignored.
Only standard-library modules are used.
"""

from __future__ import annotations

import argparse
import hashlib
import io
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "local-data" / "h2h" / "truth"
MANIFEST_PATH = OUT / "manifest.json"
UA = "MarketWindow-H2H/1.0 (research; public FDA and ClinicalTrials.gov data)"
LEGAL_SUFFIXES = {
    "inc", "incorporated", "llc", "l", "c", "ltd", "limited", "pvt", "private",
    "co", "company", "corp", "corporation", "plc", "lp", "llp", "gmbh", "ag",
    "sa", "s", "a", "nv", "n", "v", "bv", "b", "v", "ab", "as", "oy", "srl",
    "spa", "kg", "kgaa", "pte", "sdn", "bhd",
}
CT_FIELDS = "NCTId,BriefTitle,OverallStatus,InterventionName,LeadSponsorName"


def now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def load_manifest() -> dict:
    if MANIFEST_PATH.exists():
        return json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    return {"fetches": []}


def save_manifest(manifest: dict) -> None:
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def fetch_bytes(url: str, manifest: dict, relative_path: str, *, timeout: int = 120, retries: int = 3) -> bytes:
    """GET url, write the exact response bytes, and append manifest metadata."""
    last_exc: Exception | None = None
    for attempt in range(retries):
        fetched_at = now_iso()
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                body = resp.read()
                status = resp.status
            path = OUT / relative_path
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(body)
            manifest["fetches"].append({
                "path": str(path.relative_to(ROOT)).replace("\\", "/"),
                "url": url,
                "fetched_at": fetched_at,
                "http_status": status,
                "bytes": len(body),
                "sha256": sha256_bytes(body),
            })
            save_manifest(manifest)
            return body
        except urllib.error.HTTPError as exc:
            body = exc.read() if hasattr(exc, "read") else b""
            if exc.code == 404:
                path = OUT / relative_path
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(body)
                manifest["fetches"].append({
                    "path": str(path.relative_to(ROOT)).replace("\\", "/"),
                    "url": url,
                    "fetched_at": fetched_at,
                    "http_status": exc.code,
                    "bytes": len(body),
                    "sha256": sha256_bytes(body),
                })
                save_manifest(manifest)
                return body
            last_exc = exc
            if exc.code not in (429, 500, 502, 503, 504):
                raise
        except (urllib.error.URLError, TimeoutError, ConnectionError, OSError) as exc:
            last_exc = exc
        if attempt + 1 < retries:
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"fetch failed after {retries} attempts: {url}: {last_exc}")


def fetch_json(url: str, manifest: dict, relative_path: str, *, timeout: int = 120, retries: int = 3) -> dict:
    body = fetch_bytes(url, manifest, relative_path, timeout=timeout, retries=retries)
    return json.loads(body.decode("utf-8"))


def norm_name(value: str) -> str:
    return re.sub(r"\s+", " ", str(value or "").strip().lower())


def norm_holder(value: str) -> str:
    s = str(value or "").lower().strip()
    s = s.replace("&", " and ")
    s = re.sub(r"[^a-z0-9]+", " ", s)
    tokens = [t for t in s.split() if t]
    while tokens and tokens[-1] in LEGAL_SUFFIXES:
        tokens.pop()
    return " ".join(tokens)


def norm_patent(value: str) -> str:
    s = str(value or "").upper().strip()
    s = re.sub(r"^US", "", s)
    digits = re.sub(r"\D", "", s)
    return digits.lstrip("0") or digits


def norm_date(value: object) -> str | None:
    if value is None:
        return None
    s = str(value).strip()
    if not s:
        return None
    if re.fullmatch(r"\d{8}", s):
        return f"{s[0:4]}-{s[4:6]}-{s[6:8]}"
    m = re.search(r"(\d{4})[-/](\d{2})[-/](\d{2})", s)
    if m:
        return f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
    return s


def ingredient_tokens(name: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", norm_name(name))


def contains_ingredient(text: str, ingredient_norm: str) -> bool:
    """Whole-token containment after punctuation normalisation."""
    hay = " ".join(ingredient_tokens(text))
    needle = " ".join(ingredient_tokens(ingredient_norm))
    if not hay or not needle:
        return False
    return f" {needle} " in f" {hay} "


def get_download_urls(manifest: dict) -> tuple[str, str, str]:
    url = "https://api.fda.gov/download.json"
    doc = fetch_json(url, manifest, "openfda_download.json")
    drug = doc.get("results", {}).get("drug", {})
    ob = drug["orangebook"]
    df = drug["drugsfda"]
    if len(ob.get("partitions", [])) != 1 or len(df.get("partitions", [])) != 1:
        raise RuntimeError("Expected one openFDA partition for orangebook and drugsfda")
    return (
        ob["partitions"][0]["file"],
        df["partitions"][0]["file"],
        str(ob.get("export_date") or df.get("export_date") or ""),
    )


def fetch_export_partition(zip_url: str, manifest: dict, stem: str) -> dict:
    zip_body = fetch_bytes(zip_url, manifest, f"openfda_{stem}.json.zip", timeout=180)
    with zipfile.ZipFile(io.BytesIO(zip_body)) as zf:
        names = [n for n in zf.namelist() if n.lower().endswith(".json")]
        if len(names) != 1:
            raise RuntimeError(f"Expected one JSON member in {zip_url}, got {names}")
        json_bytes = zf.read(names[0])
    json_path = OUT / f"openfda_{stem}.json"
    json_path.write_bytes(json_bytes)
    manifest.setdefault("extracted", []).append({
        "path": str(json_path.relative_to(ROOT)).replace("\\", "/"),
        "source_zip": str((OUT / f"openfda_{stem}.json.zip").relative_to(ROOT)).replace("\\", "/"),
        "source_member": names[0],
        "bytes": len(json_bytes),
        "sha256": sha256_bytes(json_bytes),
    })
    save_manifest(manifest)
    return json.loads(json_bytes.decode("utf-8"))


def build_maps(ob: dict, df: dict) -> tuple[dict, dict, dict]:
    """Return nda_rld ingredients, approved ANDA sponsors, global patent map."""
    nda: dict[str, dict] = {}
    for record in ob.get("results", []):
        patents = record.get("patents") or []
        products = record.get("products") or []
        for product in products:
            if not isinstance(product, dict):
                continue
            if str(product.get("application_type", "")).upper() != "N":
                continue
            actives = product.get("active_ingredients") or []
            if len(actives) != 1:
                continue
            raw_name = str(actives[0].get("name", "")).strip()
            name = norm_name(raw_name)
            if not name:
                continue
            is_rld = product.get("reference_listed_drug") is True
            entry = nda.setdefault(name, {
                "ingredient": name,
                "display_name": raw_name,
                "rld_nda_applications": set(),
                "nda_applications": set(),
                "patents": {},
            })
            app_no = str(product.get("application_number", "")).strip()
            if app_no:
                entry["nda_applications"].add(app_no)
            if is_rld and app_no:
                entry["rld_nda_applications"].add(app_no)
            if is_rld and patents:
                for pat in patents:
                    if not isinstance(pat, dict):
                        continue
                    number = norm_patent(pat.get("patent_number", ""))
                    if not number:
                        continue
                    expiry = norm_date(pat.get("expiration_date"))
                    entry["patents"].setdefault(number, set())
                    if expiry:
                        entry["patents"][number].add(expiry)

    # Approved ANDAs: application number starts with ANDA and has an approved ORIG submission.
    anda_sponsors: dict[str, dict] = {}
    for app in df.get("results", []):
        app_no = str(app.get("application_number", "")).strip().upper()
        if not app_no.startswith("ANDA"):
            continue
        subs = app.get("submissions") or []
        approved = any(
            isinstance(s, dict)
            and str(s.get("submission_type", "")).upper() == "ORIG"
            and str(s.get("submission_status", "")).upper() == "AP"
            for s in subs
        )
        if not approved:
            continue
        sponsor_raw = str(app.get("sponsor_name", "")).strip()
        sponsor_norm = norm_holder(sponsor_raw)
        products = app.get("products") or []
        ingredients: set[str] = set()
        for product in products:
            if not isinstance(product, dict):
                continue
            actives = product.get("active_ingredients") or []
            for active in actives:
                if isinstance(active, dict):
                    nm = norm_name(active.get("name", ""))
                    if nm:
                        ingredients.add(nm)
        for ing in ingredients:
            rec = anda_sponsors.setdefault(ing, {
                "applications": set(),
                "sponsors_raw": set(),
                "sponsors_normalised": set(),
            })
            rec["applications"].add(app_no)
            if sponsor_raw:
                rec["sponsors_raw"].add(sponsor_raw)
            if sponsor_norm:
                rec["sponsors_normalised"].add(sponsor_norm)

    # Global Orange Book patent map: patent number -> ingredients on products where listed.
    patent_ingredients: dict[str, set[str]] = {}
    for record in ob.get("results", []):
        patents = record.get("patents") or []
        if not patents:
            continue
        record_ings: set[str] = set()
        for product in record.get("products") or []:
            if not isinstance(product, dict):
                continue
            for active in product.get("active_ingredients") or []:
                if isinstance(active, dict):
                    nm = norm_name(active.get("name", ""))
                    if nm:
                        record_ings.add(nm)
        for pat in patents:
            if not isinstance(pat, dict):
                continue
            number = norm_patent(pat.get("patent_number", ""))
            if not number:
                continue
            patent_ingredients.setdefault(number, set()).update(record_ings)
    return nda, anda_sponsors, patent_ingredients


def fetch_trials_for_ingredient(name: str, manifest: dict) -> tuple[list[dict], list[dict]]:
    """Fetch all pages for query.intr=name and filter.overallStatus=RECRUITING; filter exact intervention."""
    slug = re.sub(r"[^a-z0-9]+", "_", name).strip("_")
    pages: list[dict] = []
    raw_studies: list[dict] = []
    page_token: str | None = None
    page_no = 0
    while True:
        params = {
            "query.intr": name,
            "filter.overallStatus": "RECRUITING",
            "pageSize": "1000",
            "countTotal": "true",
            "fields": CT_FIELDS,
        }
        if page_token:
            params["pageToken"] = page_token
        url = "https://clinicaltrials.gov/api/v2/studies?" + urllib.parse.urlencode(params)
        rel = f"clinicaltrials/{slug}/page_{page_no:03d}.json"
        doc = fetch_json(url, manifest, rel, timeout=120)
        pages.append({"url": url, "path": str((OUT / rel).relative_to(ROOT)).replace("\\", "/"), "total": doc.get("totalCount")})
        raw_studies.extend(doc.get("studies") or [])
        page_token = doc.get("nextPageToken")
        page_no += 1
        if not page_token:
            break
        time.sleep(0.2)

    recruiting: list[dict] = []
    for study in raw_studies:
        ps = study.get("protocolSection") or {}
        nct = str((ps.get("identificationModule") or {}).get("nctId") or "").strip().upper()
        status = str((ps.get("statusModule") or {}).get("overallStatus") or "").strip().upper()
        if not nct or status != "RECRUITING":
            continue
        interventions = []
        for item in ((ps.get("armsInterventionsModule") or {}).get("interventions") or []):
            if isinstance(item, dict):
                nm = str(item.get("name") or "").strip()
                if nm:
                    interventions.append(nm)
        if not any(contains_ingredient(nm, name) for nm in interventions):
            continue
        recruiting.append({
            "nct_id": nct,
            "title": str((ps.get("identificationModule") or {}).get("briefTitle") or ""),
            "overall_status": status,
            "interventions": interventions,
            "lead_sponsor": str((((ps.get("sponsorCollaboratorsModule") or {}).get("leadSponsor") or {}).get("name")) or ""),
            "url": f"https://clinicaltrials.gov/study/{nct}",
        })
    recruiting.sort(key=lambda r: r["nct_id"])
    return pages, recruiting


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true", help="Clear truth outputs (except scripts) and refetch")
    args = parser.parse_args()

    OUT.mkdir(parents=True, exist_ok=True)
    if args.refresh:
        for path in sorted(OUT.rglob("*"), reverse=True):
            if path.is_file():
                path.unlink()
            elif path.is_dir():
                try:
                    path.rmdir()
                except OSError:
                    pass
    manifest = load_manifest()
    fetched_at = now_iso()

    ob_zip, df_zip, export_date = get_download_urls(manifest)
    ob = fetch_export_partition(ob_zip, manifest, "orangebook")
    df = fetch_export_partition(df_zip, manifest, "drugsfda")

    nda, anda_sponsors, patent_ingredients = build_maps(ob, df)

    eligible: list[dict] = []
    for name, entry in nda.items():
        if not entry["rld_nda_applications"]:
            continue
        if not entry["patents"]:
            continue
        anda = anda_sponsors.get(name)
        if not anda or not anda["sponsors_normalised"]:
            continue
        digest = hashlib.sha256(name.encode("utf-8")).hexdigest()
        eligible.append({
            "ingredient": name,
            "display_name": entry["display_name"],
            "sha256": digest,
            "rld_nda_applications": sorted(entry["rld_nda_applications"]),
            "nda_applications": sorted(entry["nda_applications"]),
            "orange_book_patents": [
                {"patent_number": num, "expiration_dates": sorted(dates)}
                for num, dates in sorted(entry["patents"].items())
            ],
            "approved_anda_applications_count": len(anda["applications"]),
            "anda_holders_raw": sorted(anda["sponsors_raw"]),
            "anda_holders_normalised": sorted(anda["sponsors_normalised"]),
        })
    eligible.sort(key=lambda r: (r["sha256"], r["ingredient"]))
    chosen = eligible[:20]

    selection = {
        "declaration": "docs/evidence/H2H-CHATBOT-DECLARATION.md (commit 6664ec1)",
        "selection_time_utc": fetched_at,
        "selection_time_bangkok": datetime.now(timezone(timedelta(hours=7))).replace(microsecond=0).isoformat(),
        "openfda_export_date": export_date,
        "openfda_sources": {
            "download_metadata": "https://api.fda.gov/download.json",
            "orangebook_zip": ob_zip,
            "drugsfda_zip": df_zip,
        },
        "eligible_count": len(eligible),
        "eligible": eligible,
        "chosen_count": len(chosen),
        "chosen": [r["ingredient"] for r in chosen],
        "chosen_details": chosen,
        "rules": {
            "ingredient_normalisation": "lower case, trimmed, internal whitespace collapsed",
            "eligible": "single-active-ingredient NDA reference listed drug in openFDA Orange Book with >=1 Orange Book patent, and >=1 openFDA Drugs@FDA ANDA with an approved ORIG submission containing the ingredient",
            "small_molecule": "Orange Book NDA products; openFDA Orange Book does not include BLA-only biologics",
            "patent_attribution": "all Orange Book patents on records whose reference listed drug product contains the ingredient",
            "anda_holder_normalisation": "lower case; punctuation removed; trailing legal suffix tokens removed (Inc, LLC, Ltd, Pvt, Co, Corp, etc.)",
        },
    }
    selection_listing = {
        "declaration": selection["declaration"],
        "selection_time_utc": fetched_at,
        "selection_time_bangkok": selection["selection_time_bangkok"],
        "openfda_export_date": export_date,
        "eligible_count": len(eligible),
        "eligible": [
            {
                "ingredient": r["ingredient"],
                "sha256": r["sha256"],
                "rld_nda_applications": r["rld_nda_applications"],
                "patent_count": len(r["orange_book_patents"]),
                "approved_anda_applications_count": r["approved_anda_applications_count"],
                "anda_holder_count": len(r["anda_holders_normalised"]),
            }
            for r in eligible
        ],
        "chosen": [r["ingredient"] for r in chosen],
        "chosen_details": chosen,
    }
    (OUT / "selection.json").write_text(json.dumps(selection_listing, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    truth_drugs: list[dict] = []
    for i, item in enumerate(chosen, 1):
        name = item["ingredient"]
        pages, trials = fetch_trials_for_ingredient(name, manifest)
        truth_drugs.append({
            "ingredient": name,
            "display_name": item["display_name"],
            "sha256": item["sha256"],
            "rld_nda_applications": item["rld_nda_applications"],
            "patents": item["orange_book_patents"],
            "anda_holders_raw": item["anda_holders_raw"],
            "anda_holders_normalised": item["anda_holders_normalised"],
            "anda_applications_count": item["approved_anda_applications_count"],
            "recruiting_trials": trials,
            "recruiting_trials_count": len(trials),
            "clinicaltrials_queries": pages,
        })
        print(f"[{i:02d}/20] {name}: patents={len(item['orange_book_patents'])} holders={len(item['anda_holders_normalised'])} recruiting_trials={len(trials)}", flush=True)

    truth = {
        "declaration": selection["declaration"],
        "ground_truth_time_utc": fetched_at,
        "ground_truth_time_bangkok": selection["selection_time_bangkok"],
        "openfda_export_date": export_date,
        "drugs": truth_drugs,
        "all_orange_book_patents": {
            num: sorted(ings) for num, ings in sorted(patent_ingredients.items())
        },
    }
    (OUT / "truth.json").write_text(json.dumps(truth, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({
        "eligible": len(eligible),
        "chosen": len(chosen),
        "chosen_ingredients": [r["ingredient"] for r in chosen],
        "manifest_fetches": len(manifest.get("fetches", [])),
        "truth_path": str((OUT / "truth.json").relative_to(ROOT)).replace("\\", "/"),
    }, indent=2))


if __name__ == "__main__":
    main()
