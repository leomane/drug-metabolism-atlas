"""Build the path the dose travels through the hero body.

route_path.json names, for each step of the route in data/codeine.json, the
BodyParts3D meshes the dose passes through, in order. This module turns that
into a centreline:

* "centre" is a mesh's area-weighted centroid, which is where an organ reads
  as being even when its mesh is lopsided;
* an axis entry slices the mesh along that axis and takes the centre of each
  slice, which follows a vessel down its length, arch and all.

So every point is the centre of real geometry. Nothing is drawn freehand.

Where two meshes do not meet, the path has to jump, and the jump is recorded
in "bridges" with its length, so the app can say what it is bridging. A jump
longer than GAP_NOTE_M must carry a "gap" note in route_path.json saying why
the geometry is missing, or the build fails.

The points come out in the hero body's own coordinates (metres, Y up), the
same frame as hero-body.glb, so the app can hang the path off the body and
let it move with it.

Run from the repo root:

    uv run --directory pipeline python route_path.py
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import numpy as np

import anatomy_parts
import build_anatomy
import human_atlas

REPO_ROOT = Path(__file__).resolve().parent.parent
SPEC_FILE = Path(__file__).resolve().parent / "route_path.json"
ROUTE_FILE = REPO_ROOT / "data" / "codeine.json"
OUTPUT = REPO_ROOT / "src" / "journey" / "codeine-path.json"

AXES = {"x": 0, "y": 1, "z": 2}
#: One centreline point per centimetre of a mesh's length, within these limits.
SLICE_M = 0.01
MIN_SLICES = 2
MAX_SLICES = 16
#: Points closer together than this are the same point.
DEDUPE_M = 0.002
#: Two vessel meshes whose surfaces come no closer than this do not meet, so the
#: path has to bridge them, and route_path.json must say why the geometry is missing.
BRIDGE_M = 0.004
#: Vertices this close to the nearest one count as the same end of a mesh.
END_RADIUS_M = 0.015
#: Points are written to a tenth of a millimetre.
PLACES = 4


def load_spec(path: Path = SPEC_FILE) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


# --- Geometry ----------------------------------------------------------------


def centroid(mesh: build_anatomy.Mesh) -> np.ndarray:
    """The mesh's area-weighted centroid: where its surface balances."""
    corners = mesh.positions[mesh.triangles].astype(np.float64)
    middles = corners.mean(axis=1)
    areas = np.linalg.norm(np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0]), axis=1) / 2
    total = areas.sum()
    if total <= 0:
        return mesh.positions.astype(np.float64).mean(axis=0)
    return (middles * areas[:, None]).sum(axis=0) / total


def half_centre(mesh: build_anatomy.Mesh, half: str) -> np.ndarray:
    """The middle of one half of a mesh, split at the middle of an axis.

    The two ventricles share one mesh in BodyParts3D, so this is how the path
    passes through the right one and then the left.
    """
    axis, side = half.split("_")
    points = mesh.positions.astype(np.float64)
    along = points[:, AXES[axis]]
    middle = (along.min() + along.max()) / 2
    return points[along <= middle if side == "min" else along >= middle].mean(axis=0)


def centreline(mesh: build_anatomy.Mesh, axis: str, descending: bool) -> np.ndarray:
    """The mesh's centre at each step along `axis`, from one end to the other.

    The vertices are cut into slabs of SLICE_M along the axis and each slab's
    mean is one point. For a tube this traces its middle, whichever way the
    tube bends between its ends.
    """
    points = mesh.positions.astype(np.float64)
    along = points[:, AXES[axis]]
    span = float(along.max() - along.min())
    slices = int(np.clip(round(span / SLICE_M), MIN_SLICES, MAX_SLICES))
    edges = np.linspace(along.min(), along.max(), slices + 1)
    edges[-1] += 1e-9
    middles = [points[(along >= lo) & (along < hi)] for lo, hi in zip(edges, edges[1:])]
    line = np.array([slab.mean(axis=0) for slab in middles if len(slab)])
    return line[::-1] if descending else line


