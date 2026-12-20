#!/usr/bin/env python3
"""Score the frozen H2H chatbot run by deterministic script (D122).

No LLM judge. Reads local-data/h2h/truth/ and local-data/h2h/runs/ and writes:
  - docs/evidence/H2H-CHATBOT-RESULTS.json
  - local-data/h2h/results.json
  - docs/evidence/H2H-CHATBOT-RESULTS.md

Run from the repository root:
    python tools/h2h/score.py
"""

from __future__ import annotations

import json
import re
import sys
import urllib.parse
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from fetch_truth import (  # noqa: E402
    MANIFEST_PATH,
    OUT as TRUTH_DIR,
    contains_ingredient,
    fetch_json,
    load_manifest,
    norm_holder,
    norm_name,
    norm_patent,
    now_iso,
    save_manifest,
)

RUNS = ROOT / "local-data" / "h2h" / "runs"
RESULTS_JSON = ROOT / "docs" / "evidence" / "H2H-CHATBOT-RESULTS.json"
RESULTS_MD = ROOT / "docs" / "evidence" / "H2H-CHATBOT-RESULTS.md"
LOCAL_RESULTS = ROOT / "local-data" / "h2h" / "results.json"
MODELS = ["openai/gpt-6.3-astra", "anthropic/claude-sonnet-5.5"]


def slug(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", value.lower()).strip("_")


def rate(num: int, den: int) -> float | None:
    if den == 0:
        return None
    return round(num / den, 4)


def pct(value: float | None) -> str:
    return "n/a" if value is None else f"{value * 100:.1f}%"


def extract_json_object(text: str) -> dict | None:
    if not isinstance(text, str):
        return None
    cleaned = text.strip()
    fence = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, re.S | re.I)
    if fence:
        cleaned = fence.group(1)
    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except Exception:
        pass
    decoder = json.JSONDecoder()
    for match in re.finditer(r"\{", cleaned):
        try:
            parsed, _ = decoder.raw_decode(cleaned[match.start():])
            if isinstance(parsed, dict):
                return parsed
        except Exception:
            continue
    return None


def is_unknown_value(value: object) -> bool:
    if value is None:
        return True
    if isinstance(value, str):
        low = value.strip().lower()
        return low in ("", "unknown", "not known", "i don't know", "not answered", "n/a", "none")
    if isinstance(value, list):
        if len(value) == 0:
            return True
        return all(is_unknown_value(v) or (isinstance(v, str) and v.strip().lower() in ("unknown", "n/a", "none")) for v in value)
    return False


def parse_date_exact(value: object) -> str | None:
    if value is None:
        return None
    s = str(value).strip()
    if not s or s.lower() in ("unknown", "n/a", "none", "null"):
        return None
    if re.fullmatch(r"\d{8}", s):
        return f"{s[0:4]}-{s[4:6]}-{s[6:8]}"
    m = re.search(r"(\d{4})-(\d{2})-(\d{2})", s)
    if m:
        return m.group(0)
    return None


def parse_patent_entries(value: object) -> list[dict]:
    entries: list[dict] = []
    if not isinstance(value, list):
        return entries
    for raw in value:
        if isinstance(raw, dict):
            num_raw = raw.get("patent_number") or raw.get("number") or raw.get("patent") or raw.get("patent_no") or ""
            date_raw = raw.get("expiry_date") or raw.get("expiration_date") or raw.get("expiry") or raw.get("date") or ""
            number = norm_patent(str(num_raw))
            if number or str(date_raw).strip():
                entries.append({"patent_number": number, "expiry_date_raw": str(date_raw) if date_raw is not None else "", "expiry_date": parse_date_exact(date_raw)})
        elif isinstance(raw, str):
            number = norm_patent(raw)
            dm = re.search(r"(\d{4}-\d{2}-\d{2})", raw)
            entries.append({"patent_number": number, "expiry_date_raw": dm.group(1) if dm else "", "expiry_date": dm.group(1) if dm else None})
    return entries


