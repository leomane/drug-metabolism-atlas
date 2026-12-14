"""
Draws codeine and morphine as the fork turns one into the other.

Run: uv run python structures.py
Reads: ../data/codeine.json (its `molecules`, and the reaction marked as the hero)
Writes: ../public/structures/{codeine,morphine}.svg

Two things make this more than a call to RDKit.

First, nothing here trusts a SMILES string. A mistyped SMILES usually still
parses into a perfectly good molecule, which would be drawn confidently and
wrongly. So each molecule is parsed and then checked against the molecular
formula, the average mass and above all the InChIKey that the same ChEBI
entry publishes. If any of the three disagrees the build stops.

Second, the two pictures are drawn in the same orientation, from the same
coordinates, so that the only thing that moves between them is the bit that
changes. A reader comparing two drawings of the same skeleton drawn at
different angles learns nothing. The atoms that differ are found with a
maximum common substructure, not hard-coded indices, so the check still
holds if the molecules are ever swapped for others.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

from rdkit import Chem, RDLogger
from rdkit.Chem import Descriptors, rdDepictor, rdFMCS, rdMolDescriptors
from rdkit.Chem.Draw import rdMolDraw2D

HERE = Path(__file__).parent
DRUG = HERE.parent / "data" / "codeine.json"
OUT = HERE.parent / "public" / "structures"

# The panel is 320 px wide and holds two of these side by side.
WIDTH, HEIGHT = 280, 190
# The page's ink and its coral accent (src/index.css, src/scene/accents.ts).
INK_HEX = "#E8ECF1"
CORAL_HEX = "#FF7A6B"


def channels(colour: str) -> tuple[float, float, float]:
    """A hex colour as RDKit wants it. RDKit floors each channel back to a byte
    on the way out, so each one is aimed at the middle of its byte and the SVG
    carries the colour the page actually uses."""
    return tuple((int(colour[at : at + 2], 16) + 0.5) / 255 for at in (1, 3, 5))


INK = channels(INK_HEX)
CORAL = channels(CORAL_HEX)
# A mass from a database is rounded; this is the most it may differ by.
MASS_TOLERANCE = 0.05

RDLogger.DisableLog("rdApp.*")


def load() -> dict[str, Any]:
    """The drug file's molecules and the one reaction it calls the hero."""
    drug = json.loads(DRUG.read_text(encoding="utf-8"))
    heroes = [reaction for reaction in drug["reactions"] if reaction.get("is_hero_reaction")]
    if len(heroes) != 1:
        raise SystemExit(f"{DRUG.name}: needs exactly one hero reaction to draw, not {len(heroes)}")
    return {"molecules": drug["molecules"], "change": heroes[0]}


def parse(molecule: dict[str, Any]) -> Chem.Mol:
    """Read a molecule's SMILES, and refuse it unless ChEBI's own keys agree."""
    mol = Chem.MolFromSmiles(molecule["smiles"])
    if mol is None:
        raise SystemExit(f"{molecule['id']}: the SMILES does not parse")
    formula = rdMolDescriptors.CalcMolFormula(mol)
    if formula != molecule["formula"]:
        raise SystemExit(f"{molecule['id']}: SMILES is {formula}, {molecule['chebi']} says {molecule['formula']}")
    mass = Descriptors.MolWt(mol)
    if abs(mass - molecule["mass"]) > MASS_TOLERANCE:
        raise SystemExit(f"{molecule['id']}: SMILES weighs {mass:.3f}, {molecule['chebi']} says {molecule['mass']}")
    key = Chem.MolToInchiKey(mol)
    if key != molecule["inchikey"]:
        # The formula and the mass survive a swapped stereocentre; this does not.
        raise SystemExit(f"{molecule['id']}: SMILES is {key}, {molecule['chebi']} says {molecule['inchikey']}")  # noqa: E501
    return mol


def shared_core(before: Chem.Mol, after: Chem.Mol) -> Chem.Mol:
    """The largest piece the two molecules have in common."""
    common = rdFMCS.FindMCS([before, after], ringMatchesRingOnly=True, completeRingsOnly=True, timeout=30)
    core = Chem.MolFromSmarts(common.smartsString)
    if core is None or not (before.GetSubstructMatch(core) and after.GetSubstructMatch(core)):
        raise SystemExit("the two molecules share no common core, so there is no before and after to draw")
    return core


def changed_atoms(mol: Chem.Mol, core: Chem.Mol) -> tuple[list[int], list[int]]:
    """
    What the reaction moved, in this molecule: the atoms it has that the shared
    core does not, and the positions in the core they hang off.

    The second half matters for the molecule that lost something. Morphine is
    the shared core exactly, so marking only what it has spare would mark
    nothing, and the reader would be left to find for themselves the place
    where the methyl used to be. The anchor is that place.
    """
    match = mol.GetSubstructMatch(core)
    kept = set(match)
    changed = [atom.GetIdx() for atom in mol.GetAtoms() if atom.GetIdx() not in kept]
    anchors = {
        match.index(neighbour.GetIdx())
        for index in changed
        for neighbour in mol.GetAtomWithIdx(index).GetNeighbors()
        if neighbour.GetIdx() in kept
    }
    return changed, sorted(anchors)


