"""Run one redacted Market Window connection check per configured provider."""

import csv
import http.client
import json
import logging
import os
from contextlib import contextmanager
from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path
import re
import sys
from time import monotonic
from urllib.parse import urlencode, urlsplit
import warnings


HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
LEDGER = HERE / "spend-ledger.csv"
FIELDS = ("timestamp_utc", "provider", "model", "prompt_tokens",
          "completion_tokens", "cost_usd", "cost_basis")
OPENROUTER = "https://openrouter.ai/api/v1"
TYPHOON = "https://api.opentyphoon.ai/v1"
GEMINI = "https://generativelanguage.googleapis.com/v1beta"
MODEL = "deepseek/deepseek-v4.1-flash"
MAX_TOKENS = 16
MAX_INPUT = 1_048_576  # Published model context, including provider framing.
INPUT_PER_M = Decimal("0.051")
OUTPUT_PER_M = Decimal("0.567")
D50_CAP = Decimal("10")
PREFLIGHT = (MAX_INPUT * INPUT_PER_M + MAX_TOKENS * OUTPUT_PER_M) / 1_000_000
TIMEOUT = 20
PATENTS_DRY_SQL = (
    "SELECT publication_number, country_code "
    "FROM `patents-public-data.patents.publications` "
    "WHERE publication_number = 'US-10000000-B2'"
)
SENSITIVE_NAMES = (
    "OPENROUTER_API_KEY", "TYPHOON_API_KEY", "GEMINI_API_KEY",
    "GOOGLE_APPLICATION_CREDENTIALS",
)


class Skip(Exception):
    """Carries only fixed configuration variable names."""


class CheckFailed(Exception):
    """Carries only a locally defined diagnostic code."""


def emit(provider, step, result, status=None, start=None, **facts):
    status = int(status) if isinstance(status, int) and 100 <= status <= 599 else "-"
    latency = "-" if start is None else round((monotonic() - start) * 1000)
    details = "".join(f" {field}={value}" for field, value in facts.items())
    print(f"{provider} {step} {result} http={status} ms={latency}{details}", flush=True)


def required(config, *names):
    missing = [name for name in names if not config.get(name, "").strip()]
    if missing:
        raise Skip(",".join(missing))
    return tuple(config[name].strip() for name in names)


def public_id(value, config):
    if not isinstance(value, str) or not re.fullmatch(
        r"[A-Za-z0-9][A-Za-z0-9_.-]*(?:/[A-Za-z0-9][A-Za-z0-9_.-]*){0,2}(?::[A-Za-z0-9_.-]+)?",
        value,
    ) or len(value) > 160:
        raise CheckFailed("INVALID_MODEL_ID")
    secrets = (config.get(name, "").strip() for name in SENSITIVE_NAMES)
    if any(secret and secret in value for secret in secrets):
        raise CheckFailed("INVALID_MODEL_ID")
    return value


def check_url(configured, expected):
    if configured.rstrip("/") != expected:
        raise CheckFailed("UNAPPROVED_BASE_URL")


def request(base, endpoint, key, payload=None, *, gemini=False):
    url = urlsplit(base)
    headers = {"Accept": "application/json"}
    if gemini:
        headers["x-goog-api-key"] = key
    else:
        headers["Authorization"] = f"Bearer {key}"
    method = "GET" if payload is None else "POST"
    body = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    connection = http.client.HTTPSConnection(url.hostname, timeout=TIMEOUT)
    try:
        connection.request(method, url.path + endpoint, body=body, headers=headers)
        response = connection.getresponse()
        try:
            data = json.loads(response.read(2_000_000), parse_float=Decimal)
        except ValueError:
            data = None
        return response.status, data
    finally:
        connection.close()


def decimal(value):
    amount = Decimal(value)
    if not amount.is_finite() or amount < 0:
        raise ValueError
    return amount


def token_count(value):
    return value if type(value) is int and value >= 0 else None


