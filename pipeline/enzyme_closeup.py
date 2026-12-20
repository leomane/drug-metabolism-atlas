"""
Cuts a PDB entry down to what the enzyme close-up shows, and checks what the
close-up says about it against the entry itself.

Run:    uv run python enzyme_closeup.py
Reads:  ../data/codeine.json (its `enzyme_closeup`, and the one figure of its
        `way_down` that is measured from the crystal: how wide the enzyme is)
        the entry's mmCIF file, from RCSB's frozen snapshot of the PDB archive,
        pinned by SHA-256 and cached in .cache/
Writes: ../public/structures/cyp2d6-3tbg.cif   the atoms
        ../public/structures/cyp2d6-3tbg.mvsj  the scene: what is drawn, in which
                                               colour, and seen from where

The entry holds four copies of the enzyme and everything the crystal was grown
from. The close-up shows one copy, its heme and the drug molecules bound to it,
so this keeps one chain and the listed components and drops the rest. Nothing
is moved, renamed or added: every atom line written is a line of the entry.

Two things make this more than a filter.

First, the data file says things about the entry: its title, its resolution,
what is in the crystallisation mix, how far each drug molecule lies from the
heme iron. A figure typed by hand can be wrong, and one already was (a
distance copied from the paper turned out to describe a different entry). So
`check` reads or measures each of those again, and the build stops if the
data file and the crystal disagree.

Second, nothing is left out by accident. Every component bound to the chain
must be named in the data file as kept or as left out, so a molecule the file
does not mention stops the build instead of quietly vanishing.

No atom is picked by a typed name either. The sulfur that CYP2D6 oxidises is
found as the one that carries a methyl group, and the nitrogen that pairs with
an acidic residue as the one that carries a methyl group, from the bonds the
coordinates imply.

The scene is a MolViewSpec file, which Mol* and other viewers can open. It
draws the measured atoms, so the dashed line in the picture runs between the
two atoms the caption's distance was measured between, and its label is that
measurement. The view is worked out from the coordinates too: square on to
the plane of the heme iron and the two drug molecules, from the side with
less protein in the way, the drug above the heme. So is the place of each
name in the picture: beside what it names, on the side with more room.
"""

from __future__ import annotations

import gzip
import json
import math
import sys
from collections import Counter
from dataclasses import dataclass, replace
from pathlib import Path

import numpy as np

import pinned

HERE = Path(__file__).parent
DRUG = HERE.parent / "data" / "codeine.json"
PUBLIC = HERE.parent / "public"

# Two atoms of a drug molecule closer than this are bonded (C-S is 1.8 A).
BOND = 1.95
# A figure in the data file is given to one decimal place, so it may differ
# from the measurement by half of that.
TOLERANCE = 0.05
# The scene's colours are the page's own (src/index.css), so the close-up reads
# as part of it. The protein wears the liver's gold, because the liver is where
# the view came down from. The heme is teal, the page's colour for where the
# body clears a drug. The drug is lavender and not the dose's colour, because
# it is not the drug of the journey.
LOOK = {
    "background": "#0b0f14",  # --bg
    "protein": "#f5c451",  # --gold
    "heme": "#2dd4bf",  # --teal
    "drug": "#b8a6ff",  # --lavender
    "partner": "#e8ecf1",  # --ink
    "line": "#e8ecf1",  # --ink
}
PROTEIN_OPACITY = 0.2
# The dashed line's thickness and the length of its dashes, in angstroms.
LINE = {"radius": 0.06, "dash_length": 0.35}
# The sizes of the scene's words, as MolViewSpec label sizes in angstroms: a
# molecule's name, a residue's, the measurement. They are sized for a phone,
# where the whole picture is about 30 angstroms across 360 pixels.
TEXT = {"name": 2.0, "residue": 1.6, "figure": 1.6}
# How Mol* draws a label of size 1 (its text builder, mol-geo/geometry/text, in
# 5.14): capitals about this tall, a letter about this wide, and this much air
# between the point a word hangs from and the capitals, which is not the same
# above the point as below it.
TALL = 0.46
LETTER = 0.33
AIR = {"above": 0.23, "below": 0.11}
# From the middle of an atom, or of the dashed line, to the word beside it.
GAP = 0.9
# The view takes in everything drawn but the protein, and the words, with this
# much room around them (in angstroms).
MARGIN = 2.0
# Mol* looks through a 45 degree lens and stands just far enough back for a
# ball of the view's radius to fit.
LENS = math.radians(45)
# The oxygens of an acidic side chain, by residue.
ACID_OXYGENS = {"ASP": ("OD1", "OD2"), "GLU": ("OE1", "OE2")}
RESIDUE = {"Asp": "ASP", "Glu": "GLU"}