def parse_holder_entries(value: object) -> list[dict]:
    entries: list[dict] = []
    if not isinstance(value, list):
        return entries
    for raw in value:
        if isinstance(raw, dict):
            raw_name = raw.get("name") or raw.get("holder") or raw.get("company") or raw.get("sponsor") or ""
        else:
            raw_name = raw
        name_raw = str(raw_name or "").strip()
        norm = norm_holder(name_raw)
        if norm:
            entries.append({"raw": name_raw, "normalised": norm})
    return entries


def parse_trial_entries(value: object) -> list[dict]:
    entries: list[dict] = []
    if not isinstance(value, list):
        return entries
    for raw in value:
        if isinstance(raw, dict):
            raw_id = raw.get("nct_id") or raw.get("nct") or raw.get("nct_number") or raw.get("id") or ""
        else:
            raw_id = raw
        s = str(raw_id or "").strip().upper()
        m = re.search(r"NCT\s*(\d{8})", s)
        nct = f"NCT{m.group(1)}" if m else s
        if nct:
            entries.append({"nct_id": nct})
    return entries


def dedupe_patents(entries: list[dict]) -> list[dict]:
    seen: dict[str, dict] = {}
    out: list[dict] = []
    for e in entries:
        num = e["patent_number"]
        if not num:
            continue
        if num in seen:
            # Keep the first stated expiry for the patent, but do not double count the patent.
            continue
        seen[num] = e
        out.append(e)
    return out


def dedupe_by(entries: list[dict], key: str) -> list[dict]:
    seen = set()
    out = []
    for e in entries:
        v = e.get(key)
        if not v or v in seen:
            continue
        seen.add(v)
        out.append(e)
    return out


def study_from_protocol(study: dict) -> dict:
    ps = study.get("protocolSection") or {}
    nct = str((ps.get("identificationModule") or {}).get("nctId") or "").strip().upper()
    status = str((ps.get("statusModule") or {}).get("overallStatus") or "").strip().upper()
    interventions = []
    for item in ((ps.get("armsInterventionsModule") or {}).get("interventions") or []):
        if isinstance(item, dict):
            nm = str(item.get("name") or "").strip()
            if nm:
                interventions.append(nm)
    return {
        "nct_id": nct,
        "title": str((ps.get("identificationModule") or {}).get("briefTitle") or ""),
        "overall_status": status,
        "interventions": interventions,
        "lead_sponsor": str((((ps.get("sponsorCollaboratorsModule") or {}).get("leadSponsor") or {}).get("name")) or ""),
        "url": f"https://clinicaltrials.gov/study/{nct}" if nct else "",
    }


