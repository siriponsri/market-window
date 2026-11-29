"""Seal local factual transcriptions and source locators for the reference builder."""
import argparse
import hashlib
from pathlib import Path
import runpy

RECIPES = Path(__file__).resolve().parent
shared = runpy.run_path(str(RECIPES / "build_reference.py"))


def hash_pdf(fetcher, entry):
    with fetcher.open(entry["url"]) as stream:
        header = stream.read(5)
        if header != b"%PDF-":
            raise ValueError("Source byte signature is not PDF")
        result = hashlib.sha256(header)
        size = len(header)
        while part := stream.read(64 * 1024):
            size += len(part)
            if size > 20_000_000:
                raise ValueError("Source exceeds size bound")
            result.update(part)
    entry.update(source_size_bytes=size, source_sha256=result.hexdigest(),
                 source_capture="PDF bytes hashed in memory; factual transcription viewed; PDF not retained")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("entries", type=Path)
    parser.add_argument("--hash-source-pdfs", action="store_true")
    args = parser.parse_args()
    path = shared["check_local"](args.entries)
    entries = shared["json_read"](path)
    fetcher = runpy.run_path(str(RECIPES / "fetch.py"))["Fetcher"]() if args.hash_source_pdfs else None
    for entry in entries:
        artifact = (path.parent / entry["path"]).resolve()
        if not artifact.is_relative_to(path.parent):
            raise ValueError("Transcription artifact escapes its directory")
        if fetcher:
            try:
                hash_pdf(fetcher, entry)
            except (OSError, ValueError) as error:
                print(entry["id"], "source PDF hash unavailable", str(error))
        entry.update(shared["seal"](artifact))
    shared["json_write"](path.parent / "manifest.json", {"schema_version": 1, "entries": entries})


if __name__ == "__main__":
    main()

