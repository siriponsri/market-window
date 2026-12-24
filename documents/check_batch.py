"""Check page geometry and both veraPDF machine profiles; draw contact sheets unless --no-pictures."""
import argparse
from collections import defaultdict
import json
from pathlib import Path
import subprocess
import xml.etree.ElementTree as ET

import fitz

from batch import digest


def validate(verapdf, output, groups, review):
    # A dossier and an FTO pack of the same drug share a file name, so each folder is judged on its own.
    # Naming the folder also keeps the command short enough for Windows with thousands of files.
    result, exits = defaultdict(dict), {}
    for group in groups:
        for flavor in ("2u", "ua1"):
            proc = subprocess.run([str(verapdf), "--format", "xml", "--flavour", flavor, "-r", str(output / group)],
                                  capture_output=True, check=False)
            (review / f"verapdf-{group}-{flavor}.xml").write_bytes(proc.stdout)
            exits[f"{group}-{flavor}"] = proc.returncode
            for job in ET.fromstring(proc.stdout).findall(".//job"):
                file, report = job.find("item/name"), job.find("validationReport")
                if file is not None and report is not None:
                    result[group, Path(file.text).name][flavor] = report.get("isCompliant") == "true"
    return result, exits


def run(output, review, verapdf, pictures=True):
    review.mkdir(parents=True, exist_ok=True)
    entries = json.loads((output / "index.json").read_text("utf-8"))
    paths = [output / entry["file_name"] for entry in entries]
    sets = defaultdict(list)
    for entry, path in zip(entries, paths, strict=True):
        assert entry["sha256"] == digest(path.read_bytes()), path
        group = path.parent.name
        folder = review / group
        folder.mkdir(exist_ok=True)
        with fitz.open(path) as doc:
            entry["pages"] = len(doc)
            entry["geometry_flags"] = []
            for page in doc:
                assert abs(page.rect.width - 595.28) < 1 and abs(page.rect.height - 841.89) < 1
                if pictures:
                    name = folder / f"{path.stem}-{page.number + 1:02d}.png"
                    page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5)).save(name)
                    sets[group].append(name)
                # Body text belongs between the 24 mm and 21 mm side margins.
                if any(word[0] < 67 or word[2] > 537 or word[1] < 0 or word[3] > page.rect.height
                       for word in page.get_text("words")):
                    entry["geometry_flags"].append(page.number + 1)
    for group, names in sets.items():
        for at in range(0, len(names), 16):
            with fitz.open() as sheet:
                page = sheet.new_page(width=1200, height=1760)
                for position, name in enumerate(names[at:at + 16]):
                    x, y = position % 4 * 300, position // 4 * 440
                    page.insert_image(fitz.Rect(x + 3, y + 3, x + 297, y + 419), filename=name)
                    page.insert_text((x + 4, y + 435), name.stem, fontsize=10)
                page.get_pixmap().save(review / f"{group}-{at // 16 + 1:02d}.png")
    verdict, exits = validate(verapdf, output, sorted({path.parent.name for path in paths}), review)
    report = {"validator_exits": exits, "files": [
        entry | verdict[path.parent.name, path.name] for entry, path in zip(entries, paths, strict=True)]}
    (review / "report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return 0 if all(all(item.get(mode) for mode in ("2u", "ua1")) and not item["geometry_flags"]
                    for item in report["files"]) else 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("review", type=Path)
    parser.add_argument("verapdf", type=Path)
    parser.add_argument("--no-pictures", action="store_true")
    args = parser.parse_args()
    raise SystemExit(run(args.output.resolve(), args.review.resolve(), args.verapdf.resolve(),
                         not args.no_pictures))