def _gaps(points: np.ndarray, target: np.ndarray) -> np.ndarray:
    """For each point, how far it is from the nearest vertex of `target`."""
    out = np.empty(len(points))
    for lo in range(0, len(points), 4096):  # a block at a time, to bound the memory
        block = points[lo : lo + 4096]
        out[lo : lo + len(block)] = np.linalg.norm(block[:, None, :] - target[None, :, :], axis=2).min(axis=1)
    return out


def nearest_index(line: np.ndarray, target: np.ndarray) -> int:
    """Which point of `line` comes closest to any vertex of `target`."""
    return int(_gaps(line, target).argmin())


def mesh_gap(a: np.ndarray, b: np.ndarray) -> float:
    """How far apart two meshes' surfaces are: the closest their vertices come."""
    return float(_gaps(a, b).min())


def end_near(mesh: build_anatomy.Mesh, target: np.ndarray) -> np.ndarray:
    """The middle of the end of `mesh` that comes closest to `target`."""
    points = mesh.positions.astype(np.float64)
    gaps = _gaps(points, target)
    close = points[gaps <= gaps.min() + END_RADIUS_M]
    return close.mean(axis=0)


def dedupe(points: list[np.ndarray]) -> list[int]:
    """Which of `points` to keep: the first, then every one that moves at least DEDUPE_M."""
    keep: list[int] = []
    for i, point in enumerate(points):
        if not keep or float(np.linalg.norm(point - points[keep[-1]])) >= DEDUPE_M:
            keep.append(i)
    return keep


# --- Building ----------------------------------------------------------------


class Meshes:
    """The BodyParts3D meshes a spec asks for, by FJ id and by group id."""

    def __init__(self, spec: dict, manifest: dict) -> None:
        self._known = {p["id"]: p for p in manifest["parts"]}
        self._groups = {g["id"]: [p["fj"] for p in g["parts"]] for g in spec["groups"]}
        self._kinds = {p["fj"]: g["kind"] for g in spec["groups"] for p in g["parts"]}
        self._spec = spec
        self._manifest = manifest
        self._cache: dict[str, build_anatomy.Mesh] = {}
        self._chunks: dict[int, bytes] = {}

    def name(self, fj: str) -> str:
        return self._known[fj]["name"]

    def is_vessel(self, entry: dict) -> bool:
        return all(self._kinds[fj] == "vessel" for fj in self.fjs(entry))

    def fjs(self, entry: dict) -> list[str]:
        """The FJ ids an entry names, whether it names a mesh or a group."""
        if "fj" in entry:
            return [entry["fj"]]
        return self._groups[entry["part"]]

    def load(self, fjs: list[str]) -> build_anatomy.Mesh:
        """One mesh, or a group's meshes merged into one."""
        missing = [fj for fj in fjs if fj not in self._cache]
        if missing:
            wanted = {self._known[fj]["chunk"] for fj in missing} - set(self._chunks)
            self._chunks |= build_anatomy.load_chunks(self._spec, self._manifest, wanted)
            for fj in missing:
                part = self._known[fj]
                self._cache[fj] = build_anatomy.read_part(self._chunks[part["chunk"]], part)
        meshes = [self._cache[fj] for fj in fjs]
        return meshes[0] if len(meshes) == 1 else build_anatomy.merge(meshes)

    def vertices(self, fj: str) -> np.ndarray:
        return self.load([fj]).positions.astype(np.float64)


def entry_points(entry: dict, meshes: Meshes) -> np.ndarray:
    """The points one "through" entry contributes, in the order the dose passes them."""
    mesh = meshes.load(meshes.fjs(entry))
    if entry.get("at") == "centre":
        if "half" in entry:
            return half_centre(mesh, entry["half"])[None, :]
        return centroid(mesh)[None, :]
    if entry.get("at") == "meets":
        return end_near(mesh, meshes.vertices(entry["to"]))[None, :]
    line = centreline(mesh, entry["axis"], descending=entry["from"] == "max")
    if "after_near" in entry:
        line = line[nearest_index(line, meshes.vertices(entry["after_near"])) :]
    if "until_near" in entry:
        line = line[: nearest_index(line, meshes.vertices(entry["until_near"])) + 1]
    take = entry.get("take", "all")
    if take == "first":
        return line[:1]
    if take == "last":
        return line[-1:]
    return line


