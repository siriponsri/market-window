"""Measure and optionally execute the owner-approved three-query patent pilot."""
import argparse
import csv
import json
import logging
import os
from datetime import UTC, datetime
from pathlib import Path
import re
import sys
from time import sleep
from uuid import uuid4
import warnings

from build_replay import HERE, digest, write_json

ROOT = HERE.parents[2]
RAW = ROOT / "local-data/g3c/bigquery"
LEDGER = ROOT / "tools/providers/spend-ledger.csv"
TABLE = "patents-public-data.patents.publications"
CAP = 9_999_999_999
TOTAL = 25_000_000_000
WINDOW = ("1980-01-01", "2026-12-01")
QUOTED_TABLE = f"{chr(96)}{TABLE}{chr(96)}"
STATEMENTS = {
    "Q0": f"SELECT publication_number, family_id FROM {QUOTED_TABLE} TABLESAMPLE SYSTEM (0.01 PERCENT)\n"
          "WHERE country_code = 'US'{partition}\nLIMIT 8",
    "Q1": f"SELECT publication_number, family_id FROM {QUOTED_TABLE}\n"
          "WHERE publication_number IN UNNEST(@us_grants){partition}",
    "Q2": f"SELECT publication_number, kind_code, family_id, country_code, priority_date\nFROM {QUOTED_TABLE}\n"
          "WHERE family_id IN UNNEST(@families)\nAND country_code IN ('US','WO','TH'){partition}",
}


def safe_code(error):
    code = getattr(error, "code", None)
    return {"type": type(error).__name__, "http": code if type(code) is int else None}


def retry_read(call):
    from google.api_core.exceptions import InternalServerError, ServiceUnavailable, TooManyRequests
    import requests

    try:
        return call()
    except (TimeoutError, requests.exceptions.ConnectionError, requests.exceptions.Timeout,
            InternalServerError, ServiceUnavailable, TooManyRequests) as error:
        headers = getattr(getattr(error, "response", None), "headers", None) or {}
        retry_after = str(headers.get("Retry-After", "2"))
        seconds = int(retry_after) if retry_after.isdecimal() else 2
        if seconds > 30:
            raise
        sleep(max(2, seconds))
        return call()


def make_client():
    sys.path.insert(0, str(ROOT / "tools/providers"))
    from check import required
    from dotenv import dotenv_values
    from google.cloud import bigquery

    # Match KEYCHECK's private process-only configuration loader.
    config = {name: value for name, value in dotenv_values(
        ROOT / ".env", encoding="utf-8-sig", interpolate=False,
    ).items() if value is not None}
    config.update(os.environ)
    project, location = required(config, "GOOGLE_CLOUD_PROJECT", "BIGQUERY_LOCATION")
    credential_file, = required(config, "GOOGLE_APPLICATION_CREDENTIALS")
    path = ROOT / Path(credential_file)
    if not path.is_file():
        raise FileNotFoundError("CREDENTIALS_FILE_UNAVAILABLE")
    os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = str(path)
    return bigquery.Client(project=project, location=location)


def metadata(table):
    time = table.time_partitioning
    range_partition = table.range_partitioning
    return {
        "table": TABLE, "modified": table.modified.isoformat() if table.modified else None,
        "numBytes": table.num_bytes, "location": table.location,
        "schema": [field.to_api_repr() for field in table.schema],
        "timePartitioning": None if not time else {"field": time.field, "type": time.type_},
        "rangePartitioning": None if not range_partition else {
            "field": range_partition.field, "start": range_partition.range_.start,
            "end": range_partition.range_.end, "interval": range_partition.range_.interval,
        },
        "clustering": table.clustering_fields or [],
    }


def partition(meta):
    from google.cloud import bigquery as bq
    fields = {field["name"]: field["type"] for field in meta["schema"]}
    time = meta["timePartitioning"]
    interval = meta["rangePartitioning"]
    if time and interval:
        raise ValueError("Invalid partition metadata")
    if interval:
        name = interval["field"]
        if fields.get(name) not in {"INTEGER", "INT64"}:
            raise ValueError("Unexpected integer partition")
        # Do not infer a date encoding from a numeric field name.
        if name not in {"publication_date", "priority_date", "filing_date", "grant_date"}:
            raise ValueError("Undeclared integer partition date encoding")
        values = [int(date.replace("-", "")) for date in WINDOW]
        field_type = "INT64"
    elif time:
        name = time["field"] or "_PARTITIONTIME"
        field_type = fields.get(name, "TIMESTAMP" if not time["field"] else None)
        if field_type not in {"DATE", "DATETIME", "TIMESTAMP"}:
            raise ValueError("Unexpected time partition")
        values = list(WINDOW)
        if field_type != "DATE":
            suffix = " 00:00:00+00:00" if field_type == "TIMESTAMP" else " 00:00:00"
            values = [date + suffix for date in values]
    else:
        return "", []
    if not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", name):
        raise ValueError("Invalid partition column")
    return f"\nAND |{name}| >= @range_start AND |{name}| < @range_end".replace("|", chr(96)), [
        bq.ScalarQueryParameter("range_start", field_type, values[0]),
        bq.ScalarQueryParameter("range_end", field_type, values[1]),
    ]