class Mismatch(Exception):
    """The data file says something the entry does not."""


@dataclass(frozen=True)
class Atom:
    line: str  # as the entry writes it
    polymer: bool
    element: str
    name: str
    comp: str
    chain: str
    number: int
    alt: str
    xyz: tuple[float, float, float]


def values(line: str) -> list[str]:
    """The values on one line of an mmCIF loop. A value is a run of non-blanks,
    or sits in quotes when it holds a blank or a quote; a closing quote counts
    only before a blank or the end of the line."""
    found, at, end = [], 0, len(line)
    while at < end:
        if line[at].isspace():
            at += 1
        elif line[at] in "'\"":
            close = at + 1
            while True:
                close = line.index(line[at], close)
                if close + 1 == end or line[close + 1].isspace():
                    break
                close += 1
            found.append(line[at + 1 : close])
            at = close + 1
        else:
            stop = at
            while stop < end and not line[stop].isspace():
                stop += 1
            found.append(line[at:stop])
            at = stop
    return found


def loop(lines: list[str], category: str) -> tuple[list[str], list[str], list[str]]:
    """One table of the entry: its header lines, its column names and its row lines."""
    prefix = f"_{category}."
    start = next((at for at, line in enumerate(lines) if line.startswith(prefix)), None)
    if start is None or lines[start - 1].strip() != "loop_":
        raise Mismatch(f"the entry has no {category} table")
    stop = start
    while lines[stop].startswith(prefix):
        stop += 1
    end = stop
    while not lines[end].startswith("#"):
        end += 1
    return lines[start:stop], [line.strip()[len(prefix) :] for line in lines[start:stop]], lines[stop:end]


def item(lines: list[str], name: str) -> str:
    """One named value of the entry: on its own line, on the next line, or a
    block of text between semicolons."""
    at = next((at for at, line in enumerate(lines) if line.split(maxsplit=1)[:1] == [name]), None)
    if at is None:
        raise Mismatch(f"the entry has no {name}")
    rest = lines[at][len(name) :].strip()
    if rest:
        return values(rest)[0]
    if lines[at + 1].startswith(";"):
        end = next(line for line in range(at + 2, len(lines)) if lines[line].startswith(";"))
        return " ".join([lines[at + 1][1:], *lines[at + 2 : end]]).strip()
    return values(lines[at + 1])[0]


def atoms_of(lines: list[str]) -> tuple[list[str], list[Atom]]:
    """The entry's atom table: its header as written, and every atom in it."""
    header, columns, rows = loop(lines, "atom_site")
    at = {name: index for index, name in enumerate(columns)}
    atoms = []
    for line in rows:
        row = values(line)
        if len(row) != len(columns):
            raise Mismatch(f"an atom line has {len(row)} values, not {len(columns)}: {line!r}")
        atoms.append(
            Atom(
                line=line,
                polymer=row[at["group_PDB"]] == "ATOM",
                element=row[at["type_symbol"]],
                name=row[at["label_atom_id"]],
                comp=row[at["label_comp_id"]],
                chain=row[at["auth_asym_id"]],
                number=int(row[at["auth_seq_id"]]),
                alt=row[at["label_alt_id"]],
                xyz=(float(row[at["Cartn_x"]]), float(row[at["Cartn_y"]]), float(row[at["Cartn_z"]])),
            )
        )
    return header, atoms


def apart(a: Atom, b: Atom) -> float:
    return math.dist(a.xyz, b.xyz)


