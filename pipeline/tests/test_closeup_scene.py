"""Step 3, task 2: the scene the close-up loads draws what the data file
describes, looks at it from where the script says, and keeps its words clear
of the atoms and of one another."""

from __future__ import annotations

import json
import math
import re

import numpy as np
import pytest

import enzyme_closeup as ec

CLOSEUP = ec.load()["enzyme_closeup"]
ATOMS = ec.PUBLIC / CLOSEUP["structure"]["url"].lstrip("/")
SCENE = ec.PUBLIC / CLOSEUP["scene"]["url"].lstrip("/")
STYLES = ec.HERE.parent / "src" / "index.css"
FIGURE = f"{CLOSEUP['ligands'][0]['oxidised_sulfur_to_iron_angstrom']:.1f} Å"


@pytest.fixture(scope="module")
def cut():
    """The atoms of the file the scene loads."""
    return ec.atoms_of(ATOMS.read_text(encoding="utf-8").splitlines())[1]


@pytest.fixture(scope="module")
def drawn(cut):
    return ec.picture(CLOSEUP, cut)


@pytest.fixture(scope="module")
def tree():
    return json.loads(SCENE.read_text(encoding="utf-8"))


def every(tree: dict, kind: str) -> list[dict]:
    """The parameters of each node of one kind, in the order the file has them."""

    def walk(node: dict):
        if node["kind"] == kind:
            yield node.get("params", {})
        for child in node.get("children", []):
            yield from walk(child)

    return list(walk(tree["root"]))


def picked(cut: list[ec.Atom], selector: dict) -> list[ec.Atom]:
    """The atoms of the cut file that a selector in the scene picks out."""
    assert selector["auth_asym_id"] == CLOSEUP["structure"]["chain"]
    return [
        a
        for a in cut
        if (a.number, a.comp) == (selector["auth_seq_id"], selector["label_comp_id"]) and selector.get("label_atom_id", a.name) == a.name
    ]


def labels(tree: dict) -> list[dict]:
    return [p for p in every(tree, "primitive") if p["kind"] == "label"]


def drawn_as(tree: dict) -> list[tuple]:
    """Each component of the scene: what it selects, how it is drawn, and in which colour."""

    def walk(node: dict):
        if node["kind"] == "component":
            (shape,) = node["children"]
            (colour,) = [child["params"]["color"] for child in shape["children"] if child["kind"] == "color"]
            yield node["params"]["selector"], shape["params"]["type"], colour
        for child in node.get("children", []):
            yield from walk(child)

    return list(walk(tree["root"]))


def boxes_apart(a: ec.Word, b: ec.Word) -> float:
    return float(np.linalg.norm(np.maximum(0, np.maximum(a.low - b.high, b.low - a.high))))


def test_the_scene_loads_the_cut_file_from_beside_itself(tree):
    assert [p["url"] for p in every(tree, "download")] == [ATOMS.name]
    assert SCENE.parent == ATOMS.parent
    assert [p["format"] for p in every(tree, "parse")] == ["mmcif"]


def test_it_draws_the_protein_the_heme_both_drug_molecules_and_the_residues_they_pair_with(tree, cut):
    selectors = [p["selector"] for p in every(tree, "component")]
    assert selectors[0] == "protein"
    found = [picked(cut, selector) for selector in selectors[1:]]
    assert all(found), "a selector in the scene picks no atom of the cut file"
    ligands = CLOSEUP["ligands"]
    expected = [("HEM", 800), *((x["chem_comp_id"], x["residue_number"]) for x in ligands), ("ASP", 301), ("GLU", 222)]
    assert [(atoms[0].comp, atoms[0].number) for atoms in found] == expected
    assert [x["paired_with"] for x in ligands] == ["Asp-301", "Glu-222"]


