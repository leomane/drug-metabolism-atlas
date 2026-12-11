"""Build the hero body's GLB from Human Atlas's BodyParts3D meshes.

1. Read anatomy_parts.json and fetch the Human Atlas chunks it needs
   (pinned by SHA-256, cached in pipeline/.cache/).
2. Merge each group's meshes into one mesh.
3. In groups marked "drop_shared_walls" (liver, brain, heart), drop the
   walls where two of the group's meshes lie against each other, so the
   organ reads as one surface instead of a stack of closed pieces.
4. Write a plain GLB with one named node per group, its label and kind in
   the node's extras.
5. Run gltfpack (meshoptimizer, MIT) to quantise and meshopt-compress it,
   then put the BodyParts3D credit back in the file's asset.copyright
   (gltfpack drops it).
6. Save it as public/anatomy/hero-body.<hash>.glb, where <hash> starts the
   file's SHA-256, so it can be cached for a year, and point the app at it
   in src/scene/hero-body.json.

Run from the repo root after `npm ci` (gltfpack comes from npm):

    uv run --directory pipeline python build_anatomy.py
"""

from __future__ import annotations

import gzip
import hashlib
import json
import shutil
import struct
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path

import numpy as np

import anatomy_parts
import human_atlas

REPO_ROOT = Path(__file__).resolve().parent.parent
ANATOMY_DIR = REPO_ROOT / "public" / "anatomy"
# The app imports this to find the current file: {"url", "bytes", "sha256"}.
POINTER = REPO_ROOT / "src" / "scene" / "hero-body.json"
HASH_LENGTH = 10
# Walls this close (metres) and facing each other count as shared. Removal
# settles at about 8,200 liver triangles for any value from 1.5 to 3 mm.
SHARED_WALL_GAP = 0.002
GLTFPACK_ARGS = ["-cc", "-kn", "-ke"]  # compress harder, keep named nodes, keep extras
CREDIT = "BodyParts3D, © The Database Center for Life Science, CC BY 4.0"


@dataclass
class Mesh:
    positions: np.ndarray  # (n, 3) float32, metres, Y up
    normals: np.ndarray  # (n, 3) float32, unit length
    triangles: np.ndarray  # (m, 3) uint32 indices into positions

    @property
    def triangle_count(self) -> int:
        return len(self.triangles)


# --- Reading Human Atlas ---------------------------------------------------


def read_part(chunk: bytes, part: dict) -> Mesh:
    """One part from a decompressed chunk: Float32 positions, Int16 normalised normals, Uint32 indices."""
    n = part["vertexCount"]
    positions = np.frombuffer(chunk, "<f4", n * 3, part["positions"]).reshape(n, 3)
    normals = np.frombuffer(chunk, "<i2", n * 3, part["normals"]).reshape(n, 3) / 32767.0
    normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-12)
    triangles = np.frombuffer(chunk, "<u4", part["indexCount"], part["indices"]).reshape(-1, 3)
    return Mesh(positions.astype(np.float32), normals.astype(np.float32), triangles.astype(np.uint32))


def load_chunks(spec: dict, manifest: dict, chunk_ids: set[int]) -> dict[int, bytes]:
    chunks = {}
    for chunk_id in sorted(chunk_ids):
        path = "public" + manifest["chunks"][chunk_id]["gzip"]
        cached = human_atlas.fetch(spec["source"], path, spec["source"]["chunks_sha256"][path])
        chunks[chunk_id] = gzip.decompress(cached.read_bytes())
    return chunks


# --- Geometry ----------------------------------------------------------------


def merge(meshes: list[Mesh]) -> Mesh:
    offsets = np.cumsum([0] + [len(m.positions) for m in meshes[:-1]])
    return Mesh(
        np.concatenate([m.positions for m in meshes]),
        np.concatenate([m.normals for m in meshes]),
        np.concatenate([m.triangles + np.uint32(o) for m, o in zip(meshes, offsets)]),
    )