def bonded(molecule: list[Atom]) -> dict[str, list[Atom]]:
    """Each atom's neighbours within one molecule, from how close they lie."""
    return {atom.name: [other for other in molecule if other is not atom and apart(atom, other) < BOND] for atom in molecule}


def methyl_bearing(molecule: list[Atom], element: str) -> Atom:
    """The one atom of this element that carries a methyl group: a carbon bonded to nothing else."""
    bonds = bonded(molecule)
    found = [
        atom
        for atom in molecule
        if atom.element == element and any(n.element == "C" and len(bonds[n.name]) == 1 for n in bonds[atom.name])
    ]
    if len(found) != 1:
        raise Mismatch(f"{len(found)} {element} atoms of {molecule[0].comp} {molecule[0].number} carry a methyl group, not one")
    return found[0]


@dataclass(frozen=True)
class Pose:
    """One drug molecule and the atoms around it that the close-up speaks of."""

    molecule: list[Atom]
    iron: Atom
    oxidised: Atom  # the sulfur CYP2D6 oxidises
    nearest: Atom  # the molecule's atom nearest the iron
    nitrogen: Atom  # the charged nitrogen
    oxygen: Atom  # the acidic oxygen nearest that nitrogen
    partner: list[Atom]  # the acidic residue, whole


def pose(chain: list[Atom], ligand: dict) -> Pose:
    molecule = [a for a in chain if a.comp == ligand["chem_comp_id"] and a.number == ligand["residue_number"]]
    irons = [a for a in chain if a.comp == "HEM" and a.element == "FE"]
    if len(irons) != 1:
        raise Mismatch(f"chain {chain[0].chain} has {len(irons)} heme irons, not one")
    kind, number = ligand["paired_with"].split("-")
    partner = [a for a in chain if a.comp == RESIDUE[kind] and a.number == int(number)]
    oxygens = [a for a in partner if a.name in ACID_OXYGENS[RESIDUE[kind]]]
    if not oxygens:
        raise Mismatch(f"chain {chain[0].chain} has no {ligand['paired_with']}")
    nitrogen = methyl_bearing(molecule, "N")
    return Pose(
        molecule=molecule,
        iron=irons[0],
        oxidised=methyl_bearing(molecule, "S"),
        nearest=min(molecule, key=lambda atom: apart(atom, irons[0])),
        nitrogen=nitrogen,
        oxygen=min(oxygens, key=lambda oxygen: apart(nitrogen, oxygen)),
        partner=partner,
    )


def measure(chain: list[Atom], ligand: dict) -> dict[str, float | str]:
    """What the data file states about one drug molecule, measured from the coordinates."""
    found = pose(chain, ligand)
    if found.nearest.element != "S":
        named = found.nearest.element
    else:
        named = "methylthio sulfur" if found.nearest is found.oxidised else "ring sulfur"
    return {
        "nearest_atom_to_iron": named,
        "nearest_atom_to_iron_angstrom": apart(found.nearest, found.iron),
        "oxidised_sulfur_to_iron_angstrom": apart(found.oxidised, found.iron),
        "paired_with_angstrom": apart(found.nitrogen, found.oxygen),
    }