def test_the_dashed_line_runs_between_the_two_atoms_the_caption_measures(tree, cut):
    (line,) = [p for p in every(tree, "primitive") if p["kind"] == "tube"]
    (start,), (end,) = picked(cut, line["start"]), picked(cut, line["end"])
    assert (start.comp, start.number, start.element) == ("RTZ", CLOSEUP["ligands"][0]["residue_number"], "S")
    assert (end.comp, end.element) == ("HEM", "FE")
    stated = CLOSEUP["ligands"][0]["oxidised_sulfur_to_iron_angstrom"]
    assert ec.apart(start, end) == pytest.approx(stated, abs=ec.TOLERANCE)
    # Dashed and thinner than a bond, so it reads as a measurement and not as part of a molecule.
    assert 0 < line["dash_length"] < 1 and 0 < line["radius"] < 0.1
    # The number beside the line is that figure, and it is the one the caption rounds.
    assert FIGURE in [label["text"] for label in labels(tree)]
    assert f"about {round(stated)} Å" in CLOSEUP["caption"]


def test_the_scene_names_what_the_data_file_names_and_nothing_else(tree):
    ligands = CLOSEUP["ligands"]
    expected = [FIGURE, CLOSEUP["scene"]["heme_label"], *(x["label"] for x in ligands), *(x["paired_with"] for x in ligands)]
    assert [label["text"] for label in labels(tree)] == expected
    # Nothing is named a second way: no label hangs off a component, and nothing shows on hover.
    assert every(tree, "label") == [] and every(tree, "tooltip") == []


def test_the_scene_says_which_drug_this_is_wherever_it_is_opened(tree):
    described = tree["metadata"]["description"]
    assert CLOSEUP["honesty_label"] in described and CLOSEUP["caption"] in described
    assert CLOSEUP["pdb_id"] in tree["metadata"]["title"]


def test_every_colour_is_one_of_the_pages(tree):
    page = dict(re.findall(r"--([a-z-]+):\s*(#[0-9a-f]{6});", STYLES.read_text(encoding="utf-8")))
    assert ec.LOOK == {
        "background": page["bg"],
        "protein": page["gold"],
        "heme": page["teal"],
        "drug": page["lavender"],
        "partner": page["ink"],
        "line": page["ink"],
    }
    # The protein is a ribbon in gold; the heme, the drug and the residues are balls and sticks in teal, lavender and ink.
    assert [(how, colour) for _, how, colour in drawn_as(tree)] == [
        ("cartoon", page["gold"]),
        ("ball_and_stick", page["teal"]),
        ("ball_and_stick", page["lavender"]),
        ("ball_and_stick", page["lavender"]),
        ("ball_and_stick", page["ink"]),
        ("ball_and_stick", page["ink"]),
    ]
    assert [selector if selector == "protein" else selector["label_comp_id"] for selector, _, _ in drawn_as(tree)] == ["protein", "HEM", "RTZ", "RTZ", "ASP", "GLU"]
    used = {v for kind in ("canvas", "color", "primitives", "primitive") for p in every(tree, kind) for k, v in p.items() if "color" in k}
    assert used == set(ec.LOOK.values())
    assert every(tree, "canvas") == [{"background_color": page["bg"]}]
    # The drug's two names wear the drug's colour, and the heme's name the heme's.
    worn = {label["text"]: label["label_color"] for label in labels(tree)}
    assert [worn[x["label"]] for x in CLOSEUP["ligands"]] == [page["lavender"]] * 2
    assert worn[CLOSEUP["scene"]["heme_label"]] == page["teal"]
    # The protein is see-through, or the pocket could not be seen inside it.
    assert every(tree, "opacity") == [{"opacity": ec.PROTEIN_OPACITY}] and 0 < ec.PROTEIN_OPACITY < 0.5