def statements(meta, us_grants, families, name):
    from google.cloud import bigquery as bq
    predicate, params = partition(meta)
    schema = {field["name"]: field["type"] for field in meta["schema"]}
    for field in ("publication_number", "kind_code", "family_id", "country_code", "priority_date"):
        if field not in schema:
            raise ValueError("Missing expected patent column")
    if schema["publication_number"] != "STRING":
        raise ValueError("Unexpected publication identifier type")
    if name == "Q1":
        params.append(bq.ArrayQueryParameter("us_grants", "STRING", us_grants))
    if name == "Q2":
        kind = {"STRING": "STRING", "INTEGER": "INT64", "INT64": "INT64"}[schema["family_id"]]
        params.append(bq.ArrayQueryParameter("families", kind, families))
    return STATEMENTS[name].format(partition=predicate), params


def dry_run(client, name, sql, params, meta, families):
    from google.cloud import bigquery as bq
    binding = [item.to_api_repr() for item in params]
    result = {"statement": name, "sql": sql, "sqlSha256": digest(sql.encode()),
              "parameters": binding,
              "parametersSha256": digest(json.dumps(binding, sort_keys=True, separators=(",", ":")).encode()),
              "tableMetadataSha256": digest(json.dumps(meta, sort_keys=True).encode()),
              "tableModified": meta.get("modified"), "cacheEnabled": False, "estimatedBytes": None,
              "partitionWindow": WINDOW if meta["timePartitioning"] or meta["rangePartitioning"] else None}
    try:
        job = retry_read(lambda: client.query(sql, job_config=bq.QueryJobConfig(
            dry_run=True, query_parameters=params, use_query_cache=False,
        ), retry=None, job_retry=None, timeout=20))
        estimate = job.total_bytes_processed
        result["estimatedBytes"] = estimate if type(estimate) is int else None
        result["status"] = "PASS" if type(estimate) is int and 0 <= estimate <= CAP else "REJECTED"
    except Exception as error:
        result.update(status="BLOCKED", failure=safe_code(error))
    if name == "Q2":
        result["confirmedFamilies"] = len(families)
    write_json(RAW / f"{name}-dry.json", result)
    return result


def ledger_event(job, event):
    entry = {"event": event, "statement": job["statement"], "jobId": job["jobId"],
             "processedBytes": job.get("processedBytes"), "billedBytes": job.get("billedBytes"),
             "remainingBytes": job["remainingBytes"], "status": job["status"]}
    with LEDGER.open("a", encoding="utf-8", newline="") as stream:
        csv.writer(stream).writerow([
            datetime.now(UTC).isoformat(), "BigQuery", TABLE, "", "", "",
            json.dumps(entry, separators=(",", ":")),
        ])


def dispatch(client, name, sql, params, remaining, journal, dry):
    from google.cloud import bigquery as bq
    task = {"statement": name, "jobId": "mw_g3c_" + name.lower() + "_" + uuid4().hex,
            "remainingBytes": remaining - CAP, "status": "dispatch-uncertain",
            "submittedAt": datetime.now(UTC).isoformat(), "sqlSha256": dry["sqlSha256"],
            "parametersSha256": dry["parametersSha256"], "estimatedBytes": dry["estimatedBytes"],
            "tableModified": dry["tableModified"], "tableMetadataSha256": dry["tableMetadataSha256"]}
    journal.append(task)
    write_json(RAW / "journal.json", journal)
    ledger_event(task, "reserve")
    try:
        job = client.query(sql, job_config=bq.QueryJobConfig(
            maximum_bytes_billed=CAP, query_parameters=params, use_query_cache=False,
        ), job_id=task["jobId"], retry=None, job_retry=None, timeout=20)
        rows = [dict(row) for row in job.result(retry=None, job_retry=None, timeout=60)]
        billed = job.total_bytes_billed
        processed = job.total_bytes_processed
        if type(billed) is not int or not 0 <= billed <= CAP:
            raise ValueError("Unsettled billing")
        write_json(RAW / f"{name}-raw.json", rows)
        task.update(status="settled", billedBytes=billed, processedBytes=processed,
                    remainingBytes=remaining - billed)
        write_json(RAW / "journal.json", journal)
        ledger_event(task, "settle")
        return rows, remaining - billed
    except Exception as error:
        task["failure"] = safe_code(error)
        write_json(RAW / "journal.json", journal)
        ledger_event(task, "reconcile-required")
        raise


