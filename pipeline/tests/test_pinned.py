"""Downloads are pinned: only the bytes that were named ever reach a build."""

from __future__ import annotations

import hashlib
import io

import pytest

import pinned

WANTED = b"the file that was pinned"
SHA256 = hashlib.sha256(WANTED).hexdigest()


def serve(monkeypatch, body: bytes) -> list[str]:
    asked = []

    def urlopen(url, timeout):
        asked.append(url)
        return io.BytesIO(body)

    monkeypatch.setattr(pinned.urllib.request, "urlopen", urlopen)
    return asked


def test_a_file_is_downloaded_once(tmp_path, monkeypatch):
    asked = serve(monkeypatch, WANTED)
    dest = tmp_path / "deep" / "file.bin"
    assert pinned.fetch_url("https://example.org/file.bin", dest, SHA256) == dest
    assert pinned.fetch_url("https://example.org/file.bin", dest, SHA256).read_bytes() == WANTED
    assert asked == ["https://example.org/file.bin"]


def test_a_cached_file_that_is_not_the_pinned_one_is_fetched_again(tmp_path, monkeypatch):
    asked = serve(monkeypatch, WANTED)
    dest = tmp_path / "file.bin"
    dest.write_bytes(b"left over from an older pin")
    assert pinned.fetch_url("https://example.org/file.bin", dest, SHA256).read_bytes() == WANTED
    assert len(asked) == 1


def test_a_download_that_differs_is_refused_and_nothing_is_kept(tmp_path, monkeypatch):
    serve(monkeypatch, b"changed upstream")
    with pytest.raises(RuntimeError, match="SHA-256"):
        pinned.fetch_url("https://example.org/file.bin", tmp_path / "file.bin", SHA256)
    assert list(tmp_path.iterdir()) == []
