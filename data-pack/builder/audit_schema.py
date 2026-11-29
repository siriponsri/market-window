"""Optional Draft 2020-12 audit of generated defaults and separate reveals."""

import argparse
import json
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker


DEFINITIONS = {
    "manifest.json": "Manifest",
    "pack.json": "Metadata",
    "rights.json": "Rights",
    "identities.json": "Identities",
    "forecast-12.json": "Forecast",
    "forecast-24.json": "Forecast",
    "queue-12.json": "Queue",
    "queue-24.json": "Queue",
    "roster.jsonl": "RosterRow",
    "names.json": "NameCatalog",
    "replay.json": "ReplayCases",
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("default", nargs="+", type=Path)
    parser.add_argument("--fictional-reveal", type=Path)
    parser.add_argument("--historical-reveal", nargs="*", type=Path, default=[])
    args = parser.parse_args()

    schema = json.loads(Path(__file__).resolve().parents[1].joinpath("schema-v1.json").read_bytes())
    Draft202012Validator.check_schema(schema)
    validators = {
        definition: Draft202012Validator(
            {**schema, "$ref": f"#/$defs/{definition}"}, format_checker=FormatChecker()
        )
        for definition in {*DEFINITIONS.values(), "Reveal", "ReplayReveal"}
    }

    for root in args.default:
        manifest = json.loads((root / "manifest.json").read_bytes())
        validators["Manifest"].validate(manifest)
        count = 1
        for name in manifest["files"]:
            definition = DEFINITIONS.get(name)
            if definition is None:
                continue
            path = root / name
            raw = path.read_bytes()
            documents = raw.splitlines() if name == "roster.jsonl" else [raw]
            for document in documents:
                validators[definition].validate(json.loads(document))
            count += len(documents)
        print(f"PASS {root.parent.name}/{root.name}: {count} JSON documents or roster lines")

    if args.fictional_reveal:
        validators["Reveal"].validate(json.loads(args.fictional_reveal.read_bytes()))
        print("PASS fictional reveal")
    for path in args.historical_reveal:
        validators["ReplayReveal"].validate(json.loads(path.read_bytes()))
        print(f"PASS historical reveal {path.stem}")


if __name__ == "__main__":
    main()
