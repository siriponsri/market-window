"""Capture bounded G3B publisher responses. Raw bodies stay in local-data/g3b."""
import argparse
import datetime as dt
import hashlib
from http.client import IncompleteRead
import json
import os
from pathlib import Path
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from urllib.robotparser import RobotFileParser

ROOT = Path(__file__).resolve().parents[3]
RAW = ROOT / "local-data" / "g3b"
AGENT = "MarketWindow-G3B/1.0"
MIB = 1024 * 1024
CMS_ID = "158a1baa-5506-400a-8ec3-97756f0b0536"
HSA_ID = "d_767279312753558cbf19d48344577084"
PSG_INDEX = "https://www.accessdata.fda.gov/scripts/cder/psg/index.cfm"
ROBOTS = {}
LAST = {}


def now():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")


def write_json(path, value):
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    os.replace(temp, path)


class StopRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, response, code, msg, headers, new_url):
        # Never follow an unchecked resource URL or a redirect to a sign-in.
        return None


OPENER = build_opener(StopRedirect())


def request(url, delay=1, data=None):
    host = urlsplit(url).netloc
    time.sleep(max(0, delay - (time.monotonic() - LAST.get(host, 0))))
    LAST[host] = time.monotonic()
    return OPENER.open(Request(url, data=data, headers={"User-Agent": AGENT}), timeout=35)


def allowed(url):
    parts = urlsplit(url)
    origin = f"{parts.scheme}://{parts.netloc}"
    if origin not in ROBOTS:
        robots = RobotFileParser(url=origin + "/robots.txt")
        for attempt in range(2):
            try:
                with request(robots.url) as response:
                    body = response.read(262145)
                    if len(body) > 262144:
                        raise ValueError("robots.txt exceeds its read budget")
                    robots.parse(body.decode("utf-8", errors="replace").splitlines())
                    break
            except HTTPError as exc:
                if exc.code == 404:
                    robots.allow_all = True
                    break
                if attempt or exc.code not in {408, 429, 500, 502, 503, 504}:
                    raise
                wait_retry(exc)
            except (URLError, TimeoutError):
                if attempt:
                    raise
                time.sleep(3)
        ROBOTS[origin] = robots
    robots = ROBOTS[origin]
    if not robots.can_fetch(AGENT, url):
        raise PermissionError("robots.txt disallows this path")
    return robots.crawl_delay(AGENT) or robots.crawl_delay("*") or 1


def wait_retry(exc):
    retry_after = exc.headers.get("Retry-After", "")
    if retry_after.isdecimal():
        delay = int(retry_after)
    elif retry_after:
        from email.utils import parsedate_to_datetime
        delay = (parsedate_to_datetime(retry_after) - dt.datetime.now(dt.timezone.utc)).total_seconds()
    else:
        delay = 3
    if delay > 60:
        raise exc
    time.sleep(max(3, delay))


def capture(name, url, limit, *, form=None):
    RAW.mkdir(parents=True, exist_ok=True)
    info = {"url": url, "capturedAt": now(), "limit": limit, "attempts": [],
            "bytes": 0, "sha256": None, "truncated": False, "status": "blocked"}
    if form is not None:
        info["form"] = form
    data = urlencode(form).encode("ascii") if form is not None else None
    temp = RAW / (name + ".part")
    try:
        delay = allowed(url)
        for attempt in range(2):
            digest = hashlib.sha256()
            count = 0
            try:
                with request(url, delay, data) as response, temp.open("wb") as output:
                    info["attempts"].append(response.status)
                    info["lastModified"] = response.headers.get("Last-Modified")
                    info["contentType"] = response.headers.get("Content-Type")
                    while count < limit:
                        chunk = response.read(min(65536, limit - count))
                        if not chunk:
                            break
                        output.write(chunk)
                        digest.update(chunk)
                        count += len(chunk)
                    declared = response.headers.get("Content-Length", "")
                    expected = int(declared) if declared.isdecimal() else None
                    if count < limit and expected is not None and count != expected:
                        raise IncompleteRead(b"", expected - count)
                    info["truncated"] = count == limit and expected != limit
                os.replace(temp, RAW / (name + (".partial.raw" if info["truncated"] else ".raw")))
                info.update(bytes=count, sha256=digest.hexdigest(), status="partial" if info["truncated"] else "captured")
                break
            except HTTPError as exc:
                info["attempts"].append(exc.code)
                if exc.code == 404:
                    # A structured API not-found response can document zero matches.
                    content_type = exc.headers.get("Content-Type", "")
                    if "application/json" in content_type:
                        body = exc.read(limit)
                        with temp.open("wb") as output:
                            output.write(body)
                        os.replace(temp, RAW / (name + ".404.raw"))
                        info.update(bytes=len(body), sha256=hashlib.sha256(body).hexdigest())
                if attempt or exc.code not in {408, 429, 500, 502, 503, 504}:
                    raise
                wait_retry(exc)
            except (URLError, TimeoutError, IncompleteRead) as exc:
                info["attempts"].append(type(exc).__name__)
                if attempt:
                    raise
                time.sleep(3)
    except (HTTPError, URLError, OSError, ValueError) as exc:
        info["reason"] = f"{type(exc).__name__}: {exc}"
    finally:
        temp.unlink(missing_ok=True)
        write_json(RAW / (name + ".last-attempt.json"), info)
        if info["status"] == "captured" or not (RAW / (name + ".json")).exists():
            write_json(RAW / (name + ".json"), info)
    print(name, info["status"], info["bytes"], info["attempts"], flush=True)
    return info


