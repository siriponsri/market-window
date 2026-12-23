"""Capture the claims behind unexpired Orange Book listings for the pack's drugs.

The claims come from `patgr-data/us-patent-claims`, a CC BY 4.0 index of Google Patents Public Data (IFI CLAIMS
Patent Services and Google) that is published for single-record reads over HTTP ranges. Records are kept in ignored
`local-data/fto/`. A repeated run resumes from what is on disk. Needs `zstandard`.
"""
import argparse
from bisect import bisect_right
from concurrent.futures import ThreadPoolExecutor
import csv
from datetime import date, datetime
import io
import json
from pathlib import Path
import re
import struct
import time
import urllib.request
import zipfile


AGENT = "MarketWindow-evidence/1.0 (research; at most four requests at a time)"
DATASET = "https://huggingface.co/datasets/patgr-data/us-patent-claims"
DIR_ROW = struct.Struct("<QQQIHH")  # first key, shard offset, block offset, block size, shard, entries


def table(archive, name):
    with archive.open(name) as raw:
        return list(csv.DictReader(io.TextIOWrapper(raw, encoding="latin-1"), delimiter="~"))


def expiry(row):
    return datetime.strptime(row["Patent_Expire_Date_Text"], "%b %d, %Y").date()


def base_number(listed):
    """`8685980*PED` is patent 8685980 with a paediatric exclusivity extension."""
    return listed.split("*")[0]


def applications(pack):
    """Map an Orange Book application key to the single pack drug that carries it."""
    owners = {}
    for item in json.loads((pack / "identities.json").read_text(encoding="utf-8")):
        for number in item["nda_ids"]:
            if not re.fullmatch(r"NDA\d{6}", number):
                raise SystemExit(f"Unexpected application number: {number}")
            if owners.setdefault("N" + number[3:], item["drug_id"]) != item["drug_id"]:
                raise SystemExit(f"Application {number} belongs to more than one drug")
    return owners


def listings(orange_book, pack, as_of):
    owners = applications(pack)
    with zipfile.ZipFile(orange_book) as archive:
        rows = table(archive, "patent.txt")
    for line, row in enumerate(rows, start=2):
        drug = owners.get(row["Appl_Type"] + row["Appl_No"])
        if drug and row["Delist_Flag"] != "Y" and expiry(row) >= as_of:
            yield line, drug, row


def index_key(number):
    """The index packs country, series letters and number into one integer."""
    series, digits = re.fullmatch(r"([A-Z]{0,2})(\d+)", number).groups()
    code = 0
    for letter in series:
        code = code << 5 | ord(letter) - 64
    return (ord("U") - 64) << 59 | (ord("S") - 64) << 54 | code << 44 | int(digits)


def varint(data, at):
    value = shift = 0
    while True:
        byte = data[at]
        at += 1
        value |= (byte & 0x7F) << shift
        if byte < 0x80:
            return value, at
        shift += 7


class Index:
    def __init__(self, cache, revision):
        import zstandard
        self.zstandard = zstandard
        self.base = f"{DATASET}/resolve/{revision}/"
        self.cache = cache / revision
        self.cache.mkdir(parents=True, exist_ok=True)
        self.manifest = json.loads(self.whole("manifest.json"))
        if self.manifest["format"] != 1:
            raise SystemExit("Unknown index format")
        self.keys = self.whole(self.manifest["keys"]["name"], self.manifest["keys"]["size"])
        dictionary = self.whole(self.manifest["dictionary"]["name"], self.manifest["dictionary"]["size"])
        self.dictionary = zstandard.ZstdCompressionDict(dictionary)
        self.rows = list(DIR_ROW.iter_unpack(self.keys[self.manifest["dir_offset"]:]))
        self.firsts = [row[0] for row in self.rows]

    def get(self, name, span=None):
        headers = {"User-Agent": AGENT, "Accept-Encoding": "identity"}
        if span:
            headers["Range"] = f"bytes={span[0]}-{span[0] + span[1] - 1}"
        for attempt in range(4):
            try:
                with urllib.request.urlopen(urllib.request.Request(self.base + name, headers=headers),
                                            timeout=60) as response:
                    if span and response.status != 206:
                        raise SystemExit("The server ignored the byte range")
                    body = response.read()
                    if not span or len(body) == span[1]:
                        return body
            except OSError as error:
                print(f"retry {name}: {error}", flush=True)
            time.sleep(20 * (attempt + 1))
        raise SystemExit(f"Could not read {name}")

    def whole(self, name, size=None):
        path = self.cache / name
        if not path.exists():
            part = path.with_suffix(".part")
            part.write_bytes(self.get(name))
            part.replace(path)
        body = path.read_bytes()
        if size is not None and len(body) != size:
            raise SystemExit(f"{name} has the wrong size")
        return body

    def records(self, number):
        """Return every publication under one US number, such as a grant and a later certificate."""
        key = index_key(number)
        _, offset, start, size, shard, count = self.rows[bisect_right(self.firsts, key) - 1]
        block = self.zstandard.ZstdDecompressor().decompress(self.keys[start:start + size],
                                                             max_output_size=count * 22)
        current, at, entries = self.firsts[bisect_right(self.firsts, key) - 1], 0, []
        for _ in range(count):
            step, at = varint(block, at)
            current += step
            entries.append(current)
        at += count * 2  # kind codes; the record repeats them
        found = []
        for entry in entries:
            length, at = varint(block, at)
            if entry == key:
                packed = self.get(self.manifest["shards"][shard]["name"], (offset, length))
                reader = self.zstandard.ZstdDecompressor(dict_data=self.dictionary).stream_reader(packed)
                found.append(json.loads(reader.read()))
            offset += length
        return found


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("orange_book", type=Path)
    parser.add_argument("pack", type=Path)
    parser.add_argument("output", type=Path, help="JSON Lines file; a repeated run adds what is missing")
    parser.add_argument("--revision", required=True, help="Commit of the dataset")
    parser.add_argument("--as-of", type=date.fromisoformat, required=True)
    args = parser.parse_args()
    numbers = sorted({base_number(row["Patent_No"]) for _, _, row in
                      listings(args.orange_book, args.pack, args.as_of)})
    have = set()
    if args.output.exists():
        have = {json.loads(line)["number"] for line in args.output.read_text(encoding="utf-8").splitlines()}
    pending = [number for number in numbers if number not in have]
    print(f"{len(numbers)} patents, {len(pending)} to fetch", flush=True)
    index = Index(args.output.parent / "index", args.revision)
    absent = []
    with args.output.open("a", encoding="utf-8", newline="\n") as output, ThreadPoolExecutor(4) as pool:
        for done, (number, records) in enumerate(zip(pending, pool.map(index.records, pending)), start=1):
            if not records:
                absent.append(number)
            for record in records:
                if not re.fullmatch(rf"US-{number}-[A-Z]\d?", record[0]):
                    raise SystemExit(f"Wrong record for {number}: {record[0]}")
            output.write(json.dumps({"number": number, "retrievedAt": date.today().isoformat(),
                                     "records": records}, ensure_ascii=False) + "\n")
            output.flush()
            if done % 200 == 0:
                print(f"{done}/{len(pending)}", flush=True)
    print(f"done, {len(absent)} not in the index: {absent}", flush=True)


if __name__ == "__main__":
    main()
