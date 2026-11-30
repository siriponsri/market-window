"""Exercise the public projection and actual production PDF bytes."""
import json
import os
from pathlib import Path
from shutil import copyfile
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from audit import inspect
from content import NOTICE, ROUTES, edition, scenario
from render import clean, html, render, text_value
from sources import ROOT, Inputs


REPLAY = ROOT / "data-pack/fixtures/historical-replay-v1/default"
DRUG = "U:NDU3J18APO"
KINDS = ("dossier", "fto", "letter", "investment", "portfolio")


@pytest.fixture(scope="session")
def pack_path():
    pack = os.environ.get("MW_G6_PACK")
    if not pack:
        pytest.skip("Set MW_G6_PACK to the verified Track A edition")
    return Path(pack)


@pytest.fixture(scope="session")
def inputs(pack_path):
    return Inputs(pack_path, 24)


def verify_inputs(inputs):
    assert inputs.meta["outcome_status"] == "pending"
    assert len(inputs.forecasts) == 651
    assert len(inputs.slots) == inputs.queue["capacity"] == 130


def test_inputs(inputs):
    verify_inputs(inputs)


def test_public_input_tamper(pack_path, tmp_path):
    copyfile(pack_path / "manifest.json", tmp_path / "manifest.json")
    tampered = (pack_path / "pack.json").read_bytes().replace(b'"pending"', b'"altered"')
    (tmp_path / "pack.json").write_bytes(tampered)
    with pytest.raises(ValueError, match="Source member changed"):
        Inputs(tmp_path, 24)


@pytest.mark.parametrize("value", ["Model chance", "probability", "ความน่าจะเป็น", "a · b", "a—b"])
def test_copy_lint(value):
    with pytest.raises(ValueError, match="Disallowed wording"):
        clean(value)


@pytest.mark.parametrize("lang", ["en", "th"])
def test_unrevealed_replay(lang):
    inputs = Inputs(REPLAY, 24)
    doc = edition(inputs, "dossier", lang, "U:U188XYD42P", "counsel")
    source = html(doc).split("<main>", 1)[1]
    for marker in ("MOXIFLOXACIN", "orange-book-2013-08", "U:U188XYD42P"):
        assert marker.casefold() in source.casefold()
    for marker in ("077437", "2014-02-18", "false_alarm", "Model estimate (M3)", "G3"):
        assert marker not in source
    assert set(inputs.ledger) == {"pack/pack.json", "pack/replay.json"}


@pytest.mark.parametrize("route", ROUTES)
@pytest.mark.parametrize("lang", ["en", "th"])
def test_letter_isolation(inputs, route, lang):
    source = html(edition(inputs, "letter", lang, DRUG, route))
    index = 0 if lang == "en" else 1
    assert text_value(ROUTES[route][index]) in source
    assert all(text_value(labels[index]) not in source for alternate, labels in ROUTES.items() if alternate != route)
    assert "60 mg" in source
    assert "____________________" in source
    assert (NOTICE in source) == (route != "fda")


def test_calculation_uses_assumptions(inputs):
    studio, _, _ = inputs.seed("a", "studio.json")
    calculated = [scenario(row) for row in studio["scenarios"]]
    assert [row[0] for row in calculated] == [1000, 800, 500]
    assert [row[3] for row in calculated] == [15000, -4200, -5000]
    assert [row[5] for row in calculated] == [625, 962, 625]


@pytest.fixture(scope="session")
def rendered(pack_path, tmp_path_factory):
    weasy = os.environ.get("MW_G6_WEASY")
    existing = os.environ.get("MW_G6_RENDERED")
    repeated = os.environ.get("MW_G6_REPEATED")
    if existing and repeated:
        return Path(existing), Path(repeated)
    if not weasy:
        pytest.skip("Set MW_G6_WEASY to the pinned executable")
    folders = [tmp_path_factory.mktemp(name) for name in ("render", "repeat")]
    for folder in folders:
        render(pack_path, Path(weasy), folder)
    return folders


@pytest.mark.parametrize("lang", ["en", "th"])
@pytest.mark.parametrize("kind", KINDS)
def test_render_and_extract(inputs, rendered, kind, lang):
    first, _ = rendered
    doc = edition(inputs, kind, lang, DRUG, "counsel")
    report = inspect(first / f"{kind}.{lang}.pdf", doc)
    assert report["lint"] == report["mupdf"] == report["pypdf"] == "PASS"


def test_determinism(rendered):
    first, second = rendered
    manifest = (first / "manifest.json").read_bytes()
    assert manifest == (second / "manifest.json").read_bytes()
    entries = json.loads(manifest)["outputs"]
    assert len(entries) == 10
    for name in entries:
        assert (first / name).read_bytes() == (second / name).read_bytes(), name