def read_ledger():
    with LEDGER.open(encoding="utf-8", newline="") as file:
        reader = csv.DictReader(file)
        if reader.fieldnames != list(FIELDS):
            raise CheckFailed("LEDGER_INVALID")
        return list(reader)


def save_ledger(rows):
    # The lock protects the fixed staging name. Replacement is atomic.
    staged = LEDGER.with_suffix(".tmp")
    try:
        with staged.open("w", encoding="utf-8", newline="") as file:
            writer = csv.DictWriter(file, FIELDS, lineterminator="\n")
            writer.writeheader()
            writer.writerows(rows)
            file.flush()
            os.fsync(file.fileno())
        staged.replace(LEDGER)
    finally:
        staged.unlink(missing_ok=True)


@contextmanager
def ledger_lock():
    lock = LEDGER.with_suffix(".lock")
    try:
        lock.mkdir()
    except FileExistsError:
        raise CheckFailed("LEDGER_LOCKED") from None
    try:
        yield
    finally:
        lock.rmdir()


def chat_payload(model, prompt):
    return {"model": model, "messages": [{"role": "user", "content": prompt}],
            "max_tokens": MAX_TOKENS, "stream": False}


def chat_content(data):
    try:
        return data["choices"][0]["message"]["content"]
    except (IndexError, KeyError, TypeError):
        return None


def openrouter(config):
    key, base, model, budget = required(
        config, "OPENROUTER_API_KEY", "OPENROUTER_BASE_URL", "OPENROUTER_MODEL",
        "MW_LLM_BUDGET_USD",
    )
    check_url(base, OPENROUTER)
    if model != MODEL:
        raise CheckFailed("MODEL_OUTSIDE_D50")
    try:
        cap = min(decimal(budget), D50_CAP)
    except (ArithmeticError, ValueError):
        raise CheckFailed("INVALID_MW_LLM_BUDGET_USD") from None

    start = monotonic()
    status, data = request(OPENROUTER, "/key", key)
    if status in (404, 405, 501):
        emit("OpenRouter", "key", "SKIP", status, start, reason="KEY_ENDPOINT_UNAVAILABLE")
    elif status == 200 and isinstance(data, dict) and isinstance(data.get("data"), dict):
        emit("OpenRouter", "key", "PASS", status, start)
    else:
        emit("OpenRouter", "key", "FAIL", status, start)
        return "FAIL"

    payload = chat_payload(model, "ตอบ ok เป็น JSON")
    payload.update(
        reasoning={"enabled": False},
        provider={"require_parameters": True, "allow_fallbacks": False,
                  "max_price": {"prompt": float(INPUT_PER_M),
                                "completion": float(OUTPUT_PER_M), "request": 0}},
        response_format={"type": "json_schema", "json_schema": {
            "name": "keycheck", "strict": True, "schema": {
                "type": "object", "properties": {"ok": {"type": "boolean"}},
                "required": ["ok"], "additionalProperties": False,
            },
        }},
    )
    with ledger_lock():
        try:
            rows = read_ledger()
            total = sum(decimal(row["cost_usd"]) for row in rows)
        except (ArithmeticError, KeyError, OSError, TypeError, ValueError, csv.Error):
            raise CheckFailed("LEDGER_INVALID") from None
        if any(row["cost_basis"] == "reserved" for row in rows):
            raise CheckFailed("LEDGER_RECONCILIATION_REQUIRED")
        if total + PREFLIGHT > cap:
            raise CheckFailed("BUDGET_PREFLIGHT")
        row = dict(zip(FIELDS, (datetime.now(UTC).isoformat(timespec="seconds"),
                               "OpenRouter", model, "", "", format(PREFLIGHT, "f"),
                               "reserved"), strict=True))
        rows.append(row)
        save_ledger(rows)
        start = monotonic()
        status, data = request(OPENROUTER, "/chat/completions", key, payload)
        if not isinstance(data, dict):
            data = {}
        usage = data.get("usage")
        if not isinstance(usage, dict):
            usage = {}
        prompt = token_count(usage.get("prompt_tokens"))
        completion = token_count(usage.get("completion_tokens"))
        try:
            cost = decimal(usage["cost"])
            basis = "reported"
        except (KeyError, TypeError, ValueError, ArithmeticError):
            if prompt is not None and completion is not None and not data.get("error"):
                cost = (prompt * INPUT_PER_M + completion * OUTPUT_PER_M) / 1_000_000
                basis = "estimate"
            else:
                cost, basis = PREFLIGHT, "reserved"
        returned = data.get("model")
        try:
            returned = public_id(returned, config)
        except CheckFailed:
            returned = None
        row.update(model=returned or model, prompt_tokens=prompt, completion_tokens=completion,
                   cost_usd=format(cost, "f"), cost_basis=basis)
        save_ledger(rows)

    content = chat_content(data)
    try:
        structured = json.loads(content)
    except (TypeError, ValueError):
        structured = None
    valid = (status == 200 and not data.get("error") and returned is not None
             and isinstance(structured, dict) and set(structured) == {"ok"}
             and structured["ok"] is True and total + cost <= cap)
    result = "PASS" if valid else "FAIL"
    emit("OpenRouter", "chat", result, status, start, model=returned or "-",
         prompt_tokens=prompt, completion_tokens=completion, cost_usd=format(cost, "f"),
         cost_basis=basis)
    return result


