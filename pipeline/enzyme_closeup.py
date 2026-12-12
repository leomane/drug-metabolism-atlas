"""
Cuts a PDB entry down to what the enzyme close-up shows, and checks what the
close-up says about it against the entry itself.

Run:    uv run python enzyme_closeup.py
Reads:  ../data/codeine.json (its `enzyme_closeup`)
        the entry's mmCIF file, from RCSB's frozen snapshot of the PDB archive,
        pinned by SHA-256 and cached in .cache/
Writes: ../public/structures/cyp2d6-3tbg.cif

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
"""

from __future__ import annotations

import gzip
import json
import math
import re
import sys
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

import pinned

HERE = Path(__file__).parent
DRUG = HERE.parent / "data" / "codeine.json"
PUBLIC = HERE.parent / "public"

# Two atoms of a drug molecule closer than this are bonded (C-S is 1.8 A).
BOND = 1.95
# A figure in the data file is given to one decimal place, so it may differ
# from the measurement by half of that.
TOLERANCE = 0.05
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


def measure(chain: list[Atom], ligand: dict) -> dict[str, float | str]:
    """What the data file states about one drug molecule, measured from the coordinates."""
    molecule = [a for a in chain if a.comp == ligand["chem_comp_id"] and a.number == ligand["residue_number"]]
    irons = [a for a in chain if a.comp == "HEM" and a.element == "FE"]
    if len(irons) != 1:
        raise Mismatch(f"chain {chain[0].chain} has {len(irons)} heme irons, not one")
    iron = irons[0]
    oxidised = methyl_bearing(molecule, "S")
    nearest = min(molecule, key=lambda atom: apart(atom, iron))
    kind, number = ligand["paired_with"].split("-")
    oxygens = [a for a in chain if a.comp == RESIDUE[kind] and a.number == int(number) and a.name in ACID_OXYGENS[RESIDUE[kind]]]
    if not oxygens:
        raise Mismatch(f"chain {chain[0].chain} has no {ligand['paired_with']}")
    nitrogen = methyl_bearing(molecule, "N")
    if nearest.element != "S":
        named = nearest.element
    else:
        named = "methylthio sulfur" if nearest is oxidised else "ring sulfur"
    return {
        "nearest_atom_to_iron": named,
        "nearest_atom_to_iron_angstrom": apart(nearest, iron),
        "oxidised_sulfur_to_iron_angstrom": apart(oxidised, iron),
        "paired_with_angstrom": min(apart(nitrogen, oxygen) for oxygen in oxygens),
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


def load() -> dict:
    return json.loads(DRUG.read_text(encoding="utf-8"))


def entry_lines(structure: dict) -> list[str]:
    """The entry as RCSB's snapshot holds it, downloaded once and checked against its SHA-256."""
    name = structure["download"].rsplit("/", 1)[1]
    cached = pinned.fetch_url(structure["download"], pinned.CACHE / "pdb" / name, structure["sha256"])
    return gzip.decompress(cached.read_bytes()).decode("utf-8").splitlines()


def build(drug: dict | None = None) -> Path:
    drug = drug or load()
    closeup = drug["enzyme_closeup"]
    lines = entry_lines(closeup["structure"])
    if lines[0].strip() != f"data_{closeup['pdb_id']}":
        raise Mismatch(f"the file is {lines[0].strip()}, not entry {closeup['pdb_id']}")
    header, atoms = atoms_of(lines)
    keeping = check(closeup, lines, atoms)
    output = PUBLIC / re.sub(r"^/", "", closeup["structure"]["url"])
    output.write_text(render(closeup, drug["sources"], header, keeping), encoding="utf-8", newline="\n")
    return output


if __name__ == "__main__":
    try:
        written = build()
    except Mismatch as problem:
        sys.exit(f"enzyme_closeup: {problem}")
    print(f"wrote {written.relative_to(HERE.parent)} ({written.stat().st_size / 1000:.0f} kB)")
