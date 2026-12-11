"""The before and after of the fork: the structures are ChEBI's, and the drawings compare."""

from __future__ import annotations

import json
import math
import re
from pathlib import Path

import pytest
from rdkit import Chem

import structures

OUT = Path(structures.OUT)
SPEC = structures.load()
MOLECULES = {entry["id"]: entry for entry in SPEC["molecules"]}


def bond_lengths(svg: str) -> list[float]:
    """Every straight bond in the drawing, in px, so two drawings can be compared for scale."""
    lengths = []
    for line in re.findall(r"class='bond-[^']*'\s+d='M ([\d.]+),([\d.]+) L ([\d.]+),([\d.]+)'", svg):
        x1, y1, x2, y2 = (float(value) for value in line)
        lengths.append(math.hypot(x2 - x1, y2 - y1))
    return lengths


def test_the_drawings_in_the_repo_are_what_the_script_draws():
    before = {path: path.read_text() for path in OUT.glob("*.svg")}
    structures.build()
    after = {path: path.read_text() for path in OUT.glob("*.svg")}
    assert before == after, "public/structures is out of step with structures.py; run it again"


def test_every_structure_is_the_one_chebi_publishes():
    for molecule in MOLECULES.values():
        mol = structures.parse(molecule)  # raises unless formula, mass and InChIKey all agree
        assert Chem.MolToInchiKey(mol) == molecule["inchikey"]
        drug = json.loads((Path(structures.HERE).parent / "data" / "codeine.json").read_text())
        assert drug["sources"][molecule["src"]]["url"].endswith(molecule["chebi"])


def test_a_structure_that_is_not_what_the_file_claims_is_refused():
    # Morphine's SMILES, filed under codeine's keys: the formula catches it.
    swapped = dict(MOLECULES["codeine"], smiles=MOLECULES["morphine"]["smiles"])
    with pytest.raises(SystemExit, match="C17H19NO3"):
        structures.parse(swapped)

    # Harder: one stereocentre inverted. Same formula, same mass, different InChIKey.
    inverted = MOLECULES["codeine"]["smiles"].replace("[C@H](O)", "[C@@H](O)", 1)
    assert inverted != MOLECULES["codeine"]["smiles"]
    with pytest.raises(SystemExit, match="InChIKey|OROGSEYTTFOCAN"):
        structures.parse(dict(MOLECULES["codeine"], smiles=inverted))


def test_the_difference_between_them_is_one_methyl_group():
    before = structures.parse(MOLECULES[SPEC["change"]["from"]])
    after = structures.parse(MOLECULES[SPEC["change"]["to"]])
    core = structures.shared_core(before, after)
    gone, anchors = structures.changed_atoms(before, core)
    left, _ = structures.changed_atoms(after, core)

    assert [before.GetAtomWithIdx(index).GetSymbol() for index in gone] == ["C"]
    assert left == [], "the product should be the shared core exactly"
    # And the carbon that goes was on an oxygen, which is what O-demethylation means.
    assert len(anchors) == 1
    anchor = before.GetSubstructMatch(core)[anchors[0]]
    assert before.GetAtomWithIdx(anchor).GetSymbol() == "O"
    assert after.GetAtomWithIdx(after.GetSubstructMatch(core)[anchors[0]]).GetSymbol() == "O"


def test_both_drawings_mark_the_place_the_change_happens():
    for molecule in MOLECULES.values():
        svg = (OUT / f"{molecule['id']}.svg").read_text()
        assert structures.CORAL_HEX in svg, f"{molecule['id']}: nothing is marked"
        # And the rest of the drawing is the page's own ink, not RDKit's element colours.
        assert structures.INK_HEX in svg
        assert "#FF0000" not in svg and "#0000FF" not in svg


def test_both_drawings_are_at_the_same_scale():
    drawn = {name: bond_lengths((OUT / f"{name}.svg").read_text()) for name in MOLECULES}
    for name, lengths in drawn.items():
        assert len(lengths) > 15, f"{name}: hardly any bonds were drawn"
    # A ring bond is a whole bond length in both, so the longest should match.
    longest = [max(lengths) for lengths in drawn.values()]
    assert abs(longest[0] - longest[1]) < 0.5, "the two molecules are drawn at different sizes"


def test_each_drawing_says_where_its_structure_came_from():
    for molecule in MOLECULES.values():
        svg = (OUT / f"{molecule['id']}.svg").read_text()
        assert molecule["chebi"] in svg
        assert "CC BY 4.0" in svg
        assert f"<title>{molecule['name']}</title>" in svg
        assert "<?xml" not in svg, "the SVG is inlined in a page, so it carries no XML preamble"


def test_the_drawn_reaction_is_the_one_the_fork_step_shows():
    change = SPEC["change"]
    assert change["name"] == "O-demethylation"
    assert change["enzyme"] == "CYP2D6"
    assert set(MOLECULES) == {change["from"], change["to"]}
    # The fork's own branch must name the same enzyme and reaction as the drawing.
    codeine = json.loads((Path(structures.HERE).parent / "data" / "codeine.json").read_text())
    morphine = next(branch for branch in codeine["fork"]["branches"] if branch["id"] == change["to"])
    assert morphine["enzyme"] == change["enzyme"]
    assert morphine["reaction"] == change["name"]


def test_the_folder_licence_names_every_structure_it_covers():
    licence = (OUT / "LICENSE").read_text()
    assert "CC BY 4.0" in licence
    for molecule in MOLECULES.values():
        assert molecule["chebi"] in licence, f"{molecule['chebi']} is drawn but not credited in the LICENSE"
    # The ink and the accent are stated there, so a change in the drawing shows up as a change in the words.
    assert structures.CORAL_HEX in licence
    assert structures.INK_HEX in licence