def cms():
    host = "https://data.medicaid.gov"
    catalogue = f"{host}/api/1/metastore/schemas/dataset/items/{CMS_ID}"
    if capture("cms-catalogue", catalogue, MIB)["status"] != "captured":
        return
    params = {"limit": "100"}
    for idx, (field, value) in enumerate((("state", "AK"), ("ndc", "00002143380"), ("year", "2025"))):
        params[f"conditions[{idx}][property]"] = field
        params[f"conditions[{idx}][value]"] = value
        params[f"conditions[{idx}][operator]"] = "="
    return capture("cms", f"{host}/api/1/datastore/query/{CMS_ID}/0?{urlencode(params)}", MIB)


def hsa():
    host = "https://data.gov.sg/api/action/datastore_search"
    page_size = 1000
    total = None
    record_ids = set()
    for offset in range(0, 8000, page_size):
        params = {"resource_id": HSA_ID, "limit": page_size, "offset": offset}
        name = f"hsa-page-{offset}"
        attempt = capture(name, f"{host}?{urlencode(params)}", 512 * 1024)
        if attempt["status"] != "captured":
            return attempt
        result = json.loads((RAW / (name + ".raw")).read_bytes())["result"]
        rows = result["records"]
        if total is None:
            total = result["total"]
        if result["total"] != total or len(rows) > page_size:
            raise ValueError("HSA catalogue changed during enumeration")
        ids = {row["_id"] for row in rows}
        if len(ids) != len(rows) or (record_ids & ids):
            raise ValueError("HSA pages repeat record IDs")
        record_ids.update(ids)
        if len(record_ids) == total:
            print(f"HSA returned {total} scoped catalogue rows", flush=True)
            return attempt
        if len(rows) < page_size or len(record_ids) > total:
            raise ValueError("HSA enumeration ended before the publisher total")
    raise ValueError("HSA exceeded the 8,000-row pilot ceiling")


def shortages():
    params = {"search": 'generic_name:"oxaliplatin"', "limit": "100"}
    return capture("shortage", f"https://api.fda.gov/drug/shortages.json?{urlencode(params)}", 2 * MIB)


def world_bank():
    return capture("wdi", "https://api.worldbank.org/v2/country/THA;SGP;USA/indicator/SH.STA.DIAB.ZS?format=json&date=2000:2024&per_page=100", MIB)


def orange():
    return capture("orange", "https://www.fda.gov/media/76860/download?attachment=", 25 * MIB)


def psg():
    # The publisher's search form uses POST for a read-only active-ingredient lookup.
    return capture("psg-filtered", PSG_INDEX + "?event=Home.Search", 4 * MIB,
            form={"searchField": "metformin", "submit": "Search"})


def psg_index():
    # Opening the search result page without a search lists every guidance.
    return capture("psg-index", PSG_INDEX + "?event=Home.Search", 8 * MIB)


def egp_recipe():
    source_recipe = ROOT / "data-pack" / "thai" / "recipes" / "sources.json"
    sources = json.loads(source_recipe.read_bytes())
    source = next(item for item in sources if item["id"] == "egp-2568-part-1")
    print(json.dumps({
        "edition": "FY2568 part 1 of 10",
        "catalogue": source["catalogue"],
        "resource": source["url"],
        "attribution": source["publisher"],
        "streamingLimit": 25 * MIB,
        "terms": source["licence"],
        "status": "recipe-only",
    }, ensure_ascii=False))
    return {"status": "recipe-only"}


def asean_link():
    print("https://asean.org/wp-content/uploads/2021/01/"
          "ASEAN-Guideline-for-the-Conduct-of-Bioavailability-and-Bioequivalence-Studies.pdf")
    return {"status": "link-only"}


def main():
    tasks = {"cms": cms, "shortages": shortages, "wdi": world_bank, "orange": orange,
             "hsa": hsa, "psg": psg, "psg-index": psg_index, "egp-recipe": egp_recipe, "asean-link": asean_link}
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sources", nargs="+", choices=tasks)
    args = parser.parse_args()
    failed = False
    for name in args.sources:
        try:
            result = tasks[name]()
            failed |= result is None or result.get("status") not in {"captured", "recipe-only", "link-only"}
        except (KeyError, TypeError, ValueError) as exc:
            failed = True
            print(f"{name}: upstream shape unavailable: {type(exc).__name__}: {exc}", flush=True)
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
