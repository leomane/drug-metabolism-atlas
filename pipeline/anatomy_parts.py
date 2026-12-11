"""The hero body's parts list: which BodyParts3D meshes make each organ, vessel and shell.

anatomy_parts.json is the source of truth and is edited by hand. This module loads it and checks it
against Human Atlas's manifest. Run it to see the check and a size summary:

    uv run --directory pipeline python anatomy_parts.py
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import human_atlas

PARTS_FILE = Path(__file__).resolve().parent / "anatomy_parts.json"
KINDS = ("organ", "vessel", "shell")
GROUP_ID = re.compile(r"^[a-z][a-z0-9_]*$")
FJ_ID = re.compile(r"^FJ\d+M?$")
# Two meshes whose triangle count matches and whose bounds agree to 0.1 mm
# are taken to be the same mesh twice (BodyParts3D has a few such pairs).
SAME_BOUNDS_M = 1e-4
# Meshes whose bounding boxes come within 1 cm of each other count as touching.
# In an organ or vessel group, every cluster of touching meshes must hold at
# least 10% of the group's meshes: a smaller cluster is a stray (BodyParts3D
# tags two kidney-level arteries as right lung, for example). Two lungs are fine.
CLUSTER_GAP_M = 0.01
MIN_CLUSTER_SHARE = 0.1


def load(path: Path = PARTS_FILE) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def _same_mesh(a: dict, b: dict) -> bool:
    if a["indexCount"] != b["indexCount"]:
        return False
    return all(
        abs(x - y) <= SAME_BOUNDS_M
        for corner_a, corner_b in zip(a["bounds"], b["bounds"])
        for x, y in zip(corner_a, corner_b)
    )


def _clusters(boxes: list) -> list[list[int]]:
    """Group box indices into clusters of boxes that come within CLUSTER_GAP_M of each other."""
    parent = list(range(len(boxes)))

    def root(i: int) -> int:
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i, (lo_a, hi_a) in enumerate(boxes):
        for j in range(i + 1, len(boxes)):
            lo_b, hi_b = boxes[j]
            gap = sum(max(0.0, lo_b[k] - hi_a[k], lo_a[k] - hi_b[k]) ** 2 for k in range(3)) ** 0.5
            if gap < CLUSTER_GAP_M:
                parent[root(i)] = root(j)
    clusters: dict[int, list[int]] = {}
    for i in range(len(boxes)):
        clusters.setdefault(root(i), []).append(i)
    return list(clusters.values())


def validate(spec: dict, manifest: dict) -> list[str]:
    """Every problem with `spec`, as one sentence each. An empty list means it is valid."""
    errors: list[str] = []
    known = {p["id"]: p for p in manifest["parts"]}
    excluded = {e["fj"]: e for e in spec["excluded"]}
    for fj, entry in excluded.items():
        if fj not in known:
            errors.append(f"excluded {fj} is not in the manifest")
        elif entry["name"] != known[fj]["name"]:
            errors.append(f"excluded {fj} is named {known[fj]['name']!r}, not {entry['name']!r}")

    used: dict[str, str] = {}  # FJ id -> group id
    group_ids: set[str] = set()
    for group in spec["groups"]:
        gid = group["id"]
        if not GROUP_ID.match(gid):
            errors.append(f"group id {gid!r} is not a lower-case slug")
        if gid in group_ids:
            errors.append(f"group id {gid!r} appears twice")
        group_ids.add(gid)
        if group["kind"] not in KINDS:
            errors.append(f"{gid}: kind {group['kind']!r} is not one of {KINDS}")
        if not group["label"].strip():
            errors.append(f"{gid}: empty label")
        if not group["parts"]:
            errors.append(f"{gid}: no parts")
        if not isinstance(group.get("drop_shared_walls", False), bool):
            errors.append(f"{gid}: drop_shared_walls must be true or false")
        for part in group["parts"]:
            fj = part["fj"]
            if not FJ_ID.match(fj):
                errors.append(f"{gid}: {fj!r} is not an FJ id")
            elif fj not in known:
                errors.append(f"{gid}: unknown id {fj}")
            elif part["name"] != known[fj]["name"]:
                errors.append(f"{gid}: {fj} is named {known[fj]['name']!r}, not {part['name']!r}")
            if fj in excluded:
                errors.append(f"{gid}: {fj} is a known duplicate ({excluded[fj]['reason']})")
            if fj in used:
                errors.append(f"{gid}: {fj} is already used by {used[fj]}")
            else:
                used[fj] = gid

    for group in spec["groups"]:
        fjs = [p["fj"] for p in group["parts"] if p["fj"] in known]
        if group["kind"] in ("organ", "vessel") and len(fjs) >= 3:
            for cluster in _clusters([known[fj]["bounds"] for fj in fjs]):
                if len(cluster) < MIN_CLUSTER_SHARE * len(fjs):
                    strays = ", ".join(fjs[i] for i in cluster)
                    errors.append(f"{group['id']}: {strays} lie apart from the rest of the group")

    pinned = spec["source"].get("chunks_sha256", {})
    for chunk_id in sorted({known[fj]["chunk"] for fj in used if fj in known}):
        path = "public" + manifest["chunks"][chunk_id]["gzip"]
        if path not in pinned:
            errors.append(f"chunk {path} is used but has no pinned SHA-256")

    # Catch duplicates nobody has listed yet.
    chosen = sorted((fj for fj in used if fj in known), key=lambda fj: known[fj]["indexCount"])
    for i, a in enumerate(chosen):
        for b in chosen[i + 1 :]:
            if known[b]["indexCount"] != known[a]["indexCount"]:
                break
            if _same_mesh(known[a], known[b]):
                errors.append(f"{a} ({used[a]}) and {b} ({used[b]}) are the same mesh")
    return errors


def summary(spec: dict, manifest: dict) -> str:
    known = {p["id"]: p for p in manifest["parts"]}
    rows = [("Group", "Kind", "Meshes", "Triangles")]
    total_meshes = total_triangles = 0
    for group in spec["groups"]:
        triangles = sum(known[p["fj"]]["indexCount"] // 3 for p in group["parts"] if p["fj"] in known)
        rows.append((group["id"], group["kind"], str(len(group["parts"])), f"{triangles:,}"))
        total_meshes += len(group["parts"])
        total_triangles += triangles
    rows.append(("total", "", str(total_meshes), f"{total_triangles:,}"))
    widths = [max(len(row[i]) for row in rows) for i in range(4)]
    return "\n".join(
        f"{row[0]:<{widths[0]}}  {row[1]:<{widths[1]}}  {row[2]:>{widths[2]}}  {row[3]:>{widths[3]}}"
        for row in rows
    )


def main() -> int:
    spec = load()
    manifest = human_atlas.load_manifest(spec["source"])
    print(summary(spec, manifest))
    errors = validate(spec, manifest)
    for error in errors:
        print(f"error: {error}", file=sys.stderr)
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
