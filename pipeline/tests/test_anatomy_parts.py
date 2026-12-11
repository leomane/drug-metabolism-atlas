"""Step 1, task 1: the parts list names real, unique BodyParts3D meshes."""

import copy
import io
import json

import pytest

import anatomy_parts
import human_atlas

PLAN_ORGANS = {
    "brain", "heart", "lung", "liver", "stomach",
    "pancreas", "spleen", "small_intestine", "large_intestine", "kidney",
}
# The veins the oral route follows, plus the splenic vein, which forms the portal
# vein but carries no drug.
ROUTE_VEINS = {
    "superior_mesenteric_vein", "splenic_vein", "hepatic_portal_vein",
    "hepatic_vein", "inferior_vena_cava",
}
# Step 2 added the arteries: out of the left heart, up to the brain, down to the
# kidneys. Without them the journey leaves the liver and arrives nowhere.
ROUTE_ARTERIES = {
    "aorta", "brachiocephalic_artery", "carotid_artery", "vertebral_artery", "renal_artery",
}
ROUTE_VESSELS = ROUTE_VEINS | ROUTE_ARTERIES
SHELLS = {"skin", "skeleton_axial", "skeleton_limbs"}
# Places in the codeine journey that have no mesh of their own.
NO_MESH = {"mouth", "blood"}


@pytest.fixture(scope="module")
def spec():
    return anatomy_parts.load()


@pytest.fixture(scope="module")
def manifest(spec):
    # Downloads Human Atlas's atlas.json (1.3 MB) on the first run, then reads the cache.
    return human_atlas.load_manifest(spec["source"])


def ids_of(spec, kind):
    return {g["id"] for g in spec["groups"] if g["kind"] == kind}


def with_part(spec, group_id, fj, name):
    broken = copy.deepcopy(spec)
    group = next(g for g in broken["groups"] if g["id"] == group_id)
    group["parts"].append({"fj": fj, "name": name})
    return broken


def test_parts_list_is_valid(spec, manifest):
    assert anatomy_parts.validate(spec, manifest) == []


def test_has_the_plans_organs_vessels_and_shells(spec):
    assert PLAN_ORGANS <= ids_of(spec, "organ")
    assert ids_of(spec, "vessel") == ROUTE_VESSELS
    assert ids_of(spec, "shell") == SHELLS


def test_codeine_journey_organs_are_group_ids(spec):
    codeine = json.loads((anatomy_parts.PARTS_FILE.parent.parent / "data" / "codeine.json").read_text())

    def organs(node):
        if isinstance(node, dict):
            for key, value in node.items():
                if key == "organ" and isinstance(value, str):
                    yield value
                else:
                    yield from organs(value)
        elif isinstance(node, list):
            for item in node:
                yield from organs(item)

    group_ids = {g["id"] for g in spec["groups"]}
    assert set(organs(codeine)) - NO_MESH <= group_ids


def test_unknown_id_fails(spec, manifest):
    errors = anatomy_parts.validate(with_part(spec, "liver", "FJ999999", "Made up"), manifest)
    assert errors == ["liver: unknown id FJ999999"]


@pytest.mark.parametrize(
    ("group_id", "fj", "name"),
    [
        ("hepatic_portal_vein", "FJ3082", "Pre-hepatic portal vein"),
        ("pancreas", "FJ2629", "Parenchyma of pancreas"),
        ("skeleton_axial", "FJ3201", "Hyoid bone"),
    ],
)
def test_known_duplicate_fails(spec, manifest, group_id, fj, name):
    errors = anatomy_parts.validate(with_part(spec, group_id, fj, name), manifest)
    assert any(f"{fj} is a known duplicate" in e for e in errors)


def test_duplicate_nobody_listed_is_caught(spec, manifest):
    # Forget that the second hyoid mesh is a duplicate, then use it: the bounds check still catches it.
    broken = with_part(spec, "skeleton_axial", "FJ3201", "Hyoid bone")
    broken["excluded"] = [e for e in broken["excluded"] if e["fj"] != "FJ3201"]
    errors = anatomy_parts.validate(broken, manifest)
    assert errors == ["FJ2772 (skeleton_axial) and FJ3201 (skeleton_axial) are the same mesh"]


def test_mesh_far_from_its_organ_fails(spec, manifest):
    # BodyParts3D tags two arteries beside the right kidney as right lung.
    broken = with_part(spec, "lung", "FJ2041", "Right anterior segmental artery")
    broken = with_part(broken, "lung", "FJ2044", "Right anterior segmental artery")
    broken["excluded"] = [e for e in broken["excluded"] if e["fj"] not in ("FJ2041", "FJ2044")]
    errors = anatomy_parts.validate(broken, manifest)
    assert errors == ["lung: FJ2041, FJ2044 lie apart from the rest of the group"]


def test_wrong_name_fails(spec, manifest):
    errors = anatomy_parts.validate(with_part(spec, "stomach", "FJ2561", "Stomach"), manifest)
    assert "stomach: FJ2561 is named 'Spleen', not 'Stomach'" in errors


def test_id_in_two_groups_fails(spec, manifest):
    errors = anatomy_parts.validate(with_part(spec, "kidney", "FJ2564", "Stomach"), manifest)
    assert errors == ["kidney: FJ2564 is already used by stomach"]


def test_fetch_rejects_a_changed_file(tmp_path, monkeypatch):
    monkeypatch.setattr(human_atlas, "CACHE_ROOT", tmp_path)
    monkeypatch.setattr(human_atlas.urllib.request, "urlopen", lambda url, timeout: io.BytesIO(b"changed upstream"))
    source = {"repository": "https://github.com/example/repo", "commit": "abc123"}
    with pytest.raises(RuntimeError, match="SHA-256"):
        human_atlas.fetch(source, "public/models/atlas.json", "0" * 64)
    assert not any(tmp_path.rglob("*.json*"))
