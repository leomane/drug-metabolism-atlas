"""Download a file once, and only ever build from the bytes that were pinned.

Everything the pipeline reads from outside the repo is named with its SHA-256
beside it. A file is kept in the git-ignored cache only if it matches, so a
change upstream can never slip into a build unnoticed.
"""

from __future__ import annotations

import hashlib
import shutil
import urllib.request
from pathlib import Path

CACHE = Path(__file__).resolve().parent / ".cache"


def sha256_of(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def fetch_url(url: str, dest: Path, sha256: str) -> Path:
    """Return `dest`, downloading `url` into it first unless it is already
    there with this SHA-256. Raises, and keeps nothing, if the download differs."""
    if dest.is_file() and sha256_of(dest) == sha256:
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    partial = dest.with_name(dest.name + ".part")
    with urllib.request.urlopen(url, timeout=120) as response, partial.open("wb") as f:
        shutil.copyfileobj(response, f)
    got = sha256_of(partial)
    if got != sha256:
        partial.unlink()
        raise RuntimeError(f"{url}: SHA-256 is {got}, expected {sha256}")
    partial.replace(dest)
    return dest
