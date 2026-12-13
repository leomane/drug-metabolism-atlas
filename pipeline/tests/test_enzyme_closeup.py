"""Step 3, task 1: the structure the close-up loads is one chain of PDB entry
3TBG, and what the data file says about it is what the entry holds."""

from __future__ import annotations

import copy
import dataclasses
import io
import re

import pytest

import enzyme_closeup
import pinned

DRUG = enzyme_closeup.load()
CLOSEUP = DRUG["enzyme_closeup"]
OUT = enzyme_closeup.PUBLIC / CLOSEUP["structure"]["url"].lstrip("/")
SCENE = enzyme_closeup.PUBLIC / CLOSEUP["scene"]["url"].lstrip("/")


@pytest.fixture(scope="module")
def entry():
    # Downloads the entry (0.4 MB) on the first run, then reads the cache.
    lines = enzyme_closeup.entry_lines(CLOSEUP["structure"])
    return lines, enzyme_closeup.atoms_of(lines)[1]


def changed(path: str, value) -> dict:
    """The close-up as the data file has it, with one value changed. A path is
    dotted, and a number in it is a place in a list."""
    closeup = copy.deepcopy(CLOSEUP)
    *parents, last = (int(key) if key.isdigit() else key for key in path.split("."))
    node = closeup
    for key in parents:
        node = node[key]
    node[last] = value
    return closeup


def test_the_files_in_the_repo_are_what_the_script_writes(tmp_path, monkeypatch):
    # Built afresh somewhere else, so a build that wrote nothing could not pass for one that wrote the same.
    (tmp_path / OUT.parent.name).mkdir()
    monkeypatch.setattr(enzyme_closeup, "PUBLIC", tmp_path)
    written = enzyme_closeup.build()
    assert [file.relative_to(tmp_path) for file in written] == [file.relative_to(OUT.parent.parent) for file in (OUT, SCENE)]
    for fresh, ours in zip(written, (OUT, SCENE), strict=True):
        assert fresh.read_bytes() == ours.read_bytes(), f"{ours.name} is out of step with enzyme_closeup.py; run it again"


def test_it_holds_one_chain_its_heme_and_both_drug_molecules_and_nothing_else(entry):
    _, written = enzyme_closeup.atoms_of(OUT.read_text(encoding="utf-8").splitlines())
    assert {atom.chain for atom in written} == {"A"}
    bound = {(atom.comp, atom.number) for atom in written if not atom.polymer}
    assert bound == {("HEM", 800), ("RTZ", 1), ("RTZ", 2)}
    # Each thioridazine is whole (25 atoms that are not hydrogen), and so is the heme (43).
    assert [sum((a.comp, a.number) == molecule for a in written) for molecule in sorted(bound)] == [43, 25, 25]
    # The protein is all there: every atom the entry gives chain A's own residues.
    in_entry = [atom for atom in entry[1] if atom.chain == "A" and atom.polymer]
    assert [atom.line for atom in written if atom.polymer] == [atom.line for atom in in_entry]
    assert len(in_entry) == 3690


def test_no_atom_is_moved_or_renamed(entry):
    lines, _ = entry
    in_entry = set(lines)
    _, written = enzyme_closeup.atoms_of(OUT.read_text(encoding="utf-8").splitlines())
    assert all(atom.line in in_entry for atom in written)


def test_the_file_says_where_it_came_from():
    text = OUT.read_text(encoding="utf-8")
    comments = "\n".join(line for line in text.splitlines() if line.startswith("#"))
    for needed in ("3TBG", "10.2210/pdb3tbg/pdb", "CC0 1.0", "10.1074/jbc.M114.627661", CLOSEUP["structure"]["sha256"]):
        assert needed in comments
    # Left-out components are named, so nobody takes the file for the whole entry.
    for left in CLOSEUP["structure"]["leaves_out"]:
        assert f"({left['chem_comp_id']})" in comments


def test_the_folder_licence_covers_the_structure_and_says_what_was_cut():
    licence = (OUT.parent / "LICENSE").read_text(encoding="utf-8")
    for needed in (OUT.name, "CC0 1.0", CLOSEUP["pdb_doi"], f"chain {CLOSEUP['structure']['chain']}"):
        assert needed in licence
    # The scene is the atlas's own, under the folder's licence for its own work, and the file says which is which.
    assert f"{SCENE.name} is the atlas's own work and, like the drawings, is CC BY\n4.0." in licence
    # Whatever the data file leaves out, the licence says is left out.
    for left in CLOSEUP["structure"]["leaves_out"]:
        assert left["name"].lower() in licence, f"the LICENSE does not say that {left['name'].lower()} is left out"


