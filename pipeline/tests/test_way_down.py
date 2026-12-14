"""Step 3, task 3: the way down gives one size that is measured from the
crystal, how wide the enzyme is, and the build holds the data file to it."""

from __future__ import annotations

import copy
import dataclasses
import math
import re

import numpy as np
import pytest

import enzyme_closeup

DRUG = enzyme_closeup.load()
WAY = DRUG["way_down"]
MEMBRANE = next(stop for stop in WAY["stops"] if stop["id"] == "membrane")


@pytest.fixture(scope="module")
def keeping():
    closeup = DRUG["enzyme_closeup"]
    lines = enzyme_closeup.entry_lines(closeup["structure"])
    return enzyme_closeup.check(closeup, lines, enzyme_closeup.atoms_of(lines)[1])


def at(*places: tuple[float, float, float]) -> list[enzyme_closeup.Atom]:
    blank = enzyme_closeup.Atom(line="", polymer=True, element="C", name="CA", comp="GLY", chain="A", number=1, alt=".", xyz=(0.0, 0.0, 0.0))
    return [dataclasses.replace(blank, xyz=place) for place in places]


def changed(**values) -> dict:
    """The way down as the data file has it, with the membrane stop's values changed."""
    way = copy.deepcopy(WAY)
    next(stop for stop in way["stops"] if stop["id"] == "membrane").update(values)
    return way


def test_the_widest_distance_is_between_the_two_atoms_furthest_apart():
    assert enzyme_closeup.widest(at((0, 0, 0), (3, 4, 0), (1, 1, 1))) == pytest.approx(5.0)
    # It does not matter where in the list the two lie, or that the list is longer than one slice of the sum.
    crowd = [(float(x), float(y), float(z)) for x, y, z in np.random.default_rng(3).uniform(-1, 1, (1300, 3))]
    for first, second in ((0, 1299), (600, 601), (511, 512), (1299, 3)):
        placed = list(crowd)
        placed[first], placed[second] = (-40.0, 0.0, 0.0), (0.0, 30.0, 0.0)
        assert enzyme_closeup.widest(at(*placed)) == pytest.approx(50.0)


def test_the_enzyme_is_as_wide_as_the_data_file_says(keeping):
    protein = [atom for atom in keeping if atom.polymer]
    assert enzyme_closeup.widest(protein) == pytest.approx(69.51, abs=0.005)
    # The drug and the heme lie inside the protein, so they do not change the figure, but it is the protein's.
    assert enzyme_closeup.widest(keeping) == pytest.approx(enzyme_closeup.widest(protein))
    enzyme_closeup.check_way_down(WAY, keeping)


@pytest.mark.parametrize(
    ("values", "complaint"),
    [
        ({"enzyme_widest_angstrom": 69.4}, r"enzyme_widest_angstrom.*69\.51"),
        ({"enzyme_widest_angstrom": 69.6}, r"enzyme_widest_angstrom.*69\.51"),
        # A typed figure in nanometres has to be the one in ångströms, rounded, not just near it.
        ({"enzyme_widest_nm": 6.9}, r"enzyme_widest_nm.*says 6\.9, and its 69\.5 Å are 7\.0 nm"),
        ({"enzyme_widest_nm": 7.1}, r"enzyme_widest_nm.*says 7\.1"),
        ({"enzyme_widest_nm": 7}, None),
    ],
)
def test_the_build_stops_when_the_width_is_not_the_crystals(keeping, values, complaint):
    if complaint is None:
        enzyme_closeup.check_way_down(changed(**values), keeping)
        return
    with pytest.raises(enzyme_closeup.Mismatch, match=complaint):
        enzyme_closeup.check_way_down(changed(**values), keeping)