def check(closeup: dict, lines: list[str], atoms: list[Atom]) -> list[Atom]:
    """Hold the data file to the entry. Returns the atoms the close-up keeps."""
    structure = closeup["structure"]
    said = {
        "title": (closeup["pdb_title"], item(lines, "_struct.title")),
        "method": (closeup["method"].upper(), item(lines, "_exptl.method")),
        "resolution": (closeup["resolution_angstrom"], float(item(lines, "_refine.ls_d_res_high"))),
        "chains": (closeup["chains_in_entry"], len({a.chain for a in atoms if a.polymer})),
        "DOI": (closeup["pdb_doi"], next(row[3] for row in map(values, loop(lines, "database_2")[2]) if row[0] == "PDB")),
        "protein": (closeup["protein_residues"], item_of_entity(lines, "pdbx_fragment")),
        "UniProt entry": (closeup["uniprot"], item(lines, "_struct_ref.pdbx_db_accession")),
    }
    for what, (ours, theirs) in said.items():
        if ours != theirs:
            raise Mismatch(f"{what}: the data file says {ours!r}, the entry says {theirs!r}")

    chain = [a for a in atoms if a.chain == structure["chain"]]
    bound = {a.comp for a in chain if not a.polymer}
    kept, left = set(structure["keeps"]), {entry["chem_comp_id"] for entry in structure["leaves_out"]}
    if bound != kept | left or kept & left:
        raise Mismatch(f"chain {structure['chain']} binds {sorted(bound)}; the data file keeps {sorted(kept)} and leaves out {sorted(left)}")
    mix = item(lines, "_exptl_crystal_grow.pdbx_details").lower()
    for entry in structure["leaves_out"]:
        if "in_the_mix_as" in entry and entry["in_the_mix_as"] not in mix:
            raise Mismatch(f"the crystallisation mix does not name {entry['in_the_mix_as']!r}: {mix}")

    keeping = [a for a in chain if a.polymer or a.comp in kept]
    if any(a.alt != "." for a in keeping):
        raise Mismatch("a kept atom has more than one position; the close-up would have to choose")
    ligands = closeup["ligands"]
    molecules = {(a.comp, a.number) for a in keeping if not a.polymer and a.comp != "HEM"}
    if molecules != {(ligand["chem_comp_id"], ligand["residue_number"]) for ligand in ligands}:
        raise Mismatch(f"chain {structure['chain']} holds {sorted(molecules)}; the data file describes {len(ligands)} of them")
    for ligand in ligands:
        molecule = [a for a in keeping if (a.comp, a.number) == (ligand["chem_comp_id"], ligand["residue_number"])]
        heavy = "".join(f"{element}{count}" for element, count in sorted(Counter(a.element for a in molecule).items()))
        if heavy != ligand["heavy_atoms"]:
            raise Mismatch(f"{ligand['id']}: its heavy atoms are {heavy}, not {ligand['heavy_atoms']}")
        for field, measured in measure(chain, ligand).items():
            stated = ligand[field]
            same = stated == measured if isinstance(measured, str) else abs(stated - measured) <= TOLERANCE
            if not same:
                shown = measured if isinstance(measured, str) else f"{measured:.2f}"
                raise Mismatch(f"{ligand['id']}.{field}: the data file says {stated}, the coordinates say {shown}")
    return keeping


def item_of_entity(lines: list[str], column: str) -> str:
    """A value of the protein's own line in the entry's table of entities. That
    table breaks its rows over several lines, so it is read as one run of values."""
    _, columns, rows = loop(lines, "entity")
    flat = [value for line in rows for value in values(line)]
    row = next(flat[at : at + len(columns)] for at in range(0, len(flat), len(columns)) if flat[at + 1] == "polymer")
    return row[columns.index(column)]


def widest(atoms: list[Atom]) -> float:
    """The largest distance between two of these atoms, in angstroms."""
    points = np.array([a.xyz for a in atoms])
    # A slice at a time, so the table of distances never holds every pair at once.
    return max(float(np.linalg.norm(points[start : start + 512, None] - points[None], axis=2).max()) for start in range(0, len(points), 512))


def check_way_down(way: dict, keeping: list[Atom]) -> None:
    """Hold the way down to the crystal. Its other sizes are figures from
    papers; how wide the enzyme is, is measured here, so it is checked here."""
    stops = [stop for stop in way["stops"] if "enzyme_widest_angstrom" in stop]
    if len(stops) != 1:
        raise Mismatch(f"{len(stops)} stops of the way down give the enzyme's width, not one")
    (stop,) = stops
    measured = widest([a for a in keeping if a.polymer])
    if abs(stop["enzyme_widest_angstrom"] - measured) > TOLERANCE:
        raise Mismatch(f"way_down.{stop['id']}.enzyme_widest_angstrom: the data file says {stop['enzyme_widest_angstrom']}, the coordinates say {measured:.2f}")
    # The figure in nanometres is the file's own figure in ångströms, just held to the coordinates, rounded the way
    # the app's check rounds it (src/journey/validate.ts). Worked out from the coordinates a second time, by a rule
    # of its own, it could ask for one figure where the app asks for another: a width of 69.48 Å written as 69.5.
    in_nm = math.floor(stop["enzyme_widest_angstrom"] + 0.5) / 10
    if stop["enzyme_widest_nm"] != in_nm:
        raise Mismatch(f"way_down.{stop['id']}.enzyme_widest_nm: the data file says {stop['enzyme_widest_nm']}, and its {stop['enzyme_widest_angstrom']} Å are {in_nm} nm")


