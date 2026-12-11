"""Fetch pinned files from Human Atlas into a git-ignored cache.

Human Atlas (https://github.com/ashemag/human-atlas, MIT) ships BodyParts3D 4.0
geometry (CC BY 4.0). We read its files at one commit and check each one's
SHA-256, so a change upstream can never slip into a build unnoticed.
"""

from __future__ import annotations

import hashlib
import json
import shutil
import urllib.request
from pathlib import Path

CACHE_ROOT = Path(__file__).resolve().parent / ".cache" / "human-atlas"


def raw_url(repository: str, commit: str, path: str) -> str:
    """The raw.githubusercontent.com URL of `path` at `commit`."""
    owner_repo = repository.removeprefix("https://github.com/").strip("/")
    return f"https://raw.githubusercontent.com/{owner_repo}/{commit}/{path}"


def sha256_of(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def fetch(source: dict, path: str, sha256: str) -> Path:
    """Return the cached copy of `path`, downloading it first if needed.

    `source` is the "source" block of anatomy_parts.json. Raises if the
    download's SHA-256 differs from `sha256`.
    """
    dest = CACHE_ROOT / source["commit"] / path
    if dest.is_file() and sha256_of(dest) == sha256:
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    partial = dest.with_name(dest.name + ".part")
    url = raw_url(source["repository"], source["commit"], path)
    with urllib.request.urlopen(url, timeout=120) as response, partial.open("wb") as f:
        shutil.copyfileobj(response, f)
    got = sha256_of(partial)
    if got != sha256:
        partial.unlink()
        raise RuntimeError(f"{url}: SHA-256 is {got}, expected {sha256}")
    partial.replace(dest)
    return dest


def load_manifest(source: dict) -> dict:
    """Human Atlas's atlas.json: every part's FJ id, name, chunk and byte offsets."""
    path = fetch(source, source["manifest"], source["manifest_sha256"])
    return json.loads(path.read_text(encoding="utf-8"))