def test_the_camera_looks_square_on_from_the_clearer_side_with_the_drug_above_the_heme(drawn, cut):
    seen, poses = drawn.seen, drawn.poses
    middles = [np.mean([a.xyz for a in found.molecule], axis=0) for found in poses]
    iron = poses[0].iron.xyz
    # Square on: the iron and the middles of the two molecules are equally deep.
    assert np.ptp([seen.deep(iron), *(seen.deep(m) for m in middles)]) < 1e-9
    assert seen.flat(middles[0])[1] > seen.flat(iron)[1] + 5
    # Upright: the first molecule is straight above the iron.
    assert seen.flat(middles[0])[0] == pytest.approx(seen.flat(iron)[0], abs=1e-9)
    for a, b in ((seen.into, seen.up), (seen.into, seen.across), (seen.up, seen.across)):
        assert a @ b == pytest.approx(0, abs=1e-12)
    assert np.cross(seen.into, seen.up) == pytest.approx(seen.across)

    # The clearer side: fewer of the protein's atoms stand between the camera and
    # what is drawn, counted in the column as wide as what is drawn. The pocket
    # is buried, so the two sides differ by little (594 atoms against 633).
    points = np.array([a.xyz for a in drawn.shown])
    middle = (points.min(axis=0) + points.max(axis=0)) / 2
    reach = np.linalg.norm(points - middle, axis=1).max()

    def in_front(into: np.ndarray) -> int:
        offsets = np.array([a.xyz for a in cut if a.polymer]) - middle
        along = offsets @ into
        aside = np.linalg.norm(offsets - np.outer(along, into), axis=1)
        return int(np.sum((along < 0) & (aside < reach)))

    assert (in_front(seen.into), in_front(-seen.into)) == (594, 633)


def test_the_view_holds_every_atom_drawn_and_every_word_and_is_no_wider_than_that_needs(drawn):
    seen = drawn.seen
    flat = np.array([*(seen.flat(a.xyz) for a in drawn.shown), *(corner for word in drawn.words for corner in (word.low, word.high))])
    low, high = flat.min(axis=0), flat.max(axis=0)
    room = seen.radius - ec.MARGIN
    # Centred, and the longer side of what is drawn just fills the radius less its margin.
    assert (low + high) / 2 == pytest.approx([0, 0], abs=1e-3)
    assert max(high - low) / 2 == pytest.approx(room, abs=1e-3)
    assert np.abs(flat).max() <= room + 1e-3
    # A ball of that radius fits the lens: the picture is at least that tall at the middle's depth.
    assert seen.back * math.tan(ec.LENS / 2) > seen.radius
    assert seen.back * math.sin(ec.LENS / 2) == pytest.approx(seen.radius)


def test_the_camera_in_the_file_is_that_view(drawn, tree):
    (camera,) = every(tree, "camera")
    seen = drawn.seen
    target, position = np.array(camera["target"]), np.array(camera["position"])
    assert target == pytest.approx(seen.middle, abs=1e-3)
    # MolViewSpec's convention: the camera stands two radii back.
    assert np.linalg.norm(position - target) == pytest.approx(2 * seen.radius, abs=2e-3)
    assert (target - position) / np.linalg.norm(target - position) == pytest.approx(seen.into, abs=1e-3)
    assert camera["up"] == pytest.approx(seen.up, abs=1e-3)


def test_no_word_lies_over_an_atom_or_over_another_word(drawn):
    seen = drawn.seen
    atoms = np.array([seen.flat(a.xyz) for a in drawn.shown])
    for word in drawn.words:
        # A ball is drawn under half an angstrom across its middle; every word is clear of every one.
        assert ec.outside(word.low, word.high, atoms).min() > 0.6, word.text
    for i, a in enumerate(drawn.words):
        for b in drawn.words[i + 1 :]:
            assert boxes_apart(a, b) > 0.5, f"{a.text} and {b.text}"
    # The measurement stands beside the line, not on it, and no name lies across it.
    figure = drawn.words[0]
    ends = np.array([seen.flat(a.xyz) for a in drawn.line])
    along = np.array([ends[0] + (ends[1] - ends[0]) * t for t in np.linspace(0, 1, 50)])
    for word in drawn.words[1:]:
        assert ec.outside(word.low, word.high, along).min() > 0.5, word.text
    assert figure.text == FIGURE and figure.side in ("left", "right")
    assert ec.outside(figure.low, figure.high, along).min() == pytest.approx(ec.GAP, abs=0.05)
    # Level with the middle of the line, which is where a reader looks for a length.
    halfway = seen.flat(np.mean([a.xyz for a in drawn.line], axis=0))
    assert (figure.low[1] + figure.high[1]) / 2 == pytest.approx(halfway[1], abs=0.01)


