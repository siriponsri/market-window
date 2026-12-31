"""Read release and seed bytes through an explicit, verified inventory."""
import hashlib
import json
import os
import stat
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data-pack"
PACKS = {
    "001ad54e1b2395cf86223723e28cd5fb57a12d2539935e1ccf94b907de5064ec": "track_a",
    "1d805449d78fb10eef478d269bd50ec0b5f73ef38f02df88fc769b11fc1f688a": "track_a",
    "78cf25b6bd2f487c0f1b2cdeb8a9c00d481106414f25ced98f7f0b18535b8646": "replay",
}
G3_PINS = {"5b8b6d324d81c23323f010cb0b0bb64d880d28da0c7929e3f40a7bc0c69eccf4",
           "220857d13939fd3baf719ed0d0994dd3d7c14474228d1956caab92afc4e8c26e"}
THAI_PIN = "dccf4c39ad19e602ecd7232ee41a8d7af0d51c7945979fcd45cfdfe9d59616fa"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def regular(path, limit):
    info = path.lstat()
    if (not stat.S_ISREG(info.st_mode)
            or getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT
            or info.st_size > limit):
        raise ValueError(f"Invalid source member {path.name}")
    with path.open("rb") as stream:
        raw = stream.read(limit + 1)
    if len(raw) > limit:
        raise ValueError(f"Source member exceeds size limit: {path.name}")
    return raw


def verified(path, pin):
    payload = regular(path, 8 * 1024 * 1024)
    if len(payload) != pin["size_bytes"] or sha(payload) != pin["sha256"]:
        raise ValueError(f"Source member changed: {path.name}")
    return json.loads(payload)


def manifest(path, pins):
    raw = regular(path, 16 * 1024)
    digest = sha(raw)
    if digest not in pins:
        raise ValueError(f"Unrecognized manifest: {path.name}")
    return json.loads(raw), digest


class Inputs:
    def __init__(self, pack, horizon):
        self.pack = pack
        self.ledger = {}
        self.inventory, self.digest = manifest(pack / "manifest.json", PACKS)
        self.kind = PACKS[self.digest]
        self.horizon = horizon
        self.meta = self.read_pack("pack.json")
        self.cutoff = self.meta["cutoff"]
        self.source_catalog = {source["source_id"]: source for source in self.meta["sources"]}
        self.issue = max(self.cutoff, *(source["published_on"] for source in self.meta["sources"]))
        self.seeds = None
        if self.kind == "replay":
            self.replay = {row["drug_id"]: row for row in self.read_pack("replay.json")}
            if horizon != 24:
                raise ValueError("The historical replay uses the 24-month horizon")
            return

        self.identities = {row["drug_id"]: row for row in self.read_pack("identities.json")}
        self.names_catalog = self.read_pack("names.json") if "names.json" in self.inventory["files"] else None
        self.names = {row["unii"]: row for row in self.names_catalog["rows"]} if self.names_catalog else {}
        self.forecast_member = f"forecast-{horizon}.json"
        self.queue_member = f"queue-{horizon}.json"
        self.forecasts = {row["drug_id"]: row["claims"]["m3"]
                          for row in self.read_pack(self.forecast_member)["rows"]}
        self.queue = self.read_pack(self.queue_member)
        self.slots = {slot["drug_id"]: slot for slot in self.queue["slots"]}
        self.end = next(row["ends_on"] for row in self.meta["horizons"] if row["months"] == horizon)
        if sum(row["inclusion_probability"] for row in self.slots.values()) != self.queue["capacity"]:
            raise ValueError("Queue weights do not reconcile")

    def read(self, path, pin, label):
        payload = verified(path, pin)
        self.ledger[label] = pin["sha256"]
        return payload

    def read_pack(self, name):
        return self.read(self.pack / name, self.inventory["files"][name], f"pack/{name}")

    def name(self, key):
        row = self.identities[key]
        if row["active_moiety_unii"] and all(u in self.names for u in row["active_moiety_unii"]):
            return " + ".join(self.names[unii]["preferred_name"] for unii in row["active_moiety_unii"])
        return " + ".join(row["normalized_names"]) or key

    def identity_sources(self, key):
        row = self.identities[key]
        if row["active_moiety_unii"] and all(u in self.names for u in row["active_moiety_unii"]):
            return [(self.names_catalog["source"], f'line:{self.names[u]["preferred_line"]}')
                    for u in row["active_moiety_unii"]]
        ref = row["evidence"]["roster"]
        return [(self.source_catalog[ref["source_id"]], ref["locator"])]

    def seed(self, lane, name):
        g3 = Path(os.environ["MW_G6_SEED_G3"]) if "MW_G6_SEED_G3" in os.environ else DATA / "g3"
        if self.seeds is None:
            self.seeds, digest = manifest(g3 / "manifest.json", G3_PINS)
            self.ledger["g3/manifest.json"] = digest
        directory = g3 / lane
        control = self.read(directory / "manifest.json", self.seeds["lanes"][lane], f"g3/{lane}/manifest.json")
        if (self.digest not in control["compatibleBaseDigests"] or not control["rights"]["redistribution"]
                or not control["rights"]["commercialUse"]):
            raise ValueError("Seed edition is incompatible with the base pack")
        label = f"g3/{lane}/{name}"
        return self.read(directory / name, control["members"][name], label), label, control["edition"]

    def thai(self, name):
        directory = DATA / "thai/fixtures"
        inventory, digest = manifest(directory / "manifest.json", {THAI_PIN})
        if not inventory["synthetic"]:
            raise ValueError("The preparation pipeline accepts synthetic Thai fixtures")
        self.ledger["thai/fixtures/manifest.json"] = digest
        pin = next(row for row in inventory["entries"] if row["path"] == name and row["synthetic"])
        label = f"thai/fixtures/{name}"
        return self.read(directory / name, pin, label), label, "mw-thai-fixture/1"