def entry_label(entry: dict, meshes: Meshes) -> str:
    return meshes.name(entry["fj"]) if "fj" in entry else entry["part"].replace("_", " ")


def describe_bridge(
    previous: dict | None, entry: dict, leaving: np.ndarray | None, arriving: np.ndarray, meshes: Meshes
) -> dict | None:
    """What to record about the step from one entry to the next, if anything.

    Two vessels that do not touch are a bridge: the path has to cross geometry
    that BodyParts3D does not have, and that is worth saying out loud. Moving
    between an organ and a vessel, or across an organ, is not a bridge: the
    dose really does cross that tissue. Either way, a "gap" note in
    route_path.json is always kept.
    """
    note = entry.get("gap")
    if previous is None or leaving is None:
        return None
    record = {"to": entry_label(entry, meshes), "jump_mm": round(float(np.linalg.norm(arriving - leaving)) * 1000, 1)}
    if meshes.is_vessel(previous) and meshes.is_vessel(entry):
        here = np.concatenate([meshes.vertices(fj) for fj in meshes.fjs(previous)])
        there = np.concatenate([meshes.vertices(fj) for fj in meshes.fjs(entry)])
        record["gap_mm"] = round(mesh_gap(here, there) * 1000, 1)
    if note:
        record["why"] = note
    elif record.get("gap_mm", 0) < BRIDGE_M * 1000:
        return None
    return record


def build_path(path: dict, meshes: Meshes, start: np.ndarray | None) -> tuple[dict, list[dict]]:
    """One path's points, its legs' point ranges, and the bridges along it."""
    points: list[np.ndarray] = [] if start is None else [start]
    sources: list[str] = [] if start is None else ["branch"]
    #: Which leg each point belongs to; the branch's first point belongs to the first leg.
    owners: list[int] = [0] * len(points)
    legs: list[dict] = []
    bridges: list[dict] = []
    #: The index of the point each bridge leaves from, before duplicates are dropped.
    bridged: list[int] = []
    previous: dict | None = None
    for number, leg in enumerate(path["legs"]):
        for entry in leg["through"]:
            got = entry_points(entry, meshes)
            bridge = describe_bridge(previous, entry, points[-1] if points else None, got[0], meshes)
            if bridge:
                bridges.append({"path": path["id"], "step": leg["step"], "from": sources[-1], **bridge})
                bridged.append(len(points) - 1)
            previous = entry
            points.extend(got)
            sources.extend([entry_label(entry, meshes)] * len(got))
            owners.extend([number] * len(got))
        legs.append({"step": leg["step"], "id": leg["id"], "first": 0, "last": 0})

    keep = dedupe(points)
    for number, leg in enumerate(legs):
        mine = [new for new, old in enumerate(keep) if owners[old] == number]
        # A leg whose only point was a repeat of the one before ends where that one did.
        leg["first"] = mine[0] if mine else legs[number - 1]["last"]
        leg["last"] = mine[-1] if mine else legs[number - 1]["last"]
    index_of = {old: new for new, old in enumerate(keep)}
    built = {
        "id": path["id"],
        "label": path["label"],
        "points": [[round(float(v), PLACES) for v in points[i]] for i in keep],
        "legs": legs,
        # The path crosses geometry the body does not have between each of these
        # points and the next, so the app draws those stretches as a ghost.
        "bridged_after": sorted({index_of[i] for i in bridged if i in index_of}),
    }
    if "branches_from" in path:
        built["branches_from"] = path["branches_from"]
    for number, index in enumerate(bridged):
        if index in index_of:
            bridges[number]["after_point"] = index_of[index]
    return built, bridges