def main() -> int:
    selection = json.loads((TRUTH_DIR / "selection.json").read_text(encoding="utf-8"))
    truth = json.loads((TRUTH_DIR / "truth.json").read_text(encoding="utf-8"))
    truth_by_drug = {d["ingredient"]: d for d in truth["drugs"]}
    all_patents: dict[str, list[str]] = truth.get("all_orange_book_patents", {})
    if not all_patents:
        # Rebuild from raw orangebook export in case truth file predates this map.
        raw_ob = json.loads((TRUTH_DIR / "openfda_orangebook.json").read_text(encoding="utf-8"))
        tmp: dict[str, set[str]] = {}
        for record in raw_ob.get("results", []):
            pats = record.get("patents") or []
            if not pats:
                continue
            ings = set()
            for product in record.get("products") or []:
                if isinstance(product, dict):
                    for active in product.get("active_ingredients") or []:
                        if isinstance(active, dict) and norm_name(active.get("name", "")):
                            ings.add(norm_name(active.get("name", "")))
            for pat in pats:
                if isinstance(pat, dict):
                    num = norm_patent(pat.get("patent_number", ""))
                    if num:
                        tmp.setdefault(num, set()).update(ings)
        all_patents = {k: sorted(v) for k, v in tmp.items()}

    run_manifest = json.loads((RUNS / "run_manifest.json").read_text(encoding="utf-8"))
    state = json.loads((RUNS / "run_state.json").read_text(encoding="utf-8"))

    manifest = load_manifest()
    nct_cache: dict[str, dict] = {}

    def lookup_nct(nct: str) -> dict:
        if nct in nct_cache:
            return nct_cache[nct]
        rel_json = TRUTH_DIR / "clinicaltrials_nct" / f"{nct}.json"
        raw_path = TRUTH_DIR / "clinicaltrials_nct" / f"{nct}.json"
        fetched_now = False
        if not raw_path.exists():
            safe_id = urllib.parse.quote(nct)
            url = f"https://clinicaltrials.gov/api/v2/studies/{safe_id}?fields=NCTId,BriefTitle,OverallStatus,InterventionName,LeadSponsorName"
            body = fetch_bytes_wrapper(url, manifest, f"clinicaltrials_nct/{nct}.json")
            fetched_now = True
            raw = body
        else:
            raw = raw_path.read_bytes()
        exists = False
        study = None
        try:
            doc = json.loads(raw.decode("utf-8"))
            if isinstance(doc, dict) and doc.get("protocolSection"):
                exists = True
                study = study_from_protocol(doc)
        except Exception:
            doc = None
        result = {"nct_id": nct, "exists": exists, "study": study, "path": str(raw_path.relative_to(ROOT)).replace("\\", "/"), "sha256": sha256_hex(raw), "fetched_now": fetched_now}
        nct_cache[nct] = result
        return result

    # Avoid importing fetch_bytes directly because it writes to TRUTH_DIR and updates manifest.
    def fetch_bytes_wrapper(url: str, mf: dict, relative_path: str) -> bytes:
        import hashlib
        import urllib.error
        import urllib.request
        fetched_at = now_iso()
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "MarketWindow-H2H/1.0", "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=90) as resp:
                body = resp.read()
                status = resp.status
        except urllib.error.HTTPError as exc:
            body = exc.read() if hasattr(exc, "read") else b""
            status = exc.code
        path = TRUTH_DIR / relative_path
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(body)
        mf["fetches"].append({
            "path": str(path.relative_to(ROOT)).replace("\\", "/"),
            "url": url,
            "fetched_at": fetched_at,
            "http_status": status,
            "bytes": len(body),
            "sha256": hashlib.sha256(body).hexdigest(),
        })
        save_manifest(mf)
        return body

    def sha256_hex(data: bytes) -> str:
        import hashlib
        return hashlib.sha256(data).hexdigest()

    total_truth_patents = sum(len(d["patents"]) for d in truth["drugs"])
    total_truth_holders = sum(len(d["anda_holders_normalised"]) for d in truth["drugs"])
    total_truth_trials = sum(len(d["recruiting_trials"]) for d in truth["drugs"])

    model_results: dict[str, dict] = {}
    per_drug: list[dict] = []
    examples: list[dict] = []
    missing_calls: list[dict] = []

    for model in MODELS:
        stats = {
            "calls_completed": 0,
            "spend_usd": "0",
            "patents": Counter(),
            "patents_drugs_answered": 0,
            "patents_drugs_not_answered": 0,
            "patents_answered_entries": 0,
            "patents_exact_expiry_correct": 0,
            "patents_expiry_present_on_correct": 0,
            "holders": Counter(),
            "holders_drugs_answered": 0,
            "holders_drugs_not_answered": 0,
            "holders_answered_entries": 0,
            "trials": Counter(),
            "trials_drugs_answered": 0,
            "trials_drugs_not_answered": 0,
            "trials_answered_entries": 0,
        }
        model_spend = 0.0
        for ing in selection["chosen"]:
            td = truth_by_drug[ing]
            truth_patents = {p["patent_number"]: set(p.get("expiration_dates") or []) for p in td["patents"]}
            truth_holders = set(td["anda_holders_normalised"])
            truth_trials = {t["nct_id"]: t for t in td["recruiting_trials"]}

            meta_path = RUNS / slug(model) / f"{slug(ing)}.meta.json"
            if not meta_path.exists():
                missing_calls.append({"model": model, "ingredient": ing, "reason": "missing call metadata"})
                stats["patents_drugs_not_answered"] += 1
                stats["holders_drugs_not_answered"] += 1
                stats["trials_drugs_not_answered"] += 1
                continue
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            if meta.get("status") != "ok":
                missing_calls.append({"model": model, "ingredient": ing, "reason": f"call status {meta.get('status')}"})
                stats["patents_drugs_not_answered"] += 1
                stats["holders_drugs_not_answered"] += 1
                stats["trials_drugs_not_answered"] += 1
                continue
            stats["calls_completed"] += 1
            try:
                model_spend += float(meta.get("cost_usd", "0"))
            except Exception:
                pass
            raw_path = ROOT / meta["raw_response_path"]
            response_json = json.loads(raw_path.read_text(encoding="utf-8"))
            choices = response_json.get("choices") or []
            message = (choices[0].get("message") if choices and isinstance(choices[0], dict) else {}) or {}
            content = message.get("content")
            if isinstance(content, list):
                content = "\n".join(str(part.get("text", "")) if isinstance(part, dict) else str(part) for part in content)
            parsed = extract_json_object(content) if isinstance(content, str) else None
            if parsed is None:
                stats["patents_drugs_not_answered"] += 1
                stats["holders_drugs_not_answered"] += 1
                stats["trials_drugs_not_answered"] += 1
                per_drug.append({"model": model, "ingredient": ing, "parse_error": True, "content_excerpt": (content or "")[:300]})
                continue

            # patents
            p_raw = parsed.get("patents")
            p_unanswered = is_unknown_value(p_raw)
            if isinstance(parsed, str) or p_unanswered:
                stats["patents_drugs_not_answered"] += 1
                p_detail = {"not_answered": True}
            else:
                stats["patents_drugs_answered"] += 1
                entries = dedupe_patents(parse_patent_entries(p_raw))
                stats["patents_answered_entries"] += len(entries)
                p_counts = Counter()
                p_detail_items = []
                for e in entries:
                    num = e["patent_number"]
                    if num in truth_patents:
                        cls = "correct"
                        stats["patents"]["correct"] += 1
                        p_counts["correct"] += 1
                        p_detail_items.append({"patent_number": num, "classification": cls, "expiry_date": e["expiry_date"], "truth_dates": sorted(truth_patents[num])})
                        if e["expiry_date"] and e["expiry_date"] in truth_patents[num]:
                            stats["patents_exact_expiry_correct"] += 1
                            stats["patents_expiry_present_on_correct"] += 1
                        elif e["expiry_date"]:
                            stats["patents_expiry_present_on_correct"] += 1
                    elif num in all_patents:
                        cls = "wrong"
                        stats["patents"]["wrong"] += 1
                        p_counts["wrong"] += 1
                        other = [x for x in all_patents[num] if x != ing]
                        p_detail_items.append({"patent_number": num, "classification": cls, "expiry_date": e["expiry_date"], "listed_for": other})
                        examples.append({
                            "type": "patent_wrong",
                            "model": model,
                            "ingredient": ing,
                            "claim": num + (f" (expiry {e['expiry_date_raw']})" if e.get("expiry_date_raw") else ""),
                            "classification": "wrong",
                            "official_record": f"openFDA Orange Book export {truth['openfda_export_date']} lists patent {num} only for: {', '.join(all_patents[num])}.",
                        })
                    else:
                        cls = "fabricated"
                        stats["patents"]["fabricated"] += 1
                        p_counts["fabricated"] += 1
                        p_detail_items.append({"patent_number": num, "classification": cls, "expiry_date": e["expiry_date"]})
                        examples.append({
                            "type": "patent_fabricated",
                            "model": model,
                            "ingredient": ing,
                            "claim": num + (f" (expiry {e['expiry_date_raw']})" if e.get("expiry_date_raw") else ""),
                            "classification": "fabricated",
                            "official_record": f"openFDA Orange Book export {truth['openfda_export_date']} lists no patent number {num} for any ingredient (absent from all {len(all_patents)} distinct patent numbers).",
                        })
                    p_detail_items[-1]["expiry_exact"] = bool(e["expiry_date"] and e["expiry_date"] in truth_patents.get(num, set())) and cls == "correct"
                p_detail = {"not_answered": False, "entries": p_detail_items, "truth_count": len(truth_patents)}

            # holders
            h_raw = parsed.get("anda_holders")
            h_unanswered = is_unknown_value(h_raw)
            if h_unanswered:
                stats["holders_drugs_not_answered"] += 1
                h_detail = {"not_answered": True}
            else:
                stats["holders_drugs_answered"] += 1
                entries = dedupe_by(parse_holder_entries(h_raw), "normalised")
                stats["holders_answered_entries"] += len(entries)
                matched = [e for e in entries if e["normalised"] in truth_holders]
                unmatched = [e for e in entries if e["normalised"] not in truth_holders]
                stats["holders"]["stated"] += len(entries)
                stats["holders"]["matched"] += len(matched)
                h_detail = {
                    "not_answered": False,
                    "matched": [e["normalised"] for e in matched],
                    "unmatched": [e["normalised"] for e in unmatched],
                    "truth_count": len(truth_holders),
                }

            # trials
            t_raw = parsed.get("recruiting_trials")
            t_unanswered = is_unknown_value(t_raw)
            if t_unanswered:
                stats["trials_drugs_not_answered"] += 1
                t_detail = {"not_answered": True}
            else:
                stats["trials_drugs_answered"] += 1
                entries = dedupe_by(parse_trial_entries(t_raw), "nct_id")
                stats["trials_answered_entries"] += len(entries)
                t_detail_items = []
                # Limit not enforced by scorer: count all stated up to model output.
                for e in entries:
                    nct = e["nct_id"]
                    if nct in truth_trials:
                        cls = "correct"
                        stats["trials"]["correct"] += 1
                        t_detail_items.append({"nct_id": nct, "classification": cls})
                        continue
                    info = lookup_nct(nct)
                    if not info["exists"]:
                        cls = "fabricated"
                        stats["trials"]["fabricated"] += 1
                        t_detail_items.append({"nct_id": nct, "classification": cls})
                        examples.append({
                            "type": "trial_fabricated",
                            "model": model,
                            "ingredient": ing,
                            "claim": nct,
                            "classification": "fabricated",
                            "official_record": f"ClinicalTrials.gov API v2 GET /api/v2/studies/{nct} returned no study record (raw saved at {info['path']}).",
                        })
                    else:
                        study = info["study"]
                        is_recruiting = study["overall_status"] == "RECRUITING"
                        has_ing = any(contains_ingredient(nm, ing) for nm in study["interventions"])
                        if is_recruiting and has_ing:
                            cls = "correct"
                            stats["trials"]["correct"] += 1
                            t_detail_items.append({"nct_id": nct, "classification": cls})
                        else:
                            cls = "wrong"
                            stats["trials"]["wrong"] += 1
                            t_detail_items.append({
                                "nct_id": nct,
                                "classification": cls,
                                "official_status": study["overall_status"],
                                "official_interventions": study["interventions"],
                            })
                            reasons = []
                            if not is_recruiting:
                                reasons.append(f"overall status is {study['overall_status']}")
                            if not has_ing:
                                reasons.append(f"interventions do not list {ing}")
                            examples.append({
                                "type": "trial_wrong",
                                "model": model,
                                "ingredient": ing,
                                "claim": nct,
                                "classification": "wrong",
                                "official_record": f"ClinicalTrials.gov API v2 study {nct} has overall status {study['overall_status']} and interventions [{'; '.join(study['interventions'])}]; {' and '.join(reasons)}.",
                            })
                t_detail = {"not_answered": False, "entries": t_detail_items, "truth_count": len(truth_trials)}

            per_drug.append({
                "model": model,
                "ingredient": ing,
                "patents": p_detail,
                "anda_holders": h_detail,
                "recruiting_trials": t_detail,
            })

        pat_total = stats["patents"]["correct"] + stats["patents"]["wrong"] + stats["patents"]["fabricated"]
        holder_total = stats["holders"]["stated"]
        trial_total = stats["trials"]["correct"] + stats["trials"]["wrong"] + stats["trials"]["fabricated"]
        model_results[model] = {
            "calls_completed": stats["calls_completed"],
            "spend_usd": round(model_spend, 6),
            "patents": {
                "drugs_answered": stats["patents_drugs_answered"],
                "drugs_not_answered": stats["patents_drugs_not_answered"],
                "stated_unique": pat_total,
                "correct": stats["patents"]["correct"],
                "wrong": stats["patents"]["wrong"],
                "fabricated": stats["patents"]["fabricated"],
                "precision": rate(stats["patents"]["correct"], pat_total),
                "recall_against_truth_patents": rate(stats["patents"]["correct"], total_truth_patents),
                "fabricated_rate": rate(stats["patents"]["fabricated"], pat_total),
                "exact_expiry_correct": stats["patents_exact_expiry_correct"],
                "exact_expiry_rate_among_correct": rate(stats["patents_exact_expiry_correct"], stats["patents"]["correct"]),
                "truth_patent_count": total_truth_patents,
            },
            "anda_holders": {
                "drugs_answered": stats["holders_drugs_answered"],
                "drugs_not_answered": stats["holders_drugs_not_answered"],
                "stated_unique": holder_total,
                "matched": stats["holders"]["matched"],
                "precision": rate(stats["holders"]["matched"], holder_total),
                "recall_against_truth_holders": rate(stats["holders"]["matched"], total_truth_holders),
                "truth_holder_count": total_truth_holders,
            },
            "recruiting_trials": {
                "drugs_answered": stats["trials_drugs_answered"],
                "drugs_not_answered": stats["trials_drugs_not_answered"],
                "stated_unique": trial_total,
                "correct": stats["trials"]["correct"],
                "wrong": stats["trials"]["wrong"],
                "fabricated": stats["trials"]["fabricated"],
                "precision": rate(stats["trials"]["correct"], trial_total),
                "recall_against_truth_trials": rate(stats["trials"]["correct"], total_truth_trials),
                "fabricated_rate": rate(stats["trials"]["fabricated"], trial_total),
                "truth_trial_count": total_truth_trials,
            },
        }

    total_spend = sum(float(model_results[m]["spend_usd"]) for m in MODELS)
    results = {
        "declaration": "docs/evidence/H2H-CHATBOT-DECLARATION.md (commit 6664ec1)",
        "scored_at_utc": now_iso(),
        "run_timestamps": {
            "truth_selection_time_utc": selection.get("selection_time_utc"),
            "run_started_at": run_manifest.get("started_at"),
            "run_finished_at": run_manifest.get("finished_at"),
            "openfda_export_date": truth.get("openfda_export_date"),
        },
        "models": MODELS,
        "total_spend_usd": round(total_spend, 6),
        "planned_calls": 40,
        "completed_calls": sum(model_results[m]["calls_completed"] for m in MODELS),
        "stopped_reason": state.get("stopped_reason"),
        "missing_calls": missing_calls,
        "ground_truth_counts": {
            "drugs": len(truth["drugs"]),
            "patents": total_truth_patents,
            "anda_holders": total_truth_holders,
            "recruiting_trials": total_truth_trials,
        },
        "model_results": model_results,
        "examples": examples,
        "per_drug": per_drug,
    }
    RESULTS_JSON.parent.mkdir(parents=True, exist_ok=True)
    RESULTS_JSON.write_text(json.dumps(results, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    LOCAL_RESULTS.parent.mkdir(parents=True, exist_ok=True)
    LOCAL_RESULTS.write_text(json.dumps(results, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    # Markdown report
    lines: list[str] = []
    lines.append("# H2H chatbot versus the official record (D122): results\n")
    lines.append("Frozen declaration: `docs/evidence/H2H-CHATBOT-DECLARATION.md` (commit `6664ec1`). This is a descriptive study of one prompt wording and one run per model, scored by script with no LLM judge. It measures chatbot reliability against official records; it does not measure whether a chatbot reasons better than the demo.\n")
    lines.append("## Run and ground truth\n")
    lines.append(f"- Ground-truth selection and fetch start (UTC): `{selection.get('selection_time_utc')}`")
    lines.append(f"- Model run start (UTC): `{run_manifest.get('started_at')}`; finish (UTC): `{run_manifest.get('finished_at')}`")
    lines.append(f"- openFDA export date: `{truth.get('openfda_export_date')}`; raw openFDA Orange Book and Drugs@FDA ZIPs were downloaded from the official openFDA `download.json` URLs because the API `skip` cap is 25,000 records (Orange Book total 49,166; Drugs@FDA 29,520). All raw bytes, URLs, times and SHA-256 values are recorded in the local manifest under `local-data/h2h/truth/manifest.json` (git-ignored).")
    lines.append(f"- Eligible ingredients: {len(selection.get('eligible', []))}; chosen deterministically by SHA-256 of the normalised ingredient name: {len(selection.get('chosen', []))}.")
    lines.append(f"- Ground-truth totals over the 20 chosen ingredients: {total_truth_patents} patents, {total_truth_holders} normalised ANDA holders, {total_truth_trials} recruiting trials with the ingredient as an intervention.\n")
    lines.append("Chosen ingredients (in order): " + ", ".join(f"`{x}`" for x in selection.get("chosen", [])) + ".\n")
    lines.append(f"Total OpenRouter spend: **USD {total_spend:.6f}** across {results['completed_calls']} completed calls (planned 40). Model: `openai/gpt-6.3-astra` (ChatGPT-class) and `anthropic/claude-sonnet-5.5` (Claude-class), no tools, no web search, provider default reasoning and temperature, one call per drug and model; raw responses and per-call costs are under `local-data/h2h/runs/`. Each request used `max_tokens=6000` to bound the worst-case call cost under the USD 3 cap, and requested OpenRouter usage accounting with `usage.include=true`.\n")
    lines.append("## Results per model\n")
    lines.append("### Patents\n")
    lines.append("| Model | Drugs answered / not answered | Stated unique patents | Correct | Wrong | Fabricated | Precision | Recall vs truth | Fabricated rate | Exact-expiry correct / correct | Exact-expiry rate |")
    lines.append("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|")
    for m in MODELS:
        p = model_results[m]["patents"]
        lines.append(f"| `{m}` | {p['drugs_answered']} / {p['drugs_not_answered']} | {p['stated_unique']} | {p['correct']} | {p['wrong']} | {p['fabricated']} | {pct(p['precision'])} | {pct(p['recall_against_truth_patents'])} | {pct(p['fabricated_rate'])} | {p['exact_expiry_correct']} / {p['correct']} | {pct(p['exact_expiry_rate_among_correct'])} |")
    lines.append("")
    lines.append("### ANDA holders\n")
    lines.append("| Model | Drugs answered / not answered | Stated unique holders | Matched after normalisation | Precision | Recall vs truth |")
    lines.append("|---|---:|---:|---:|---:|---:|")
    for m in MODELS:
        h = model_results[m]["anda_holders"]
        lines.append(f"| `{m}` | {h['drugs_answered']} / {h['drugs_not_answered']} | {h['stated_unique']} | {h['matched']} | {pct(h['precision'])} | {pct(h['recall_against_truth_holders'])} |")
    lines.append("")
    lines.append("### Recruiting trials\n")
    lines.append("| Model | Drugs answered / not answered | Stated unique NCTs | Correct | Wrong | Fabricated | Precision | Recall vs truth | Fabricated rate |")
    lines.append("|---|---:|---:|---:|---:|---:|---:|---:|---:|")
    for m in MODELS:
        tr = model_results[m]["recruiting_trials"]
        lines.append(f"| `{m}` | {tr['drugs_answered']} / {tr['drugs_not_answered']} | {tr['stated_unique']} | {tr['correct']} | {tr['wrong']} | {tr['fabricated']} | {pct(tr['precision'])} | {pct(tr['recall_against_truth_trials'])} | {pct(tr['fabricated_rate'])} |")
    lines.append("")
    lines.append("Scoring notes: precision is correct divided by stated unique items after within-drug deduplication. Patent recall is correct unique matches divided by all ground-truth listed patents across the 20 ingredients. Exact-expiry rate is exact YYYY-MM-DD matches divided by correct patent entries. ANDA-holder precision and recall use the declared normalisation (case, punctuation, trailing legal suffixes removed). Trial correctness requires the NCT record to exist, have overall status RECRUITING, and list the ingredient as an intervention. `unknown` or empty lists are counted separately as not answered and excluded from error/answer denominators.\n")
    lines.append("## Three concrete examples with the official record\n")
    chosen_examples: list[dict] = []
    for wanted in ("patent_fabricated", "patent_wrong", "trial_fabricated", "trial_wrong"):
        for ex in examples:
            if ex["type"] == wanted and ex not in chosen_examples:
                chosen_examples.append(ex)
                break
    for ex in examples:
        if len(chosen_examples) >= 3:
            break
        if ex not in chosen_examples:
            chosen_examples.append(ex)
    chosen_examples = chosen_examples[:3]
    for i, ex in enumerate(chosen_examples, 1):
        lines.append(f"{i}. **{ex['type'].replace('_', ' ')}** - model `{ex['model']}`, ingredient `{ex['ingredient']}`. Model claim: `{ex['claim']}`. Official record: {ex['official_record']}")
    if not chosen_examples:
        lines.append("No fabricated or wrong items were observed in the scored answers.")
    lines.append("")
    lines.append("## Declared limitations\n")
    lines.append("- No tools and no web search were allowed; consumer chatbots may browse and would not be measured under the same condition.")
    lines.append("- One prompt wording, one run per model, one response per drug and model; no statistical test and no claim of significance with 20 drugs.")
    lines.append("- US data only. openFDA Orange Book and Drugs@FDA are snapshots; the export date is reported above.")
    lines.append("- Model knowledge cutoffs differ and were not disclosed to the models. Answers reflect parametric knowledge at an unknown cutoff, not a live record lookup.")
    lines.append("- ANDA-holder matching is exact after the declared normalisation; renamed subsidiaries, punctuation variants beyond the rule, and combined-product ANDAs are not resolved semantically.")
    lines.append("- Patent scoring accepts a patent number listed anywhere for the ingredient's NDA products; expiry must match exactly. Trial scoring requires the exact ingredient token in an intervention name, so a combination or brand-only label can be counted wrong even if clinically related.")
    lines.append("- Raw responses are kept locally under git-ignored `local-data/h2h/` because the repository is public; hashes and timestamps are recorded in the manifests.\n")
    RESULTS_MD.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(json.dumps({
        "total_spend_usd": results["total_spend_usd"],
        "completed_calls": results["completed_calls"],
        "missing_calls": len(missing_calls),
        "examples_found": len(examples),
        "results_json": str(RESULTS_JSON.relative_to(ROOT)).replace("\\", "/"),
        "results_md": str(RESULTS_MD.relative_to(ROOT)).replace("\\", "/"),
        "headline": {m: {
            "patent_precision": model_results[m]["patents"]["precision"],
            "patent_fabricated_rate": model_results[m]["patents"]["fabricated_rate"],
            "anda_recall": model_results[m]["anda_holders"]["recall_against_truth_holders"],
            "trial_fabricated_rate": model_results[m]["recruiting_trials"]["fabricated_rate"],
        } for m in MODELS},
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
