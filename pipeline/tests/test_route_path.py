"""The dose's path through the hero body is built from the meshes, and says where it bridges."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import anatomy_parts  # noqa: E402
import build_anatomy  # noqa: E402
import human_atlas  # noqa: E402
import route_path  # noqa: E402

REPO_ROOT = Path(__file__).resolve().parent.parent.parent


@pytest.fixture(scope="module")
def built() -> dict:
    spec = route_path.load_spec()
    parts = anatomy_parts.load()
    manifest = human_atlas.load_manifest(parts["source"])
    built, errors = route_path.build(spec, parts, manifest)
    assert errors == []
    return built


@pytest.fixture(scope="module")
def committed() -> dict:
    return json.loads(route_path.OUTPUT.read_text(encoding="utf-8"))


def test_the_committed_path_is_what_the_pipeline_builds(built: dict, committed: dict) -> None:
    rebuilt = json.loads(route_path.compact(json.dumps(built, indent=2)))
    assert rebuilt == committed, "run `uv run --directory pipeline python route_path.py`"


def test_every_route_step_has_a_stretch_of_path(built: dict) -> None:
    route = json.loads((REPO_ROOT / "data" / "codeine.json").read_text(encoding="utf-8"))
    legs = [leg for path in built["paths"] for leg in path["legs"]]
    assert [leg["step"] for leg in legs] == [step["step"] for step in route["route"]]
    assert [leg["id"] for leg in legs] == [step["id"] for step in route["route"]]


def test_a_leg_covers_points_in_order(built: dict) -> None:
    for path in built["paths"]:
        last = -1
        for leg in path["legs"]:
            assert leg["first"] <= leg["last"] < len(path["points"])
            assert leg["first"] >= last, f"{path['id']}: step {leg['step']} starts before the one before it"
            last = leg["last"]
        assert path["legs"][-1]["last"] == len(path["points"]) - 1


def test_every_bridge_says_why_and_marks_where(built: dict) -> None:
    assert built["bridges"], "the body has gaps; the path should own up to them"
    marked = {(path["id"], after) for path in built["paths"] for after in path["bridged_after"]}
    for bridge in built["bridges"]:
        assert bridge["why"].strip()
        assert (bridge["path"], bridge["after_point"]) in marked


def test_vessels_that_touch_are_not_called_bridges(built: dict) -> None:
    for bridge in built["bridges"]:
        if "gap_mm" in bridge:
            assert bridge["gap_mm"] >= route_path.BRIDGE_M * 1000, bridge


def test_the_shared_arterial_stretch_is_only_listed_once(built: dict) -> None:
    paths = {path["id"]: path for path in built["paths"]}
    shared = paths["to_kidney"]["shares_start_with"]
    assert shared["path"] == "to_brain"
    assert paths["to_kidney"]["points"][: shared["points"]] == paths["to_brain"]["points"][: shared["points"]]
    # They part above the heart, where the brachiocephalic trunk leaves the arch.
    assert paths["to_kidney"]["points"][shared["points"] - 1][1] > 1.35


def test_centreline_follows_a_bent_tube() -> None:
    # A tube that goes up and then turns: slicing it along its own length has to
    # follow the bend, not cut the corner.
    rings = []
    for i in range(21):
        height = min(i, 10) * 0.01
        across = max(0, i - 10) * 0.01
        angle = np.linspace(0, 2 * np.pi, 12, endpoint=False)
        rings.append(np.stack([across + 0.002 * np.cos(angle), np.full(12, height), 0.002 * np.sin(angle)], axis=1))
    positions = np.concatenate(rings).astype(np.float32)
    mesh = build_anatomy.Mesh(positions, positions, np.zeros((0, 3), np.uint32))

    line = route_path.centreline(mesh, "y", descending=False)
    assert len(line) > 2
    assert line[0][1] < line[-1][1], "it runs bottom to top"
    assert np.allclose(line[:, 2], 0, atol=1e-6), "it stays in the middle of the tube"
    assert route_path.centreline(mesh, "y", descending=True)[0][1] > line[0][1]


def test_centroid_sits_in_the_middle_of_a_lopsided_box() -> None:
    corners = np.array([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], np.float32)
    triangles = np.array([[0, 1, 2], [0, 2, 3]], np.uint32)
    mesh = build_anatomy.Mesh(corners, corners, triangles)
    assert np.allclose(route_path.centroid(mesh), [0.5, 0.5, 0.0], atol=1e-6)


def test_mesh_gap_measures_surface_to_surface() -> None:
    here = np.zeros((1, 3))
    there = np.array([[0.0, 0.03, 0.0], [0.0, 0.05, 0.0]])
    assert route_path.mesh_gap(here, there) == pytest.approx(0.03)