def compact(mesh: Mesh) -> Mesh:
    """Drop vertices that no triangle uses."""
    used, remap = np.unique(mesh.triangles, return_inverse=True)
    return Mesh(mesh.positions[used], mesh.normals[used], remap.reshape(-1, 3).astype(np.uint32))


def shared_walls(meshes: list[Mesh], gap: float = SHARED_WALL_GAP) -> list[np.ndarray]:
    """For each mesh, a mask of the triangles that lie against a different mesh in the list.

    A triangle counts as a shared wall when another mesh has a triangle that
    faces it (normals more than 120 degrees apart), lies within `gap` of its
    centroid along that triangle's normal, and contains the centroid's
    projection. Closed meshes that touch then lose the faces between them and
    keep their outer surface.
    """
    corners = [m.positions[m.triangles] for m in meshes]  # each (t, 3 corners, 3)
    if not corners or sum(len(c) for c in corners) == 0:
        return [np.zeros(len(m.triangles), bool) for m in meshes]
    a = np.concatenate([c[:, 0] for c in corners]).astype(np.float64)
    b = np.concatenate([c[:, 1] for c in corners]).astype(np.float64)
    c3 = np.concatenate([c[:, 2] for c in corners]).astype(np.float64)
    owner = np.concatenate([np.full(len(c), i) for i, c in enumerate(corners)])
    centroid = (a + b + c3) / 3
    normal = np.cross(b - a, c3 - a)
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-20)
    shared = np.zeros(len(owner), bool)

    def test(q: np.ndarray, t: np.ndarray) -> None:
        """Mark each query triangle q that has candidate t lying against it."""
        keep = owner[q] != owner[t]
        q, t = q[keep], t[keep]
        facing = np.einsum("ij,ij->i", normal[q], normal[t]) < -0.5
        q, t = q[facing], t[facing]
        depth = np.einsum("ij,ij->i", centroid[q] - a[t], normal[t])
        close = np.abs(depth) < gap
        q, t, depth = q[close], t[close], depth[close]
        point = centroid[q] - depth[:, None] * normal[t]
        shared[q[_inside_triangle(point, a[t], b[t], c3[t])]] = True

    # A centroid can only project into triangle t if it lies within t's radius
    # (centroid to farthest corner) plus the gap of t's centroid. Bin centroids
    # in cells that wide, so most candidates sit in the 27 cells around a query.
    # The few triangles wider than a cell are checked one by one.
    radius = np.max(np.linalg.norm(np.stack([a, b, c3], 1) - centroid[:, None], axis=2), axis=1)
    cell = max(float(np.percentile(radius, 99)), 0.005) + gap
    small = radius + gap <= cell

    cells = np.floor(centroid / cell).astype(np.int64)
    keys, cell_of = np.unique(cells, axis=0, return_inverse=True)
    cell_of = cell_of.ravel()
    order = np.argsort(cell_of, kind="stable")
    starts = np.searchsorted(cell_of[order], np.arange(len(keys) + 1))
    members = {tuple(k): order[starts[i] : starts[i + 1]] for i, k in enumerate(keys)}
    small_members = {k: v[small[v]] for k, v in members.items()}
    neighbours = np.array([(x, y, z) for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1)])
    for key, query in members.items():
        candidates = np.concatenate([small_members.get(n, query[:0]) for n in map(tuple, neighbours + key)])
        qi, cj = np.indices((len(query), len(candidates))).reshape(2, -1)
        test(query[qi], candidates[cj])

    lows = np.minimum(np.minimum(a, b), c3) - gap
    highs = np.maximum(np.maximum(a, b), c3) + gap
    for t in np.nonzero(~small)[0]:
        q = np.nonzero(np.all((centroid >= lows[t]) & (centroid <= highs[t]), axis=1))[0]
        test(q, np.full(len(q), t))

    bounds = np.cumsum([0] + [len(c) for c in corners])
    return [shared[bounds[i] : bounds[i + 1]] for i in range(len(meshes))]