def model_rows(data, key):
    rows = data.get(key) if isinstance(data, dict) else data
    if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
        raise CheckFailed("INVALID_MODEL_LIST")
    return rows


def typhoon(config):
    key, base = required(config, "TYPHOON_API_KEY", "TYPHOON_BASE_URL")
    check_url(base, TYPHOON)
    start = monotonic()
    status, data = request(TYPHOON, "/models", key)
    if status != 200:
        emit("Typhoon", "models", "FAIL", status, start)
        return "FAIL"
    try:
        ids = sorted({public_id(row.get("id"), config) for row in model_rows(data, "data")})
    except CheckFailed as error:
        emit("Typhoon", "models", "FAIL", status, start, reason=str(error))
        return "FAIL"
    emit("Typhoon", "models", "PASS", status, start, models=",".join(ids) or "-")
    model = config.get("TYPHOON_MODEL", "").strip()
    if not model:
        emit("Typhoon", "chat", "SKIP", missing="TYPHOON_MODEL")
        return "PASS"
    if model not in ids:
        raise CheckFailed("TYPHOON_MODEL_NOT_LISTED")
    start = monotonic()
    status, data = request(TYPHOON, "/chat/completions", key,
                           chat_payload(model, "Reply with OK."))
    content = chat_content(data)
    result = "PASS" if status == 200 and isinstance(content, str) and content.strip() else "FAIL"
    emit("Typhoon", "chat", result, status, start, model=model)
    return result


def gemini(config):
    key, = required(config, "GEMINI_API_KEY")
    start = monotonic()
    params = {"pageSize": 1000}
    seen_tokens, tts = set(), set()
    while True:
        status, data = request(GEMINI, "/models?" + urlencode(params), key, gemini=True)
        if status != 200:
            emit("Gemini", "models", "FAIL", status, start)
            return "FAIL"
        if not isinstance(data, dict):
            raise CheckFailed("INVALID_MODEL_LIST")
        for row in model_rows(data, "models"):
            name = public_id(row.get("name"), config)
            # The list API does not expose a dedicated TTS capability field.
            if "tts" in name.lower().split("-"):
                tts.add(name)
        token = data.get("nextPageToken")
        if not token:
            break
        if not isinstance(token, str) or token in seen_tokens or len(seen_tokens) >= 19:
            raise CheckFailed("INVALID_MODEL_PAGINATION")
        seen_tokens.add(token)
        params["pageToken"] = token
    emit("Gemini", "models", "PASS", status, start, tts="yes" if tts else "no",
         models=",".join(sorted(tts)) or "-")
    return "PASS"