def test_each_word_in_the_file_hangs_where_the_layout_put_it(drawn, tree):
    groups = [p for p in every(tree, "primitives") if "label_attachment" in p]
    assert len(groups) == len(labels(tree)) == len(drawn.words) == 6
    for word, group, label in zip(drawn.words, groups, labels(tree), strict=True):
        assert (label["text"], label["label_size"], label["label_color"]) == (word.text, word.size, word.colour)
        assert group["label_attachment"] == ec.HELD[word.side]
        assert label["position"] == pytest.approx(word.pin, abs=1e-3)
    # Names are larger than the residues and the figure, and all are sizes the layout knows.
    assert {word.size for word in drawn.words} == {ec.TEXT["name"], ec.TEXT["residue"]}
    assert ec.TEXT["name"] > ec.TEXT["residue"] == ec.TEXT["figure"]


# The layout itself, on arrangements small enough to work out by hand. The
# camera looks along z from 40 back, with y up the picture.
PLAIN = ec.View(middle=np.zeros(3), back=40.0, into=np.array([0.0, 0, 1]), up=np.array([0.0, 1, 0]), across=np.array([1.0, 0, 0]))
MOLECULE = [(-2.0, 0.0, 0.0), (2.0, 1.0, 0.0), (0.0, -1.0, 0.0)]


def want(sides=("above", "below"), names=MOLECULE, text="Four", size=2.0) -> ec.Wanted:
    return ec.Wanted(text, "#ffffff", size, sides, list(names))


def test_a_word_is_held_by_the_edge_that_faces_what_it_names():
    # A word above its molecule is held by the middle of its foot, one to the right of a point by the middle of its left end.
    assert ec.HELD == {"above": "bottom-center", "below": "top-center", "right": "middle-left", "left": "middle-right"}


def test_a_word_goes_on_the_first_side_asked_for_when_both_are_clear():
    (word,) = ec.words(PLAIN, [want()], MOLECULE)
    wide, tall = ec.LETTER * 2.0 * 4, ec.TALL * 2.0
    assert word.side == "above"
    # Centred over what it names, a gap above its highest atom.
    assert word.low == pytest.approx([-wide / 2, 1.0 + ec.GAP])
    assert word.high == pytest.approx([wide / 2, 1.0 + ec.GAP + tall])
    # Hung by the middle of its foot, with the air Mol* leaves under a word's capitals.
    assert word.pin == pytest.approx([0, 1.0 + ec.GAP - ec.AIR["above"] * 2.0, 0])
    (under,) = ec.words(PLAIN, [want(("below", "above"))], MOLECULE)
    assert under.side == "below"
    assert under.high == pytest.approx([wide / 2, -1.0 - ec.GAP])
    assert under.pin == pytest.approx([0, -1.0 - ec.GAP + ec.AIR["below"] * 2.0, 0])


def test_a_word_moves_to_its_other_side_when_something_stands_on_the_first():
    in_the_way = (0.0, 2.5, 0.0)
    (word,) = ec.words(PLAIN, [want()], [*MOLECULE, in_the_way])
    assert word.side == "below"
    # A word already placed is in the way just as an atom is.
    first, second = ec.words(PLAIN, [want(), want(text="Also")], MOLECULE)
    assert (first.side, second.side) == ("above", "below")