def render(closeup: dict, sources: dict, header: list[str], keeping: list[Atom]) -> str:
    structure = closeup["structure"]
    names = ", ".join(f"{entry['name'].lower()} ({entry['chem_comp_id']})" for entry in structure["leaves_out"])
    notes = [
        f"Drug Metabolism Atlas: part of PDB entry {closeup['pdb_id']}, cut down for the enzyme close-up.",
        f"Chain {structure['chain']} of the entry's {closeup['chains_in_entry']}, with: {', '.join(structure['keeps'])}.",
        f"Left out: {names}.",
        "Every atom line below is a line of the entry, unchanged.",
        f"Entry: https://doi.org/{closeup['pdb_doi']} (CC0 1.0). {closeup['pdb_title']}.",
        f"Paper: {sources[closeup['src']]['citation']}",
        f"Cut by pipeline/enzyme_closeup.py from {structure['download']}",
        f"(SHA-256 {structure['sha256']}).",
    ]
    return "\n".join(
        [*(f"# {note}" for note in notes), f"data_{closeup['pdb_id']}", f"_entry.id {closeup['pdb_id']}", "#", "loop_", *header, *(a.line for a in keeping), "#", ""]
    )


def unit(vector: np.ndarray) -> np.ndarray:
    return vector / np.linalg.norm(vector)


@dataclass(frozen=True)
class View:
    """Where the camera looks from: the point at the middle of the picture, how
    far back from it the camera stands, and which ways are into the picture,
    up it and across it."""

    middle: np.ndarray
    back: float
    into: np.ndarray
    up: np.ndarray
    across: np.ndarray

    @property
    def radius(self) -> float:
        """The ball around the middle that just fits in the picture."""
        return self.back * math.sin(LENS / 2)

    @property
    def span(self) -> float:
        """How much lies across the picture from top to bottom, at the middle's depth."""
        return 2 * self.back * math.tan(LENS / 2)

    def deep(self, xyz) -> float:
        """How far behind the middle a point lies."""
        return float((np.asarray(xyz) - self.middle) @ self.into)

    def nearer(self, deep: float) -> float:
        """How much larger something that deep is drawn than it would be at the middle."""
        return self.back / (self.back + deep)

    def flat(self, xyz) -> np.ndarray:
        """A point as the picture shows it: how far across and up from the
        middle, in angstroms as they measure at the middle's own depth."""
        offset = np.asarray(xyz) - self.middle
        return np.array([offset @ self.across, offset @ self.up]) * self.nearer(self.deep(xyz))

    def point(self, flat: np.ndarray, deep: float) -> np.ndarray:
        """The point that deep which the picture shows at `flat`."""
        spread = np.asarray(flat) / self.nearer(deep)
        return self.middle + spread[0] * self.across + spread[1] * self.up + deep * self.into

    def holding(self, low: np.ndarray, high: np.ndarray) -> View:
        """The same view moved and stood back so that a box in the picture just fits, with the margin."""
        radius = float((high - low).max()) / 2 + MARGIN
        return replace(self, middle=self.point((low + high) / 2, 0.0), back=radius / math.sin(LENS / 2))


