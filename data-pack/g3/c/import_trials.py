"""Admit a verified, bounded ClinicalTrials.gov capture into lane C."""
import argparse
from pathlib import Path
import re

from acquire_science import RAW, clinical_trials
from build_replay import HERE, write_json


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--capture", required=True, help="Capture label used by acquire_science.py")
    args = parser.parse_args()
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,60}", args.capture):
        parser.error("Use a plain capture label")
    directory = RAW / args.capture / "trials"
    if not (directory / "candidate.json").is_file():
        raise SystemExit("No reviewed candidate capture; run acquire_science.py first")
    projected = clinical_trials(directory)
    if len(projected["rows"]) > 25:
        raise SystemExit("Trial capture exceeds the 25-study bound")
    write_json(HERE / "trials.json", projected)
    print(f"Admitted {len(projected['rows'])} ClinicalTrials.gov rows from edition {projected['edition']}")


if __name__ == "__main__":
    main()