def test_a_word_beside_a_point_is_level_with_it():
    spot = [(1.0, 3.0, 0.0)]
    (right,) = ec.words(PLAIN, [want(("right", "left"), spot, "9.9 Å", 1.0)], spot)
    wide, tall = ec.LETTER * 5, ec.TALL
    assert right.side == "right"
    assert right.low == pytest.approx([1.0 + ec.GAP, 3.0 - tall / 2])
    assert right.pin == pytest.approx([1.0 + ec.GAP, 3.0, 0])
    (left,) = ec.words(PLAIN, [want(("right", "left"), spot, "9.9 Å", 1.0)], [*spot, (3.0, 3.0, 0.0)])
    assert left.side == "left"
    assert left.high == pytest.approx([1.0 - ec.GAP, 3.0 + tall / 2])
    assert left.pin == pytest.approx([1.0 - ec.GAP, 3.0, 0])
    assert (left.high - left.low) == pytest.approx([wide, tall])


def test_a_word_is_pinned_as_deep_as_the_atom_it_stands_by_and_drawn_at_that_atoms_scale():
    # The highest atom in the picture is 10 behind the middle; the lowest is 10 in front of it.
    molecule = [(0.0, 2.0, 10.0), (0.0, -2.0, -10.0)]
    (above,) = ec.words(PLAIN, [want(names=molecule)], molecule)
    (below,) = ec.words(PLAIN, [want(("below", "above"), molecule)], molecule)
    assert above.pin[2] == pytest.approx(10.0) and below.pin[2] == pytest.approx(-10.0)
    # Deeper is smaller: 40 / 50 of its size behind, 40 / 30 in front.
    assert (above.high - above.low)[1] == pytest.approx(ec.TALL * 2.0 * 0.8)
    assert (below.high - below.low)[1] == pytest.approx(ec.TALL * 2.0 * 4 / 3)
    # The pin is where the picture shows the foot of the word, less the air.
    assert PLAIN.flat(above.pin) == pytest.approx([0, above.low[1] - ec.AIR["above"] * 2.0 * 0.8])
    assert above.low[1] == pytest.approx(2.0 * 0.8 + ec.GAP)


def test_the_picture_shows_what_is_deeper_smaller_and_can_be_read_back():
    assert PLAIN.flat((4.0, 2.0, 0.0)) == pytest.approx([4, 2])
    assert PLAIN.flat((4.0, 2.0, 40.0)) == pytest.approx([2, 1])
    assert PLAIN.flat((4.0, 2.0, -20.0)) == pytest.approx([8, 4])
    for point in ((4.0, 2.0, 0.0), (-3.0, 7.0, 12.5), (1.0, -1.0, -9.0)):
        assert PLAIN.point(PLAIN.flat(point), PLAIN.deep(point)) == pytest.approx(point)
    moved = PLAIN.holding(np.array([2.0, -1.0]), np.array([8.0, 1.0]))
    assert moved.middle == pytest.approx([5, 0, 0])
    assert moved.radius == pytest.approx(3 + ec.MARGIN)


def test_a_point_inside_a_box_is_no_distance_from_it():
    low, high = np.array([0.0, 0.0]), np.array([4.0, 2.0])
    others = np.array([[1.0, 1.0], [6.0, 1.0], [7.0, 6.0], [-3.0, -4.0], [2.0, 2.0]])
    assert ec.outside(low, high, others) == pytest.approx([0, 2, 5, 5, 0])


def test_a_layout_that_never_settles_stops_the_build(monkeypatch):
    # Each time the view makes room, the word wants more.
    growing = iter(range(3, 100))

    def restless(seen, wanted, drawn):
        size = float(next(growing))
        return [ec.Word("x", "#ffffff", 1.0, "above", np.zeros(3), np.array([-size, -size]), np.array([size, size]))]

    monkeypatch.setattr(ec, "words", restless)
    with pytest.raises(ec.Mismatch, match="did not settle"):
        ec.framed(PLAIN, [want()], MOLECULE)