def test_the_figure_in_nanometres_is_rounded_as_the_app_rounds_it():
    # src/journey/validate.ts asks for Math.round(ångströms) / 10. A protein measuring 69.48 Å, written as 69.5 within
    # the tolerance, is 7.0 nm by that rule, and 6.9 by rounding the measurement itself: the build must not ask for 6.9.
    enzyme_closeup.check_way_down(changed(enzyme_widest_angstrom=69.5, enzyme_widest_nm=7.0), at((0, 0, 0), (69.48, 0, 0)))
    with pytest.raises(enzyme_closeup.Mismatch, match="enzyme_widest_nm"):
        enzyme_closeup.check_way_down(changed(enzyme_widest_angstrom=69.5, enzyme_widest_nm=6.9), at((0, 0, 0), (69.48, 0, 0)))
    # Halves go up, as Math.round takes them, where Python's own round() takes 68.5 down to 68.
    enzyme_closeup.check_way_down(changed(enzyme_widest_angstrom=68.5, enzyme_widest_nm=6.9), at((0, 0, 0), (68.5, 0, 0)))


def test_the_width_is_the_proteins_not_whatever_else_the_chain_holds(keeping):
    # A stray atom far from the protein, of the kind a crystal's mix leaves about, must not widen the enzyme.
    stray = dataclasses.replace(keeping[-1], polymer=False, xyz=(500.0, 0.0, 0.0))
    enzyme_closeup.check_way_down(WAY, [*keeping, stray])


def test_a_way_down_with_no_width_or_with_two_stops_the_build(keeping):
    none = copy.deepcopy(WAY)
    for stop in none["stops"]:
        stop.pop("enzyme_widest_angstrom", None)
    with pytest.raises(enzyme_closeup.Mismatch, match="0 stops"):
        enzyme_closeup.check_way_down(none, keeping)
    two = copy.deepcopy(WAY)
    two["stops"][0]["enzyme_widest_angstrom"] = 69.5
    with pytest.raises(enzyme_closeup.Mismatch, match="2 stops"):
        enzyme_closeup.check_way_down(two, keeping)


def test_the_build_itself_checks_the_way_down(tmp_path, monkeypatch):
    (tmp_path / "structures").mkdir()
    monkeypatch.setattr(enzyme_closeup, "PUBLIC", tmp_path)
    drug = copy.deepcopy(DRUG)
    drug["way_down"] = changed(enzyme_widest_angstrom=60.0)
    with pytest.raises(enzyme_closeup.Mismatch, match="enzyme_widest_angstrom"):
        enzyme_closeup.build(drug)


def test_the_caption_gives_the_width_and_the_thickness_that_the_file_holds():
    figures = re.findall(r"about ([\d.]+) nm", MEMBRANE["caption"])
    assert figures == [str(round(MEMBRANE["bilayer_nm"])), str(round(MEMBRANE["enzyme_widest_angstrom"] / 10))]


def test_the_scene_opens_on_a_view_as_wide_as_the_data_file_says(keeping):
    closeup = DRUG["enzyme_closeup"]
    seen = enzyme_closeup.picture(closeup, keeping).seen
    # What a 45 degree lens takes in from top to bottom, at the depth of the point it looks at.
    assert seen.span == pytest.approx(2 * seen.back * math.tan(math.radians(22.5)))
    assert seen.span == pytest.approx(closeup["scene"]["span_angstrom"], abs=0.005)
    # MolViewSpec's camera stands twice the view's radius from its target: the scene file says the same thing.
    camera = next(node for node in enzyme_closeup.scene(closeup, keeping)["root"]["children"] if node["kind"] == "camera")["params"]
    radius = math.dist(camera["position"], camera["target"]) / 2
    assert 2 * radius / math.cos(math.radians(22.5)) == pytest.approx(closeup["scene"]["span_angstrom"], abs=0.005)


@pytest.mark.parametrize("span", [34.0, 34.3, 3.416, 68.3])
def test_a_wrong_width_for_the_scene_stops_the_build(keeping, span):
    closeup = copy.deepcopy(DRUG["enzyme_closeup"])
    closeup["scene"]["span_angstrom"] = span
    with pytest.raises(enzyme_closeup.Mismatch, match=r"span_angstrom.*34\.16"):
        enzyme_closeup.scene(closeup, keeping)
