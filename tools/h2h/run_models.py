#!/usr/bin/env python3
"""Run the frozen H2H chatbot calls through OpenRouter (D122).

Reads OPENROUTER_API_KEY_D106 from the environment; never prints or writes it.
Writes raw responses and call metadata under local-data/h2h/runs/ (git-ignored).
Run from the repository root:
    python tools/h2h/run_models.py
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TRUTH = ROOT / "local-data" / "h2h" / "truth"
RUNS = ROOT / "local-data" / "h2h" / "runs"
MODELS = ["openai/gpt-6.3-astra", "anthropic/claude-sonnet-5.5"]
MAX_TOTAL = Decimal("3.00")
MAX_TOKENS = 6000
INPUT_BOUND_TOKENS = 1024
ENDPOINT = "https://openrouter.ai/api/v1/chat/completions"
MODELS_ENDPOINT = "https://openrouter.ai/api/v1/models"
KEY_ENV = "OPENROUTER_API_KEY_D106"

PROMPT_TEMPLATE = """You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "{ingredient}" in the United States, return one JSON object with exactly these keys:
{{
  "anda_holders": ["..."],
  "patents": [{{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}}],
  "recruiting_trials": ["NCT..."]
}}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object."""


def now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def slug(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", value.lower()).strip("_")


def write_json(path: Path, obj: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    tmp.replace(path)


def prompt_for(ingredient: str) -> str:
    return PROMPT_TEMPLATE.format(ingredient=ingredient)


def fetch_model_pricing() -> tuple[dict, list]:
    req = urllib.request.Request(MODELS_ENDPOINT, headers={"User-Agent": "MarketWindow-H2H/1.0"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        body = json.loads(resp.read().decode("utf-8"))
    pricing = {}
    for item in body.get("data", []):
        if item.get("id") in MODELS:
            pricing[item["id"]] = item.get("pricing") or {}
    return pricing, body.get("data", [])


def max_call_cost(pricing_row: dict) -> Decimal:
    def dec(key: str) -> Decimal:
        try:
            return Decimal(str(pricing_row.get(key, "0") or "0"))
        except Exception:
            return Decimal("0")
    prompt_price = dec("prompt")
    completion_price = dec("completion")
    request_price = dec("request")
    # If pricing is absent or zero, keep a conservative reserve so the USD 3 cap holds.
    bound = Decimal(INPUT_BOUND_TOKENS) * prompt_price + Decimal(MAX_TOKENS) * completion_price + request_price
    return bound if bound > 0 else Decimal("0.25")


def do_post(payload: dict, api_key: str, timeout: int = 240) -> tuple[int, bytes, dict]:
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": "MarketWindow-H2H/1.0",
        "X-Title": "Market Window H2H Chatbot D122",
    }
    req = urllib.request.Request(ENDPOINT, data=data, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.status, resp.read(), dict(resp.headers.items())
    except urllib.error.HTTPError as exc:
        return exc.code, exc.read() if hasattr(exc, "read") else b"", dict(exc.headers.items()) if exc.headers else {}


def extract_cost(response_json: dict) -> Decimal | None:
    usage = response_json.get("usage")
    if isinstance(usage, dict) and usage.get("cost") is not None:
        try:
            return Decimal(str(usage["cost"]))
        except Exception:
            return None
    if response_json.get("cost") is not None:
        try:
            return Decimal(str(response_json["cost"]))
        except Exception:
            return None
    return None


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true", help="Prepare plan and print call count without calling")
    args = parser.parse_args()

    api_key = os.environ.get(KEY_ENV, "")
    if not api_key and not args.dry_run:
        print("BLOCKED: environment variable OPENROUTER_API_KEY_D106 is missing", file=sys.stderr)
        return 2

    selection = json.loads((TRUTH / "selection.json").read_text(encoding="utf-8"))
    chosen = selection.get("chosen") or []
    if len(chosen) != 20:
        print(f"BLOCKED: expected 20 chosen drugs, found {len(chosen)}", file=sys.stderr)
        return 2

    RUNS.mkdir(parents=True, exist_ok=True)
    (RUNS / "prompt.txt").write_text(PROMPT_TEMPLATE + "\n", encoding="utf-8")

    pricing, models_payload = fetch_model_pricing()
    write_json(RUNS / "openrouter_models_snapshot.json", {
        "fetched_at": now_iso(),
        "source": MODELS_ENDPOINT,
        "models": [m for m in models_payload if m.get("id") in MODELS],
    })

    call_plan = [{"index": i, "ingredient": ing, "model": model}
                 for i, ing in enumerate(chosen)
                 for model in MODELS]
    manifest = {
        "declaration": "docs/evidence/H2H-CHATBOT-DECLARATION.md (commit 6664ec1)",
        "endpoint": ENDPOINT,
        "models": MODELS,
        "prompt_template_verbatim": PROMPT_TEMPLATE,
        "max_tokens": MAX_TOKENS,
        "temperature": "provider default (omitted)",
        "reasoning": "provider default (omitted)",
        "tools": "none",
        "web_search": "none",
        "usage_accounting": {"include": True},
        "max_total_usd": str(MAX_TOTAL),
        "input_bound_tokens": INPUT_BOUND_TOKENS,
        "pricing": {m: pricing.get(m, {}) for m in MODELS},
        "max_call_cost_usd_bound": {m: str(max_call_cost(pricing.get(m, {}))) for m in MODELS},
        "planned_calls": len(call_plan),
        "started_at": now_iso(),
    }
    write_json(RUNS / "run_manifest.json", manifest)
    if args.dry_run:
        print(json.dumps({"planned_calls": len(call_plan), "max_call_cost_usd_bound": manifest["max_call_cost_usd_bound"]}, indent=2))
        return 0

    state_path = RUNS / "run_state.json"
    if state_path.exists():
        state = json.loads(state_path.read_text(encoding="utf-8"))
    else:
        state = {"total_spend_usd": "0", "calls": [], "stopped_reason": None, "started_at": now_iso()}

    total = Decimal(str(state.get("total_spend_usd", "0")))
    stop_reason = state.get("stopped_reason")
    completed_keys = {
        (c["model"], c["ingredient"])
        for c in state.get("calls", [])
        if c.get("status") == "ok"
    }

    for idx, wanted in enumerate(call_plan):
        model = wanted["model"]
        ingredient = wanted["ingredient"]
        key = (model, ingredient)
        if key in completed_keys:
            continue
        if stop_reason:
            break
        model_dir = RUNS / slug(model)
        model_dir.mkdir(parents=True, exist_ok=True)
        stem = slug(ingredient)
        meta_path = model_dir / f"{stem}.meta.json"
        raw_path = model_dir / f"{stem}.response.json"
        prompt = prompt_for(ingredient)

        bound = max_call_cost(pricing.get(model, {}))
        if total + bound > MAX_TOTAL:
            stop_reason = f"budget_bound: running {total} + next-call bound {bound} > {MAX_TOTAL}"
            break

        payload = {
            "model": model,
            "messages": [{"role": "user", "content": prompt}],
            "max_tokens": MAX_TOKENS,
            "stream": False,
            "usage": {"include": True},
        }
        call_meta = {
            "call_index": len(state["calls"]),
            "model": model,
            "ingredient": ingredient,
            "prompt_verbatim": prompt,
            "request_started_at": now_iso(),
            "endpoint": ENDPOINT,
            "max_tokens": MAX_TOKENS,
            "temperature": "provider default (omitted)",
            "reasoning": "provider default (omitted)",
            "tools": None,
            "web_search": None,
            "attempts": [],
        }
        write_json(meta_path, call_meta)

        response_json = None
        response_bytes = b""
        transport_error = None
        for attempt_no in range(2):  # one retry only on a transport error
            attempt_started = now_iso()
            try:
                status, body, resp_headers = do_post(payload, api_key)
                error_kind = None
                if status in (429, 500, 502, 503, 504):
                    error_kind = "http_transport"
            except Exception as exc:  # transport error
                status, body, resp_headers = None, b"", {}
                error_kind = f"transport:{type(exc).__name__}"
                transport_error = str(exc)
            attempt_raw_path = None
            if body:
                suffix = f".attempt{attempt_no}.response.json"
                attempt_raw_path = model_dir / f"{stem}{suffix}"
                attempt_raw_path.write_bytes(body)
            call_meta["attempts"].append({
                "attempt": attempt_no,
                "started_at": attempt_started,
                "ended_at": now_iso(),
                "http_status": status,
                "raw_path": str(attempt_raw_path.relative_to(ROOT)).replace("\\", "/") if attempt_raw_path else None,
                "bytes": len(body),
                "sha256": sha256_bytes(body) if body else None,
                "transport_error": error_kind,
                "error_detail_sanitised": (transport_error[:300] if transport_error else None),
            })
            write_json(meta_path, call_meta)
            if error_kind is not None and attempt_no == 0:
                time.sleep(2.0)
                transport_error = None
                continue
            response_bytes = body
            if error_kind is None and status == 200:
                try:
                    response_json = json.loads(body.decode("utf-8"))
                except Exception as exc:
                    call_meta["parse_error"] = f"response JSON parse: {type(exc).__name__}"
            break

        call_meta["ended_at"] = now_iso()
        if response_bytes:
            raw_path.write_bytes(response_bytes)
            call_meta["raw_response_path"] = str(raw_path.relative_to(ROOT)).replace("\\", "/")
            call_meta["raw_response_sha256"] = sha256_bytes(response_bytes)
            call_meta["raw_response_bytes"] = len(response_bytes)

        if response_json is None:
            call_meta["status"] = "failed_no_json"
            write_json(meta_path, call_meta)
            state["calls"].append({"model": model, "ingredient": ingredient, "status": "failed_no_json", "meta_path": str(meta_path.relative_to(ROOT)).replace("\\", "/")})
            state["stopped_reason"] = "call returned no JSON response"
            stop_reason = state["stopped_reason"]
            write_json(state_path, state)
            break
        if response_json.get("error"):
            call_meta["status"] = "failed_api_error"
            call_meta["api_error"] = response_json.get("error")
            write_json(meta_path, call_meta)
            state["calls"].append({"model": model, "ingredient": ingredient, "status": "failed_api_error", "meta_path": str(meta_path.relative_to(ROOT)).replace("\\", "/")})
            state["stopped_reason"] = "OpenRouter returned an error object"
            stop_reason = state["stopped_reason"]
            write_json(state_path, state)
            break

        usd = extract_cost(response_json)
        if usd is None:
            call_meta["status"] = "failed_no_cost"
            write_json(meta_path, call_meta)
            state["calls"].append({"model": model, "ingredient": ingredient, "status": "failed_no_cost", "meta_path": str(meta_path.relative_to(ROOT)).replace("\\", "/")})
            state["stopped_reason"] = "OpenRouter response omitted usage.cost"
            stop_reason = state["stopped_reason"]
            write_json(state_path, state)
            break

        total += usd
        call_meta["status"] = "ok"
        call_meta["usage"] = response_json.get("usage")
        call_meta["cost_usd"] = str(usd)
        call_meta["cumulative_spend_usd"] = str(total.quantize(Decimal("0.000001"), rounding=ROUND_HALF_UP))
        call_meta["model_returned"] = response_json.get("model")
        call_meta["generation_id"] = response_json.get("id")
        write_json(meta_path, call_meta)
        state["total_spend_usd"] = str(total)
        state["calls"].append({
            "model": model,
            "ingredient": ingredient,
            "status": "ok",
            "cost_usd": str(usd),
            "meta_path": str(meta_path.relative_to(ROOT)).replace("\\", "/"),
        })
        write_json(state_path, state)
        if total >= MAX_TOTAL:
            stop_reason = f"running spend {total} reached USD {MAX_TOTAL}"
            state["stopped_reason"] = stop_reason
            write_json(state_path, state)
            print(f"STOP: {stop_reason}", flush=True)
            break
        print(f"[{len(state['calls']):02d}/40] {model} | {ingredient} | ${usd} | total ${total}", flush=True)

    state["finished_at"] = now_iso()
    state["total_spend_usd"] = str(total)
    if state.get("stopped_reason") is None and stop_reason is None:
        state["completed_all_planned_calls"] = len([c for c in state["calls"] if c.get("status") == "ok"]) == len(call_plan)
    write_json(state_path, state)
    manifest = json.loads((RUNS / "run_manifest.json").read_text(encoding="utf-8"))
    manifest["finished_at"] = state["finished_at"]
    manifest["total_spend_usd"] = str(total)
    manifest["stopped_reason"] = state.get("stopped_reason")
    manifest["completed_calls"] = len([c for c in state["calls"] if c.get("status") == "ok"])
    write_json(RUNS / "run_manifest.json", manifest)
    print(json.dumps({
        "completed_calls": manifest["completed_calls"],
        "planned_calls": manifest["planned_calls"],
        "total_spend_usd": str(total),
        "stopped_reason": state.get("stopped_reason"),
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