def view(poses: list[Pose], shown: list[Atom], protein: list[Atom]) -> View:
    """The camera looks square on to the plane through the heme iron and the
    middles of the two drug molecules, so that all three are spread across the
    picture, from whichever side has less protein in the way (the pocket is
    buried, so in this entry there is little in it), and with the active-site
    molecule above the heme. It stands back far enough to hold every atom
    shown."""
    iron = np.array(poses[0].iron.xyz)
    middles = [np.mean([a.xyz for a in found.molecule], axis=0) for found in poses]
    points = np.array([a.xyz for a in shown])
    middle = (points.min(axis=0) + points.max(axis=0)) / 2
    reach = float(np.linalg.norm(points - middle, axis=1).max())
    normal = unit(np.cross(middles[0] - iron, middles[1] - iron))
    offsets = np.array([a.xyz for a in protein]) - middle

    def in_the_way(into: np.ndarray) -> int:
        """Protein atoms between a camera looking along `into` and what it looks at."""
        along = offsets @ into
        aside = np.linalg.norm(offsets - np.outer(along, into), axis=1)
        return int(np.sum((along < 0) & (aside < reach)))

    into = min((normal, -normal), key=in_the_way)
    up = middles[0] - iron
    up = unit(up - (up @ into) * into)
    return View(middle=middle, back=(reach + MARGIN) / math.sin(LENS / 2), into=into, up=up, across=np.cross(into, up))


@dataclass(frozen=True)
class Wanted:
    """A word the picture needs: a name, or the measurement."""

    text: str
    colour: str
    size: float
    sides: tuple[str, str]  # of what it names: the two it may stand on
    names: list[tuple[float, float, float]]  # the points it names


@dataclass(frozen=True)
class Word:
    """A word placed in the picture."""

    text: str
    colour: str
    size: float
    side: str  # of what it names: above, below, left or right
    pin: np.ndarray  # the point in the crystal's own coordinates that it hangs from
    low: np.ndarray  # the box its capitals fill in the picture, corner to corner
    high: np.ndarray


# Which part of a word is held to its point: a word above something is held by the middle of its foot.
HELD = {"above": "bottom-center", "below": "top-center", "right": "middle-left", "left": "middle-right"}


def outside(low: np.ndarray, high: np.ndarray, others: np.ndarray) -> np.ndarray:
    """How far each point is from a box. Nought for a point inside it."""
    return np.linalg.norm(np.maximum(0, np.maximum(low - others, others - high)), axis=1)


def words(seen: View, wanted: list[Wanted], drawn: list[tuple[float, float, float]]) -> list[Word]:
    """Put each word beside what it names, on whichever of its two sides leaves
    it further from everything else drawn and from the words already placed.

    A word stands by the atom at that edge of what it names and is pinned as
    deep in the picture as that atom is, so the two are drawn at one scale and
    the gap between them is the gap asked for."""
    flat = {point: seen.flat(point) for point in drawn}
    placed: list[Word] = []
    for want in wanted:
        own = np.array([seen.flat(point) for point in want.names])
        rest = [at for point, at in flat.items() if point not in want.names]
        rest += [corner for word in placed for corner in (word.low, word.high, [word.low[0], word.high[1]], [word.high[0], word.low[1]])]
        low, high = own.min(axis=0), own.max(axis=0)

        def stood(side: str) -> Word:
            upright = side in ("above", "below")
            edge = {"above": own[:, 1].argmax(), "below": own[:, 1].argmin(), "right": own[:, 0].argmax(), "left": own[:, 0].argmin()}[side]
            deep = seen.deep(want.names[edge])
            scale = want.size * seen.nearer(deep)
            wide, tall = LETTER * scale * len(want.text), TALL * scale
            if upright:
                left = (low[0] + high[0] - wide) / 2
                foot = high[1] + GAP if side == "above" else low[1] - GAP - tall
                pin = [left + wide / 2, foot - AIR[side] * scale if side == "above" else foot + tall + AIR[side] * scale]
            else:
                left = high[0] + GAP if side == "right" else low[0] - GAP - wide
                foot = (low[1] + high[1] - tall) / 2
                pin = [left if side == "right" else left + wide, foot + tall / 2]
            corner = np.array([left, foot])
            return Word(want.text, want.colour, want.size, side, seen.point(pin, deep), corner, corner + [wide, tall])

        def room(word: Word) -> float:
            return float(outside(word.low, word.high, np.array(rest)).min()) if rest else math.inf

        placed.append(max((stood(side) for side in want.sides), key=room))
    return placed