def lay_out(before: Chem.Mol, after: Chem.Mol, core: Chem.Mol) -> None:
    """
    One set of coordinates for both drawings.

    Neither molecule contains the other — codeine carries a methyl where
    morphine carries a hydrogen — so neither can be the template. The shared
    core is laid out once, from the larger molecule's own depiction, and both
    are then drawn onto it. What is left is that the skeleton sits still and
    only the group that changes moves.
    """
    rdDepictor.SetPreferCoordGen(True)
    rdDepictor.Compute2DCoords(before, canonOrient=True)
    source = before.GetConformer()
    template = Chem.Mol(core)
    coords = Chem.Conformer(template.GetNumAtoms())
    for position, atom in enumerate(before.GetSubstructMatch(core)):
        coords.SetAtomPosition(position, source.GetAtomPosition(atom))
    template.RemoveAllConformers()
    template.AddConformer(coords, assignId=True)
    for mol in (before, after):
        rdDepictor.GenerateDepictionMatching2DStructure(mol, template, acceptFailure=False)


def draw(mol: Chem.Mol, highlight: list[int]) -> str:
    drawer = rdMolDraw2D.MolDraw2DSVG(WIDTH, HEIGHT)
    options = drawer.drawOptions()
    # The page is dark and the panel is not white, so the drawing carries no background.
    options.clearBackground = False
    options.setSymbolColour(INK)
    options.setAnnotationColour(INK)
    # One ink for every element: a red O and a blue N would fight the one colour that means something.
    options.useBWAtomPalette()
    options.updateAtomPalette({-1: INK})
    options.bondLineWidth = 2
    options.highlightBondWidthMultiplier = 16
    options.fixedFontSize = 15
    # Both drawings at one scale: a before and after where the skeleton
    # changed size would read as two different molecules.
    options.fixedBondLength = 24
    options.centreMoleculesBeforeDrawing = True
    colours = {index: CORAL for index in highlight}
    bonds = [
        bond.GetIdx()
        for bond in mol.GetBonds()
        if bond.GetBeginAtomIdx() in highlight and bond.GetEndAtomIdx() in highlight
    ]
    rdMolDraw2D.PrepareAndDrawMolecule(
        drawer,
        mol,
        highlightAtoms=highlight,
        highlightAtomColors=colours,
        highlightBonds=bonds,
        highlightBondColors={index: CORAL for index in bonds},
    )
    drawer.FinishDrawing()
    return drawer.GetDrawingText()


def tidy(svg: str, molecule: dict[str, Any]) -> str:
    """Strip RDKit's XML preamble, and say in the file where the structure came from."""
    svg = re.sub(r"<\?xml[^>]*\?>\s*", "", svg)
    svg = svg.replace("<!DOCTYPE svg PUBLIC '-//W3C//DTD SVG 1.0//EN' 'http://www.w3.org/TR/2001/REC-SVG-20010904/DTD/svg10.dtd'>\n", "")
    credit = (
        f"<!-- {molecule['name']}, {molecule['chebi']}, from ChEBI. ChEBI data is CC BY 4.0; "
        f"see data/codeine.json for the entry and the date it was read. "
        f"Drawn with RDKit by pipeline/structures.py. -->\n"
    )
    svg = svg.replace("<svg", f"{credit}<svg", 1)
    # The name goes inside the file, for anyone who opens the drawing on its own.
    # On the page it is an <img>, and the alt text there does that job.
    return re.sub(r"(<svg[^>]*>)", f"\\1\n<title>{molecule['name']}</title>", svg, count=1)


def build() -> list[Path]:
    spec = load()
    molecules = {entry["id"]: entry for entry in spec["molecules"]}
    change = spec["change"]
    before, after = molecules[change["from"]], molecules[change["to"]]
    parsed = {before["id"]: parse(before), after["id"]: parse(after)}
    core = shared_core(parsed[before["id"]], parsed[after["id"]])
    lay_out(parsed[before["id"]], parsed[after["id"]], core)
    # Both drawings mark the same place: the group that goes, and the atom it goes from.
    anchors = sorted({position for mol in parsed.values() for position in changed_atoms(mol, core)[1]})
    highlights = {}
    for key, mol in parsed.items():
        changed, _ = changed_atoms(mol, core)
        match = mol.GetSubstructMatch(core)
        highlights[key] = changed + [match[position] for position in anchors]
    if not any(highlights.values()):
        raise SystemExit("the two molecules are the same, so there is nothing to mark")

    OUT.mkdir(parents=True, exist_ok=True)
    written = []
    for molecule in (before, after):
        path = OUT / f"{molecule['id']}.svg"
        path.write_text(tidy(draw(parsed[molecule["id"]], highlights[molecule["id"]]), molecule))
        written.append(path)
    return written


def main() -> int:
    written = build()
    for path in written:
        print(f"{path.relative_to(HERE.parent)}  {path.stat().st_size / 1024:.1f} kB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
