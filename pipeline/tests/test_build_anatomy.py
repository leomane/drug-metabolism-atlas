"""Step 1, task 2: the hero body's GLB is cut correctly from the parts list."""

import hashlib
import json
import struct

import numpy as np
import pytest

import anatomy_parts
import build_anatomy as ba

CM = 0.01  # metres


def cube(origin, size=CM) -> ba.Mesh:
    """A closed cube with outward-facing triangles and per-vertex normals."""
    corners = np.array([[x, y, z] for x in (0, 1) for y in (0, 1) for z in (0, 1)], np.float32) * size
    corners += np.asarray(origin, np.float32)
    # Two triangles per face, wound counter-clockwise seen from outside.
    faces = [
        (0, 1, 3, 2),  # x = 0
        (4, 6, 7, 5),  # x = 1
        (0, 4, 5, 1),  # y = 0
        (2, 3, 7, 6),  # y = 1
        (0, 2, 6, 4),  # z = 0
        (1, 5, 7, 3),  # z = 1
    ]
    triangles = np.array([t for a, b, c, d in faces for t in ((a, b, c), (a, c, d))], np.uint32)
    normals = corners - corners.mean(axis=0)
    normals /= np.linalg.norm(normals, axis=1, keepdims=True)
    return ba.Mesh(corners, normals.astype(np.float32), triangles)


def face_normals(mesh: ba.Mesh) -> np.ndarray:
    a, b, c = (mesh.positions[mesh.triangles[:, i]] for i in range(3))
    n = np.cross(b - a, c - a)
    return n / np.linalg.norm(n, axis=1, keepdims=True)


def test_cube_faces_point_outwards():
    mesh = cube((0, 0, 0))
    centroids = mesh.positions[mesh.triangles].mean(axis=1)
    assert np.all(np.einsum("ij,ij->i", face_normals(mesh), centroids - CM / 2) > 0)


def test_read_part_decodes_human_atlas_layout():
    positions = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0]], "<f4")
    normals = np.array([[0, 0, 32767], [0, 0, 32767], [0, 0, 32767]], "<i2")
    indices = np.array([0, 1, 2], "<u4")
    chunk = positions.tobytes() + normals.tobytes() + b"\0\0" + indices.tobytes()  # pad to 4 bytes
    part = {"vertexCount": 3, "indexCount": 3, "positions": 0, "normals": 36, "indices": 56}
    mesh = ba.read_part(chunk, part)
    assert mesh.positions.tolist() == positions.tolist()
    assert np.allclose(mesh.normals, [[0, 0, 1]] * 3)
    assert mesh.triangles.tolist() == [[0, 1, 2]]


def test_touching_cubes_lose_the_wall_between_them():
    left, right = cube((0, 0, 0)), cube((CM + 0.0005, 0, 0))  # 0.5 mm apart
    masks = ba.shared_walls([left, right])
    # Exactly the x = 1 face of the left cube and the x = 0 face of the right one.
    assert np.allclose(face_normals(left)[masks[0]], [1, 0, 0])
    assert np.allclose(face_normals(right)[masks[1]], [-1, 0, 0])
    assert masks[0].sum() == masks[1].sum() == 2


def test_cubes_further_apart_than_the_gap_keep_every_wall():
    masks = ba.shared_walls([cube((0, 0, 0)), cube((CM + 0.005, 0, 0))])  # 5 mm apart
    assert not any(m.any() for m in masks)


def test_build_group_drops_walls_only_when_asked():
    parts = [cube((0, 0, 0)), cube((CM, 0, 0))]
    kept, dropped = ba.build_group({"kind": "organ", "drop_shared_walls": True}, parts)
    assert (kept.triangle_count, dropped) == (20, 4)
    assert len(kept.positions) == 16  # every vertex still used: the outer faces reach all corners
    whole, none = ba.build_group({"kind": "organ"}, parts)
    assert (whole.triangle_count, none) == (24, 0)


