"""Fetch pinned files from Human Atlas into a git-ignored cache.

Human Atlas (https://github.com/ashemag/human-atlas, MIT) ships BodyParts3D 4.0
geometry (CC BY 4.0). We read its files at one commit and check each one's
SHA-256, so a change upstream can never slip into a build unnoticed.
"""

from __future__ import annotations

import json
from pathlib import Path

import pinned

CACHE_ROOT = pinned.CACHE / "human-atlas"


def raw_url(repository: str, commit: str, path: str) -> str:
    """The raw.githubusercontent.com URL of `path` at `commit`."""
    owner_repo = repository.removeprefix("https://github.com/").strip("/")
    return f"https://raw.githubusercontent.com/{owner_repo}/{commit}/{path}"


def fetch(source: dict, path: str, sha256: str) -> Path:
    """Return the cached copy of `path`, downloading it first if needed.

    `source` is the "source" block of anatomy_parts.json. Raises if the
    download's SHA-256 differs from `sha256`.
    """
    url = raw_url(source["repository"], source["commit"], path)
    return pinned.fetch_url(url, CACHE_ROOT / source["commit"] / path, sha256)


def load_manifest(source: dict) -> dict:
    """Human Atlas's atlas.json: every part's FJ id, name, chunk and byte offsets."""
    path = fetch(source, source["manifest"], source["manifest_sha256"])
    return json.loads(path.read_text(encoding="utf-8"))