def bigquery(config):
    credential_file = config.get("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
    path = ROOT / Path(credential_file) if credential_file else None
    present = path is not None and path.is_file()
    print(f"BigQuery credentials file: {'present' if present else 'absent'}", flush=True)
    project, location, cap = required(
        config, "GOOGLE_CLOUD_PROJECT", "BIGQUERY_LOCATION", "BIGQUERY_MAX_BYTES_BILLED",
    )
    if path is not None:
        if not present:
            raise CheckFailed("CREDENTIALS_FILE_UNAVAILABLE")
        os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = str(path)
    else:
        os.environ.pop("GOOGLE_APPLICATION_CREDENTIALS", None)
    if not cap.isascii() or not cap.isdecimal() or not 0 < int(cap) < 2**63:
        raise CheckFailed("INVALID_BIGQUERY_MAX_BYTES_BILLED")
    from google.auth.exceptions import DefaultCredentialsError, RefreshError
    from google.cloud import bigquery as bq

    try:
        client = bq.Client(project=project, location=location)
    except DefaultCredentialsError:
        if not credential_file:
            raise Skip("GOOGLE_APPLICATION_CREDENTIALS") from None
        raise CheckFailed("CREDENTIALS_INVALID") from None

    results = []
    with client:
        for step, sql, job_config in (
            ("patents_dry_run", PATENTS_DRY_SQL,
             bq.QueryJobConfig(dry_run=True, use_query_cache=False)),
            ("select_1", "SELECT 1",
             bq.QueryJobConfig(maximum_bytes_billed=int(cap))),
        ):
            start = monotonic()
            try:
                job = client.query(sql, job_config=job_config, retry=None,
                                   job_retry=None, timeout=TIMEOUT)
                if job_config.dry_run:
                    estimate = token_count(job.total_bytes_processed)
                    result = "PASS" if estimate is not None else "FAIL"
                    emit("BigQuery", step, result, 200, start, estimated_bytes=estimate)
                else:
                    row = next(iter(job.result(retry=None, job_retry=None, timeout=TIMEOUT,
                                               max_results=1)), None)
                    billed = token_count(job.total_bytes_billed)
                    result = "PASS" if row is not None and row[0] == 1 and billed == 0 else "FAIL"
                    emit("BigQuery", step, result, 200, start, billed_bytes=billed)
            except RefreshError:
                result = "FAIL"
                emit("BigQuery", step, result, start=start, reason="GOOGLE_AUTH_REFRESH_FAILED")
            except Exception as error:
                result = "FAIL"
                emit("BigQuery", step, result, getattr(error, "code", None), start,
                     reason="GOOGLE_REQUEST_ERROR")
            results.append(result)
    return "PASS" if all(result == "PASS" for result in results) else "FAIL"


def main():
    # SDK log records and warnings may contain request or credential details.
    logging.disable(logging.CRITICAL)
    warnings.simplefilter("ignore")
    try:
        from dotenv import dotenv_values

        config = {name: value for name, value in dotenv_values(
            ROOT / ".env", encoding="utf-8-sig", interpolate=False,
        ).items() if value is not None}
        config.update(os.environ)
    except Exception:
        emit("ProviderCheck", "configuration", "FAIL", reason="CONFIG_LOAD_ERROR")
        return 1
    results = []
    for name, check in (("OpenRouter", openrouter), ("Typhoon", typhoon),
                        ("BigQuery", bigquery), ("Gemini", gemini)):
        start = monotonic()
        try:
            result = check(config)
        except Skip as missing:
            emit(name, "summary", "SKIP", start=start, missing=str(missing))
            result = "SKIP"
        except CheckFailed as error:
            emit(name, "summary", "FAIL", start=start, reason=str(error))
            result = "FAIL"
        except Exception:
            # Never render arbitrary exception messages, tracebacks or response bodies.
            emit(name, "summary", "FAIL", start=start, reason="LOCAL_OR_TRANSPORT_ERROR")
            result = "FAIL"
        else:
            emit(name, "summary", result, start=start)
        results.append(result)
    return int("FAIL" in results)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        emit("ProviderCheck", "run", "FAIL", reason="INTERRUPTED")
        sys.exit(130)