def _inside_triangle(p, a, b, c, tolerance=0.05):
    """Whether each point lies inside its triangle (barycentric, with a small margin)."""
    v0, v1, v2 = b - a, c - a, p - a
    d00 = np.einsum("ij,ij->i", v0, v0)
    d01 = np.einsum("ij,ij->i", v0, v1)
    d11 = np.einsum("ij,ij->i", v1, v1)
    d20 = np.einsum("ij,ij->i", v2, v0)
    d21 = np.einsum("ij,ij->i", v2, v1)
    det = d00 * d11 - d01 * d01
    det = np.where(np.abs(det) < 1e-30, 1e-30, det)
    v = (d11 * d20 - d01 * d21) / det
    w = (d00 * d21 - d01 * d20) / det
    u = 1 - v - w
    return (u >= -tolerance) & (v >= -tolerance) & (w >= -tolerance)


def build_group(group: dict, parts: list[Mesh]) -> tuple[Mesh, int]:
    """The group's merged mesh, and how many shared-wall triangles were dropped."""
    dropped = 0
    if group.get("drop_shared_walls") and len(parts) > 1:
        masks = shared_walls(parts)
        dropped = int(sum(m.sum() for m in masks))
        parts = [Mesh(p.positions, p.normals, p.triangles[~m]) for p, m in zip(parts, masks)]
    return compact(merge(parts)), dropped


# --- GLB ---------------------------------------------------------------------