def reconcile(client):
    journal_file = RAW / "journal.json"
    journal = json.loads(journal_file.read_bytes())
    pending = next((item for item in journal if item["status"] == "dispatch-uncertain"), None)
    if pending is None:
        return 0
    job = retry_read(lambda: client.get_job(pending["jobId"], retry=None, timeout=20))
    if job.state != "DONE":
        print("BLOCKED JOB_PENDING", pending["jobId"])
        return 1
    billed, processed = job.total_bytes_billed, job.total_bytes_processed
    if type(billed) is not int or not 0 <= billed <= CAP:
        print("BLOCKED BILLING_UNSETTLED", pending["jobId"])
        return 1
    if job.error_result:
        rows = []
    else:
        rows = [dict(row) for row in job.result(retry=None, job_retry=None, timeout=60)]
    write_json(RAW / f"{pending['statement']}-raw.json", rows)
    pending.update(status="settled", billedBytes=billed, processedBytes=processed,
                   remainingBytes=TOTAL - billed - sum(
                       item.get("billedBytes", CAP) for item in journal if item is not pending),
                   jobFailed=bool(job.error_result))
    write_json(journal_file, journal)
    ledger_event(pending, "reconcile-settle")
    return 0


def pilot(client, free):
    table = retry_read(lambda: client.get_table(TABLE, retry=None, timeout=20))
    meta = metadata(table)
    write_json(RAW / "table.json", meta)
    if str(meta["location"]).upper() != str(client.location).upper():
        raise ValueError("BigQuery client and table locations differ")
    replay = json.loads((HERE / "patent.json").read_bytes())
    grants = sorted({
        re.sub(r"^US(\d+)([A-Z]\d?)$", r"US-\1-\2", row["publicationNumber"])
        for row in replay["rows"] if row["kind"] == "usGrant"
    })
    if len(grants) != 17 or any(not re.fullmatch(r"US-\d+-[A-Z]\d?", item) for item in grants):
        raise ValueError("Invalid development grant set")
    journal_file = RAW / "journal.json"
    journal = json.loads(journal_file.read_bytes()) if journal_file.is_file() else []
    existing = {item["statement"]: item for item in journal}
    if free and any(item["status"] != "settled" for item in journal):
        print("BLOCKED RECONCILE_JOB_ID")
        return 1
    billed = sum(item.get("billedBytes", CAP) for item in journal)
    remaining = min(TOTAL - billed, free)
    families = []
    blocked = False
    for name in STATEMENTS:
        sql, params = statements(meta, grants, families, name)
        result = dry_run(client, name, sql, params, meta, families)
        print(name, result["status"], "estimatedBytes", result["estimatedBytes"])
        blocked |= result["status"] == "BLOCKED"
        if name in existing and existing[name]["status"] == "settled":
            rows = json.loads((RAW / f"{name}-raw.json").read_bytes())
        elif (free and len(journal) < 3 and remaining >= CAP and name not in existing
              and result["status"] == "PASS" and result["estimatedBytes"] <= remaining
              and (name != "Q2" or families)):
            rows, remaining = dispatch(client, name, sql, params, remaining, journal, result)
        else:
            rows = []
            print(name, "live NOT_RUN")
        if name == "Q1":
            families = sorted({row["family_id"] for row in rows
                               if row["publication_number"] in grants and row["family_id"]})
    return int(blocked)


def main():
    logging.disable(logging.CRITICAL)
    warnings.simplefilter("ignore")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verified-free-bytes", type=int, default=0,
                        help="Use only an independently verified remaining free allowance. Default is dry-run only.")
    parser.add_argument("--reconcile", action="store_true", help="Look up one uncertain job ID without resubmitting.")
    args = parser.parse_args()
    if args.reconcile and args.verified_free_bytes:
        parser.error("Reconcile in its own invocation")
    if args.verified_free_bytes < 0:
        parser.error("free allowance must be nonnegative")
    try:
        RAW.mkdir(parents=True, exist_ok=True)
        lock = RAW / "run.lock"
        lock.mkdir()
        try:
            with make_client() as client:
                return reconcile(client) if args.reconcile else pilot(client, args.verified_free_bytes)
        finally:
            lock.rmdir()
    except Exception as error:
        print("BLOCKED", json.dumps(safe_code(error)))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
