"""Fetch explicitly selected public resources into a fresh local run."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import time
import runpy
from contextlib import ExitStack
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from urllib.robotparser import RobotFileParser
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[3]
AGENT = "MarketWindowData/1.0"
MAX_BYTES = 800_000_000


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class Fetcher:
    def __init__(self):
        self.opener = build_opener(NoRedirect())
        self.policies = {}
        self.next_request = 0

    def request(self, url, delay):
        time.sleep(max(0, self.next_request - time.monotonic()))
        self.next_request = time.monotonic() + delay
        return self.opener.open(Request(url, headers={"User-Agent": AGENT}), timeout=22)

    def open(self, url):
        target = urlsplit(url)
        if target.scheme != "https" or not target.hostname or target.username or target.password:
            raise ValueError("Expected a public HTTPS resource")
        origin = f"{target.scheme}://{target.netloc}"
        if origin not in self.policies:
            robots = RobotFileParser(origin + "/robots.txt")
            delay = 1.05
            try:
                with self.request(robots.url, delay) as response:
                    lines = response.read(512_001).decode("utf-8", errors="replace").splitlines()
                robots.parse(lines)
                # robotparser accepts integer crawl delays only.
                delay = max(delay, robots.crawl_delay(AGENT) or 0)
                if target.hostname == "data.go.th":
                    delay = max(delay, 10.05)
            except HTTPError as error:
                if error.code not in (404, 410):
                    raise
                robots.parse([])
            self.policies[origin] = robots, delay
            self.next_request = max(self.next_request, time.monotonic() + delay)
        robots, delay = self.policies[origin]
        if not robots.can_fetch(AGENT, url):
            raise ValueError("robots.txt disallows resource")
        return self.request(url, delay)


def digest(path):
    with path.open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest()


def fetch(fetcher, run, source, roster):
    folder = run / source["id"]
    folder.mkdir()
    artifact = folder / ("projection.jsonl" if source.get("projection") else "source." + source["format"])
    result = dict(source, retrieved_at_utc=datetime.now(timezone.utc).isoformat())
    try:
        with ExitStack() as stack:
            response = stack.enter_context(fetcher.open(source["url"]))
            stream = stack.enter_context(artifact.open("xb"))
            if source.get("projection"):
                project = runpy.run_path(str(Path(__file__).with_name("project.py")))["project"]
                result.update(project(response, stream, source, roster))
            else:
                download(response, stream, source)
        result.update(status="acquired", path=artifact.relative_to(run).as_posix(),
                      size_bytes=artifact.stat().st_size, sha256=digest(artifact))
    except (OSError, ValueError) as error:
        artifact.unlink(missing_ok=True)
        result.update(status="blocked", error=str(error))
    return result


def download(response, stream, source):
    if response.headers.get_content_type() in ("text/html", "application/xhtml+xml"):
        raise ValueError("HTML response in place of a data artifact")
    size = 0
    while block := response.read(256 * 1024):
        size += len(block)
        if size > source.get("max_bytes", MAX_BYTES):
            raise ValueError("Download exceeded bound")
        stream.write(block)
    if size == 0:
        raise ValueError("Empty response")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--include", nargs="+", help="Explicit source IDs; default is the lightweight set")
    parser.add_argument("--roster", type=Path, default=ROOT / "local-data" / "track-a-v1-names")
    args = parser.parse_args()
    sources = json.loads((Path(__file__).parent / "sources.json").read_text(encoding="utf-8"))
    source_ids = {source["id"] for source in sources}
    if args.include and (unknown := set(args.include) - source_ids):
        parser.error(f"Unknown source IDs: {', '.join(sorted(unknown))}")
    selected = [source for source in sources if (
        source["id"] in args.include if args.include else source.get("default", False)
    )]
    run = ROOT / "local-data" / ("thai-" + uuid4().hex[:12])
    run.mkdir(parents=True)
    fetcher = Fetcher()
    entries = [fetch(fetcher, run, source, args.roster) for source in selected]
    (run / "manifest.json").write_text(json.dumps({"schema_version": 1, "entries": entries},
                                                   ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for entry in entries:
        print(entry["id"], entry["status"], entry.get("size_bytes", entry.get("error")))
    print(run.relative_to(ROOT).as_posix())
    return int(any(entry["status"] != "acquired" for entry in entries))


if __name__ == "__main__":
    raise SystemExit(main())