def write_glb(path: Path, nodes: list[tuple[dict, Mesh]], asset_extras: dict) -> None:
    """A plain glTF 2.0 binary: one node and one mesh per group, no materials."""
    blob = bytearray()
    views, accessors, gltf_nodes, gltf_meshes = [], [], [], []

    def add(array: np.ndarray, target: int, component: int, kind: str, with_bounds: bool) -> int:
        while len(blob) % 4:
            blob.append(0)
        data = np.ascontiguousarray(array).tobytes()
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(data), "target": target})
        blob.extend(data)
        accessor = {"bufferView": len(views) - 1, "componentType": component, "count": len(array), "type": kind}
        if with_bounds:
            accessor["min"] = array.min(axis=0).tolist()
            accessor["max"] = array.max(axis=0).tolist()
        accessors.append(accessor)
        return len(accessors) - 1

    for group, mesh in nodes:
        position = add(mesh.positions.astype("<f4"), 34962, 5126, "VEC3", True)
        normal = add(mesh.normals.astype("<f4"), 34962, 5126, "VEC3", False)
        indices = add(mesh.triangles.reshape(-1).astype("<u4"), 34963, 5125, "SCALAR", False)
        gltf_meshes.append(
            {
                "name": group["id"],
                "primitives": [{"attributes": {"POSITION": position, "NORMAL": normal}, "indices": indices, "mode": 4}],
            }
        )
        gltf_nodes.append(
            {"name": group["id"], "mesh": len(gltf_meshes) - 1, "extras": {"label": group["label"], "kind": group["kind"]}}
        )

    while len(blob) % 4:
        blob.append(0)
    document = {
        "asset": {"version": "2.0", "generator": "drug-metabolism-atlas build_anatomy.py", "copyright": CREDIT, "extras": asset_extras},
        "scene": 0,
        "scenes": [{"name": "hero-body", "nodes": list(range(len(gltf_nodes)))}],
        "nodes": gltf_nodes,
        "meshes": gltf_meshes,
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": len(blob)}],
    }
    text = json.dumps(document, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    text += b" " * (-len(text) % 4)
    total = 12 + 8 + len(text) + 8 + len(blob)
    with path.open("wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total))
        f.write(struct.pack("<I4s", len(text), b"JSON") + text)
        f.write(struct.pack("<I4s", len(blob), b"BIN\0") + bytes(blob))


def _split_glb(data: bytes) -> tuple[dict, bytes]:
    magic, version, _ = struct.unpack_from("<4sII", data, 0)
    length, kind = struct.unpack_from("<I4s", data, 12)
    if magic != b"glTF" or version != 2 or kind != b"JSON":
        raise ValueError("not a glTF 2.0 binary")
    return json.loads(data[20 : 20 + length]), data[20 + length :]


def read_glb_json(path: Path) -> dict:
    """The JSON chunk of a GLB file."""
    return _split_glb(path.read_bytes())[0]


def set_copyright(path: Path, text: str) -> None:
    """Rewrite a GLB's asset.copyright, keeping its binary chunk as it is."""
    document, rest = _split_glb(path.read_bytes())
    document["asset"]["copyright"] = text
    body = json.dumps(document, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    body += b" " * (-len(body) % 4)
    with path.open("wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 20 + len(body) + len(rest)))
        f.write(struct.pack("<I4s", len(body), b"JSON") + body + rest)


def gltfpack(source: Path, output: Path) -> None:
    exe = shutil.which("gltfpack", path=str(REPO_ROOT / "node_modules" / ".bin"))
    if exe is None:
        raise SystemExit("gltfpack not found: run `npm ci` in the repo root first")
    subprocess.run([exe, "-i", str(source), "-o", str(output), *GLTFPACK_ARGS], check=True)


# --- Main --------------------------------------------------------------------


def main() -> int:
    spec = anatomy_parts.load()
    manifest = human_atlas.load_manifest(spec["source"])
    errors = anatomy_parts.validate(spec, manifest)
    if errors:
        for error in errors:
            print(f"error: {error}", file=sys.stderr)
        return 1
    known = {p["id"]: p for p in manifest["parts"]}
    chunks = load_chunks(spec, manifest, {known[p["fj"]]["chunk"] for g in spec["groups"] for p in g["parts"]})

    nodes = []
    print(f"{'group':<26}{'meshes':>7}{'triangles':>11}{'dropped':>9}")
    for group in spec["groups"]:
        parts = [read_part(chunks[known[p["fj"]]["chunk"]], known[p["fj"]]) for p in group["parts"]]
        mesh, dropped = build_group(group, parts)
        nodes.append((group, mesh))
        print(f"{group['id']:<26}{len(parts):>7}{mesh.triangle_count:>11,}{dropped:>9,}")
    print(f"{'total':<26}{sum(len(g['parts']) for g in spec['groups']):>7}{sum(m.triangle_count for _, m in nodes):>11,}")

    extras = {"source": spec["source"]["repository"], "commit": spec["source"]["commit"], "parts": "pipeline/anatomy_parts.json"}
    with tempfile.TemporaryDirectory() as tmp:
        plain = Path(tmp) / "hero-body.plain.glb"
        packed = Path(tmp) / "hero-body.glb"
        write_glb(plain, nodes, extras)
        print(f"plain GLB: {plain.stat().st_size / 1e6:.2f} MB")
        gltfpack(plain, packed)
        set_copyright(packed, CREDIT)
        output = publish(packed.read_bytes())
    print(f"{output.relative_to(REPO_ROOT)}: {output.stat().st_size / 1e6:.2f} MB, "
          f"{len(gzip.compress(output.read_bytes(), 9)) / 1e6:.2f} MB gzip -9")
    return 0


def publish(data: bytes) -> Path:
    """Write the GLB under a content-hashed name, replace the previous build's file, and update the pointer."""
    digest = hashlib.sha256(data).hexdigest()
    output = ANATOMY_DIR / f"hero-body.{digest[:HASH_LENGTH]}.glb"
    ANATOMY_DIR.mkdir(parents=True, exist_ok=True)
    for previous in ANATOMY_DIR.glob("hero-body*.glb"):
        if previous != output:
            previous.unlink()
    output.write_bytes(data)
    pointer = {"url": f"/anatomy/{output.name}", "bytes": len(data), "sha256": digest}
    POINTER.write_text(json.dumps(pointer, indent=2) + "\n", encoding="utf-8")
    return output


def current_output() -> Path:
    """The GLB that src/scene/hero-body.json points at."""
    pointer = json.loads(POINTER.read_text(encoding="utf-8"))
    return REPO_ROOT / "public" / pointer["url"].lstrip("/")


if __name__ == "__main__":
    raise SystemExit(main())