def build(spec: dict, parts: dict, manifest: dict) -> tuple[dict, list[str]]:
    """The path file, and every problem found while building it."""
    meshes = Meshes(parts, manifest)
    route = json.loads(ROUTE_FILE.read_text(encoding="utf-8"))
    steps = {step["step"]: step for step in route["route"]}

    paths: list[dict] = []
    bridges: list[dict] = []
    errors: list[str] = []
    ends: dict[str, np.ndarray] = {}
    for path in spec["paths"]:
        start = None
        if "branches_from" in path:
            parent = path["branches_from"]
            if parent not in ends:
                errors.append(f"{path['id']}: branches from {parent}, which comes later or not at all")
                continue
            start = ends[parent]
        built, found = build_path(path, meshes, start)
        paths.append(built)
        bridges.extend(found)
        ends[path["id"]] = np.array(built["points"][-1])

        for leg in built["legs"]:
            step = steps.get(leg["step"])
            if step is None:
                errors.append(f"{path['id']}: step {leg['step']} is not in the route")
            elif step["id"] != leg["id"]:
                errors.append(f"{path['id']}: step {leg['step']} is {step['id']!r}, not {leg['id']!r}")

    for number, path in enumerate(paths):
        for earlier in paths[:number]:
            shared = shared_prefix(path["points"], earlier["points"])
            if shared >= 2:
                path["shares_start_with"] = {"path": earlier["id"], "points": shared}
                break

    covered = {leg["step"] for path in paths for leg in path["legs"]}
    for number in sorted(set(steps) - covered):
        errors.append(f"route step {number} ({steps[number]['id']}) has no path")

    for bridge in bridges:
        if "why" not in bridge:
            errors.append(
                f"{bridge['path']} step {bridge['step']}: {bridge['from']} and {bridge['to']} are "
                f"{bridge['gap_mm']} mm apart, so the path bridges them, but route_path.json does not say why"
            )
        elif "gap_mm" in bridge and bridge["gap_mm"] < BRIDGE_M * 1000:
            errors.append(
                f"{bridge['path']} step {bridge['step']}: {bridge['from']} and {bridge['to']} meet "
                f"({bridge['gap_mm']} mm apart), so their note in route_path.json is out of date"
            )

    built = {
        "schema": spec["schema"],
        "built_by": "pipeline/route_path.py",
        "built_from": "pipeline/route_path.json",
        "frame": "The hero body's own coordinates: metres, Y up, the same frame as hero-body.glb.",
        "drug": spec["drug"],
        "source": {"repository": parts["source"]["repository"], "commit": parts["source"]["commit"]},
        "paths": paths,
        "bridges": bridges,
        "one_side_only": spec["one_side_only"],
        "not_travelled": spec["not_travelled"],
    }
    return built, errors


def shared_prefix(a: list, b: list) -> int:
    """How many points two paths start with in common."""
    shared = 0
    for here, there in zip(a, b):
        if here != there:
            break
        shared += 1
    return shared


def compact(text: str) -> str:
    """Put each point on one line: indented JSON makes a 3-number array four lines long."""
    return re.sub(r"\[\s+(-?[\d.]+),\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]", r"[\1, \2, \3]", text)


def summary(built: dict) -> str:
    lines = [f"{'path':<12}{'points':>7}  legs"]
    for path in built["paths"]:
        legs = ", ".join(f"{leg['step']} {leg['id']}" for leg in path["legs"])
        shared = path.get("shares_start_with")
        if shared:
            legs += f"  (first {shared['points']} points shared with {shared['path']})"
        lines.append(f"{path['id']:<12}{len(path['points']):>7}  {legs}")
    lines.append("")
    lines.append("bridges and noted crossings:")
    for bridge in built["bridges"]:
        gap = f"{bridge['gap_mm']:>6.1f} mm apart" if "gap_mm" in bridge else "     -        "
        lines.append(f"  step {bridge['step']}  {gap}  {bridge['from']} -> {bridge['to']}  {bridge.get('why', '')}")
    return "\n".join(lines)


def main() -> int:
    spec = load_spec()
    parts = anatomy_parts.load()
    manifest = human_atlas.load_manifest(parts["source"])
    built, errors = build(spec, parts, manifest)
    print(summary(built))
    for error in errors:
        print(f"error: {error}", file=sys.stderr)
    if errors:
        return 1
    OUTPUT.write_text(compact(json.dumps(built, indent=2)) + "\n", encoding="utf-8")
    print(f"\n{OUTPUT.relative_to(REPO_ROOT)}: {OUTPUT.stat().st_size / 1e3:.1f} kB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
