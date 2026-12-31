"""Render static public PDFs from the verified app export."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from time import perf_counter
from unicodedata import normalize

from live import build
from render import WEASY_VERSION, render_one, stylesheet

ACCEPTANCE = ("U:53AXN4NNHX", "U:DKO1W9H7M1", "U:53AH36668S",
              "U:U188XYD42P", "U:2PU6O23V1G", "U:07HQ1TJ4JE")


def digest(data):
    return sha256(data).hexdigest()


def slug(drug):
    name = normalize("NFKD", drug["display_name"]).encode("ascii", "ignore").decode()
    name = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:56].rstrip("-")
    return f'{name or "drug"}-{digest(drug["drug_id"].encode())[:12]}'


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def outputs(inputs, selected):
    if selected is None:
        paths = sorted(inputs.glob("[0-9a-f]" * 64 + ".json"))
        if not paths:
            raise ValueError("No drug exports found")
    else:
        paths = [inputs / (digest(drug_id.encode()) + ".json") for drug_id in selected]
    for path in paths:
        data = load(path)
        drug = data["dossier"]["drug"] if "dossier" in data else data["drug"]
        kinds = ["dossier"]
        if any(data["modules"][module]["rows"] for module in ("fto", "patent")):
            kinds.append("fto")
        for kind in kinds:
            for lang in ("en", "th"):
                yield path, data, kind, lang, drug["drug_id"], f"{slug(drug)}-{lang}.pdf"
    for horizon in (12, 24):
        path = inputs / f"portfolio-{horizon}.json"
        for lang in ("en", "th"):
            yield path, load(path), "portfolio", lang, None, f"{horizon}-months-{lang}.pdf"


def run(inputs, output, weasy, jobs, selected=None):
    if subprocess.check_output([str(weasy), "--version"], text=True).strip() != WEASY_VERSION:
        raise ValueError(f"Expected {WEASY_VERSION}")
    output.mkdir(parents=True, exist_ok=True)
    index = output / "index.json"
    checkpoints = output / ".resume"
    checkpoints.mkdir(exist_ok=True)
    script_dir = Path(__file__).resolve().parent
    renderer = digest(b"".join((script_dir / name).read_bytes() for name in
                               ("batch.py", "live.py", "content.py", "render.py", "document.html",
                                "print.css", "fontconfig.xml", "ua-xmp.xml")) + weasy.read_bytes())
    stylesheet()
    tasks = list(outputs(inputs, selected))
    if len({(task[2], task[5]) for task in tasks}) != len(tasks):
        raise ValueError("Duplicate PDF path")

    def one(task):
        path, data, kind, lang, drug_id, name = task
        directory = output / kind
        directory.mkdir(exist_ok=True)
        final = directory / name
        file_name = f"{kind}/{name}"
        checkpoint = checkpoints / f"{kind}-{name}.json"
        fingerprint = digest(path.read_bytes() + renderer.encode())
        if final.is_file() and checkpoint.is_file():
            previous = load(checkpoint)
            if previous["input"] == fingerprint and previous["entry"]["sha256"] == digest(final.read_bytes()):
                return previous["entry"]
        with TemporaryDirectory(dir=directory) as temp:
            work = Path(temp)
            rendered, result = render_one(build(data, kind, lang), weasy, work)
            (work / rendered).replace(final)
            entry = {"drug_id": drug_id, "kind": kind, "language": lang, "file_name": file_name,
                     "bytes": result["size_bytes"], "sha256": result["sha256"]}
            pending = work / "checkpoint.json"
            pending.write_text(json.dumps({"input": fingerprint, "entry": entry}), encoding="utf-8")
            pending.replace(checkpoint)
            return entry

    start = perf_counter()
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        rendered = list(pool.map(one, tasks))
    pending = index.with_suffix(".tmp")
    pending.write_text(json.dumps(rendered, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    pending.replace(index)
    print(f"{len(rendered)} PDFs, {perf_counter() - start:.2f} seconds")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--json", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--weasy", type=Path, required=True)
    parser.add_argument("--jobs", type=int, default=6)
    selection = parser.add_mutually_exclusive_group()
    selection.add_argument("--acceptance", action="store_true")
    selection.add_argument("--drug", action="append")
    args = parser.parse_args()
    run(args.json.resolve(), args.out.resolve(), args.weasy.resolve(), args.jobs,
        ACCEPTANCE if args.acceptance else args.drug)


if __name__ == "__main__":
    main()

