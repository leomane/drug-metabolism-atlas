"""Step 0: the pipeline stub runs, and its paths point into this repo."""

import build_atlas


def test_stub_runs_and_targets_data_folder(capsys):
    assert build_atlas.main() == 0
    assert "stub" in capsys.readouterr().out

    # The future output sits in the repo's data/ folder, beside codeine.json.
    assert build_atlas.OUTPUT == build_atlas.REPO_ROOT / "data" / "atlas.json"
    assert (build_atlas.DATA_DIR / "codeine.json").is_file()