def test_write_glb_round_trip(tmp_path):
    path = tmp_path / "cube.glb"
    group = {"id": "liver", "label": "Liver", "kind": "organ"}
    mesh = cube((0, 0, 0))
    ba.write_glb(path, [(group, mesh)], {"commit": "abc"})
    document = ba.read_glb_json(path)
    assert document["nodes"] == [{"name": "liver", "mesh": 0, "extras": {"label": "Liver", "kind": "organ"}}]
    assert document["asset"]["copyright"] == ba.CREDIT
    position = document["accessors"][document["meshes"][0]["primitives"][0]["attributes"]["POSITION"]]
    assert position["max"] == pytest.approx([CM, CM, CM])

    data = path.read_bytes()
    json_length = struct.unpack_from("<I", data, 12)[0]
    binary = data[20 + json_length + 8 :]
    view = document["bufferViews"][position["bufferView"]]
    stored = np.frombuffer(binary, "<f4", position["count"] * 3, view["byteOffset"]).reshape(-1, 3)
    assert np.array_equal(stored, mesh.positions)

    ba.set_copyright(path, "changed")
    assert ba.read_glb_json(path)["asset"]["copyright"] == "changed"
    assert path.read_bytes()[-len(binary) :] == binary


def test_pointer_names_the_one_committed_glb_by_its_hash():
    pointer = json.loads(ba.POINTER.read_text())
    output = ba.current_output()
    data = output.read_bytes()
    assert pointer["sha256"] == hashlib.sha256(data).hexdigest()
    assert output.name == f"hero-body.{pointer['sha256'][: ba.HASH_LENGTH]}.glb"
    assert pointer["bytes"] == len(data)
    assert sorted(ba.ANATOMY_DIR.glob("hero-body*.glb")) == [output]


def test_publish_replaces_the_previous_file(tmp_path, monkeypatch):
    monkeypatch.setattr(ba, "ANATOMY_DIR", tmp_path / "anatomy")
    monkeypatch.setattr(ba, "POINTER", tmp_path / "hero-body.json")
    first = ba.publish(b"first build")
    second = ba.publish(b"second build")
    assert not first.exists()
    assert list((tmp_path / "anatomy").iterdir()) == [second]
    assert json.loads((tmp_path / "hero-body.json").read_text())["url"] == f"/anatomy/{second.name}"


def test_committed_glb_matches_the_parts_list():
    spec = anatomy_parts.load()
    document = ba.read_glb_json(ba.current_output())
    named = {n["name"]: n for n in document["nodes"] if "name" in n}
    assert set(named) == {g["id"] for g in spec["groups"]}
    for group in spec["groups"]:
        assert named[group["id"]]["extras"] == {"label": group["label"], "kind": group["kind"]}
    assert set(document["extensionsUsed"]) == {"KHR_mesh_quantization", "EXT_meshopt_compression"}
    assert document["asset"]["copyright"] == ba.CREDIT
    assert document["asset"]["extras"]["commit"] == spec["source"]["commit"]


def test_committed_glb_fits_the_download_budget():
    # The plan's first-interaction budget is 5 MB; leave 1 MB for code and fonts.
    assert ba.current_output().stat().st_size < 4_000_000



def test_licence_notes_match_the_parts_list():
    # CC BY 4.0 asks us to say what we changed; keep public/anatomy/LICENSE in step with the build.
    spec = anatomy_parts.load()
    text = (ba.ANATOMY_DIR / "LICENSE").read_text(encoding="utf-8").split("--------")[0]
    notes = " ".join(text.split())  # ignore line wrapping
    meshes = sum(len(g["parts"]) for g in spec["groups"])
    assert spec["source"]["commit"] in notes
    assert f"{meshes} of BodyParts3D's" in notes
    assert f"in {len(spec['groups'])} parts" in notes
    for excluded in spec["excluded"]:
        assert excluded["fj"] in notes
    walls = [g["id"] for g in spec["groups"] if g.get("drop_shared_walls")]
    assert sorted(walls) == ["brain", "heart", "liver"]  # the three named in the notes