def framed(seen: View, wanted: list[Wanted], drawn: list[tuple[float, float, float]]) -> tuple[View, list[Word]]:
    """The view that holds everything drawn and its words, and the words as
    placed for that view. Moving the camera to make room for the words shifts
    them a little, so this is done until it settles."""
    for _ in range(20):
        named = words(seen, wanted, drawn)
        flat = np.array([*(seen.flat(point) for point in drawn), *(corner for word in named for corner in (word.low, word.high))])
        fitted = seen.holding(flat.min(axis=0), flat.max(axis=0))
        if np.allclose(fitted.middle, seen.middle, atol=1e-4) and math.isclose(fitted.back, seen.back, abs_tol=1e-4):
            return seen, named
        seen = fitted
    raise Mismatch("the view and its words did not settle")


def node(kind: str, params: dict | None = None, children: list[dict] | None = None) -> dict:
    """One node of a MolViewSpec tree."""
    made: dict = {"kind": kind}
    if params is not None:
        made["params"] = params
    if children:
        made["children"] = children
    return made


def rounded(vector) -> list[float]:
    return [round(float(x), 3) for x in vector]


def sticks(selector: dict, colour: str) -> dict:
    """Some atoms drawn as balls and sticks in one colour."""
    return node("component", {"selector": selector}, [node("representation", {"type": "ball_and_stick"}, [node("color", {"color": colour})])])


@dataclass(frozen=True)
class Picture:
    """What the close-up draws besides the protein, and how it is seen."""

    poses: list[Pose]
    heme: list[Atom]
    shown: list[Atom]  # every atom drawn as a ball: the heme, the drug molecules, the residues they pair with
    line: tuple[Atom, Atom]  # the dashed line's two ends
    seen: View
    words: list[Word]