@pytest.mark.parametrize(
    ("path", "value", "complaint"),
    [
        # What the data file said before it was checked against the entry.
        ("pdb_title", "Human cytochrome P450 2D6 with thioridazine", "title"),
        ("ligands.0.oxidised_sulfur_to_iron_angstrom", 7.0, r"oxidised_sulfur_to_iron_angstrom.*13\.81"),
        ("resolution_angstrom", 2.2, "resolution"),
        ("method", "Electron microscopy", "method"),
        ("chains_in_entry", 1, "chains"),
        ("pdb_doi", "10.2210/pdb4wnw/pdb", "DOI"),
        ("protein_residues", "UNP residues 1-497", "protein"),
        ("uniprot", "P08684", "UniProt"),
        # A tenth of an angstrom out is out.
        ("ligands.0.paired_with_angstrom", 2.7, r"paired_with_angstrom.*2\.58"),
        ("ligands.1.nearest_atom_to_iron_angstrom", 11.7, r"nearest_atom_to_iron_angstrom.*11\.76"),
        ("ligands.0.nearest_atom_to_iron", "methylthio sulfur", "ring sulfur"),
        ("ligands.1.paired_with", "Asp-301", "paired_with_angstrom"),
        ("ligands.0.paired_with", "Asp-999", "no Asp-999"),
        ("ligands.0.heavy_atoms", "C21N2S", "C21N2S2"),
        ("ligands.1.residue_number", 3, "describes"),
        # Something from the crystal that the file neither keeps nor says it leaves out.
        ("structure.leaves_out.2.chem_comp_id", "MG", r"binds .*'ZN'"),
        ("structure.keeps", ["HEM", "RTZ", "GOL"], "leaves out"),
        ("structure.keeps", ["HEM"], "binds"),
        ("structure.leaves_out.1.in_the_mix_as", "ammonium sulfate", "crystallisation mix"),
    ],
)
def test_the_build_stops_when_the_data_file_and_the_crystal_disagree(entry, path, value, complaint):
    with pytest.raises(enzyme_closeup.Mismatch, match=complaint):
        enzyme_closeup.check(changed(path, value), *entry)


def test_leaving_a_drug_molecule_out_of_the_description_stops_the_build(entry):
    # The draft said to show one thioridazine. The chain holds two.
    one = copy.deepcopy(CLOSEUP)
    del one["ligands"][1]
    with pytest.raises(enzyme_closeup.Mismatch, match="describes 1 of them"):
        enzyme_closeup.check(one, *entry)


def test_an_atom_drawn_in_two_places_stops_the_build(entry):
    # 3TBG gives every kept atom one position. An entry that gave two would make the close-up choose.
    lines, atoms = entry
    at = next(index for index, atom in enumerate(atoms) if atom.chain == "A" and atom.comp == "RTZ")
    twice = [*atoms[:at], dataclasses.replace(atoms[at], alt="A"), *atoms[at + 1 :]]
    with pytest.raises(enzyme_closeup.Mismatch, match="more than one position"):
        enzyme_closeup.check(CLOSEUP, lines, twice)


def test_a_chain_without_its_heme_iron_stops_the_build(entry):
    lines, atoms = entry
    no_iron = [atom for atom in atoms if not (atom.chain == "A" and atom.element == "FE")]
    with pytest.raises(enzyme_closeup.Mismatch, match="0 heme irons"):
        enzyme_closeup.check(CLOSEUP, lines, no_iron)


def test_a_changed_download_is_refused(tmp_path, monkeypatch):
    monkeypatch.setattr(pinned, "CACHE", tmp_path)
    monkeypatch.setattr(pinned.urllib.request, "urlopen", lambda url, timeout: io.BytesIO(b"changed upstream"))
    with pytest.raises(RuntimeError, match="SHA-256"):
        enzyme_closeup.entry_lines(CLOSEUP["structure"])
    assert not any(path.is_file() for path in tmp_path.rglob("*"))


def test_the_caption_gives_the_distance_that_was_measured():
    # One figure on screen, and it is the active-site molecule's, rounded.
    in_the_active_site = CLOSEUP["ligands"][0]
    assert in_the_active_site["id"] == "in_the_active_site"
    figures = re.findall(r"([\d.]+) Å", CLOSEUP["caption"])
    assert figures == [str(round(in_the_active_site["oxidised_sulfur_to_iron_angstrom"]))]


def test_the_oxidised_sulfur_is_found_from_the_bonds_not_from_a_name(entry):
    _, atoms = entry
    for ligand in CLOSEUP["ligands"]:
        molecule = [a for a in atoms if a.chain == "A" and (a.comp, a.number) == ("RTZ", ligand["residue_number"])]
        sulfurs = [a for a in molecule if a.element == "S"]
        assert len(sulfurs) == 2
        bonds = enzyme_closeup.bonded(molecule)
        oxidised = enzyme_closeup.methyl_bearing(molecule, "S")
        ring = next(a for a in sulfurs if a is not oxidised)
        # The methylthio sulfur holds a methyl carbon and a ring carbon; the ring sulfur two ring carbons.
        assert sorted(len(bonds[n.name]) for n in bonds[oxidised.name]) == [1, 3]
        assert sorted(len(bonds[n.name]) for n in bonds[ring.name]) == [3, 3]


def test_a_measurement_does_not_depend_on_the_order_the_entry_lists_atoms_in(entry):
    chain = [atom for atom in entry[1] if atom.chain == "A"]
    for ligand in CLOSEUP["ligands"]:
        assert enzyme_closeup.measure(chain[::-1], ligand) == enzyme_closeup.measure(chain, ligand)


@pytest.mark.parametrize(
    ("line", "expected"),
    [
        ("ATOM 1 N N . GLY A 1 9 ? 37.631", ["ATOM", "1", "N", "N", ".", "GLY", "A", "1", "9", "?", "37.631"]),
        ("  'X-RAY DIFFRACTION'  ", ["X-RAY DIFFRACTION"]),
        # An atom named O5' is written in double quotes; a quote inside a value does not end it.
        ('HETATM 7 O "O5\'" . A', ["HETATM", "7", "O", "O5'", ".", "A"]),
        ("1 'a 5'-end label' 2", ["1", "a 5'-end label", "2"]),
        ("", []),
    ],
)
def test_one_line_of_a_table_is_split_the_way_mmcif_writes_it(line, expected):
    assert enzyme_closeup.values(line) == expected
