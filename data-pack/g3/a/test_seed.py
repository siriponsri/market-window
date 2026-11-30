"""Fixture pins, source provenance and hand-checkable acceptance values."""
import csv
import hashlib
import io
import json
import unittest
from decimal import Decimal, ROUND_CEILING
from pathlib import Path

LANE = Path(__file__).resolve().parent
ROOT = LANE.parents[2]


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def check_pin(path, pin):
    content = path.read_bytes()
    return {"sha256": hashlib.sha256(content).hexdigest(), "size_bytes": len(content)} == pin


class Seeds(unittest.TestCase):
    def test_lane_inventory(self):
        registrar = LANE.parent / "manifest.json"
        pins = read(ROOT / "app/pins.json")
        self.assertEqual(pins["g3"], hashlib.sha256(registrar.read_bytes()).hexdigest())
        self.assertTrue(check_pin(LANE / "manifest.json", read(registrar)["lanes"]["a"]))
        descriptor = read(LANE / "manifest.json")
        self.assertEqual(descriptor["version"], "mw-g3/1.0.0")
        self.assertTrue(descriptor["rights"]["synthetic"])
        self.assertEqual(set(descriptor["members"]), {"studio.json", "scout.json", "portfolio.json"})
        for filename, pin in descriptor["members"].items():
            self.assertTrue(check_pin(LANE / filename, pin))

    def test_portfolio_is_fictional_and_keeps_thai(self):
        fixture = read(LANE / "portfolio.json")
        self.assertEqual(len(fixture["companies"]), 3)
        self.assertTrue(all(row["synthetic"] for row in fixture["companies"] + fixture["presentations"]))
        rows = list(csv.DictReader(io.StringIO(fixture["example"]["payload"]["csv"])))
        self.assertEqual(rows[0], rows[1])
        self.assertIn(",", rows[0]["note"])
        self.assertTrue(any("\u0e00" <= char <= "\u0e7f" for char in rows[0]["note"]))
        self.assertEqual(len(fixture["brandAliases"][0]["drugIds"]), 2)

    def test_scout_bounds(self):
        fixture = read(LANE / "scout.json")
        weights = {key: Decimal(value) for key, value in fixture["weights"].items()}
        self.assertEqual(sum(weights.values()), 1)
        for row in fixture["examples"]:
            low = 100 * sum(weights[key] * Decimal(str(row[key] or 0)) for key in weights)
            high = low + 100 * sum(weights[key] for key in weights if row[key] is None)
            self.assertEqual([low, high], row.get("expected_bounds", [row.get("expected_points")] * 2))

    def test_studio_variants(self):
        fixture = read(LANE / "studio.json")
        self.assertEqual({row["id"] for row in fixture["scenarios"]}, {"base", "downside", "delayed"})
        for row in fixture["scenarios"]:
            units = row["sellingMonths"] * row["unitsPerMonth"]
            price, variable, fixed, investment = map(Decimal, (row["unitPrice"], row["unitVariableCost"],
                                                               row["fixedCost"], row["investment"]))
            contribution = units * (price - variable)
            net = contribution - fixed - investment
            target = fixture["expected"][row["id"]]
            actual = [units, units * price, contribution, net, net / investment,
                      ((fixed + investment) / (price - variable)).to_integral_value(rounding=ROUND_CEILING)]
            keys = ["units", "revenue", "contribution", "net_after_investment", "simple_roi", "break_even_units"]
            self.assertEqual(actual, [Decimal(str(target[key])) for key in keys])


if __name__ == "__main__":
    unittest.main()