def picture(closeup: dict, keeping: list[Atom]) -> Picture:
    def places(atoms: list[Atom]) -> list[tuple[float, float, float]]:
        return [a.xyz for a in atoms]

    ligands = closeup["ligands"]
    poses = [pose(keeping, ligand) for ligand in ligands]
    heme = [a for a in keeping if a.comp == "HEM"]
    # The dashed line: from the sulfur CYP2D6 oxidises, on the molecule the caption is about, to the iron.
    line = (poses[0].oxidised, poses[0].iron)
    ends = np.array(places(line))
    along = [tuple(float(x) for x in ends[0] + (ends[1] - ends[0]) * step) for step in np.linspace(0, 1, 15)]
    wanted = [
        Wanted(f"{apart(*line):.1f} Å", LOOK["line"], TEXT["figure"], ("right", "left"), [along[len(along) // 2]]),
        Wanted(closeup["scene"]["heme_label"], LOOK["heme"], TEXT["name"], ("below", "above"), places(heme)),
        *(Wanted(ligand["label"], LOOK["drug"], TEXT["name"], ("above", "below"), places(found.molecule)) for found, ligand in zip(poses, ligands, strict=True)),
        *(Wanted(ligand["paired_with"], LOOK["partner"], TEXT["residue"], ("above", "below"), places(found.partner)) for found, ligand in zip(poses, ligands, strict=True)),
    ]
    shown = [*heme, *(a for found in poses for a in (*found.molecule, *found.partner))]
    seen, named = framed(view(poses, shown, [a for a in keeping if a.polymer]), wanted, [*places(shown), *along])
    return Picture(poses, heme, shown, line, seen, named)


def scene(closeup: dict, keeping: list[Atom]) -> dict:
    """The close-up as a MolViewSpec scene."""
    chain = closeup["structure"]["chain"]
    drawn = picture(closeup, keeping)
    seen = drawn.seen
    # The way down arrives at this view from a wider one, so the app has to know how wide this one is.
    if abs(closeup["scene"]["span_angstrom"] - seen.span) > TOLERANCE:
        raise Mismatch(f"enzyme_closeup.scene.span_angstrom: the data file says {closeup['scene']['span_angstrom']}, the scene's camera takes in {seen.span:.2f}")

    def residue(atom: Atom) -> dict:
        return {"auth_asym_id": chain, "auth_seq_id": atom.number, "label_comp_id": atom.comp}

    def one(atom: Atom) -> dict:
        return {**residue(atom), "label_atom_id": atom.name}

    def written(word: Word) -> dict:
        label = {"kind": "label", "position": rounded(word.pin), "text": word.text, "label_size": word.size, "label_color": word.colour}
        return node("primitives", {"label_attachment": HELD[word.side]}, [node("primitive", label)])

    start, end = drawn.line
    parts = [
        node(
            "component",
            {"selector": "protein"},
            [node("representation", {"type": "cartoon"}, [node("color", {"color": LOOK["protein"]}), node("opacity", {"opacity": PROTEIN_OPACITY})])],
        ),
        sticks(residue(drawn.heme[0]), LOOK["heme"]),
        *(sticks(residue(found.molecule[0]), LOOK["drug"]) for found in drawn.poses),
        *(sticks(residue(found.partner[0]), LOOK["partner"]) for found in drawn.poses),
        node("primitives", {"color": LOOK["line"]}, [node("primitive", {"kind": "tube", "start": one(start), "end": one(end), **LINE})]),
        *(written(word) for word in drawn.words),
    ]
    file = closeup["structure"]["url"].rsplit("/", 1)[1]
    camera = {
        "target": rounded(seen.middle),
        # MolViewSpec's camera stands twice the view's radius from its target, whatever lens the viewer then uses.
        "position": rounded(seen.middle - seen.into * 2 * seen.radius),
        "up": rounded(seen.up),
    }
    return {
        "root": node(
            "root",
            children=[
                node("canvas", {"background_color": LOOK["background"]}),
                node("camera", camera),
                node("download", {"url": file}, [node("parse", {"format": "mmcif"}, [node("structure", {"type": "model"}, parts)])]),
            ],
        ),
        "metadata": {
            "title": f"{closeup['enzyme']} with {closeup['ligand'].lower()} (PDB {closeup['pdb_id']}, chain {chain})",
            "description": f"{closeup['honesty_label']} {closeup['caption']}",
            "description_format": "plaintext",
            "version": "1",
            "timestamp": f"{closeup['checked']}T00:00:00Z",
        },
    }


def load() -> dict:
    return json.loads(DRUG.read_text(encoding="utf-8"))


def entry_lines(structure: dict) -> list[str]:
    """The entry as RCSB's snapshot holds it, downloaded once and checked against its SHA-256."""
    name = structure["download"].rsplit("/", 1)[1]
    cached = pinned.fetch_url(structure["download"], pinned.CACHE / "pdb" / name, structure["sha256"])
    return gzip.decompress(cached.read_bytes()).decode("utf-8").splitlines()


def build(drug: dict | None = None) -> list[Path]:
    """Write the atoms and the scene. Returns the two files."""
    drug = drug or load()
    closeup = drug["enzyme_closeup"]
    lines = entry_lines(closeup["structure"])
    if lines[0].strip() != f"data_{closeup['pdb_id']}":
        raise Mismatch(f"the file is {lines[0].strip()}, not entry {closeup['pdb_id']}")
    header, atoms = atoms_of(lines)
    keeping = check(closeup, lines, atoms)
    check_way_down(drug["way_down"], keeping)
    atoms_file = PUBLIC / closeup["structure"]["url"].lstrip("/")
    atoms_file.write_text(render(closeup, drug["sources"], header, keeping), encoding="utf-8", newline="\n")
    scene_file = PUBLIC / closeup["scene"]["url"].lstrip("/")
    scene_file.write_text(json.dumps(scene(closeup, keeping), indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    return [atoms_file, scene_file]


if __name__ == "__main__":
    try:
        written = build()
    except Mismatch as problem:
        sys.exit(f"enzyme_closeup: {problem}")
    for file in written:
        print(f"wrote {file.relative_to(HERE.parent)} ({file.stat().st_size / 1000:.0f} kB)")
