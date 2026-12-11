"""Build data/atlas.json for the Drug Metabolism Atlas.

Step 0 stub: it fetches nothing and writes nothing. Step 4 fills it in.
Every value it eventually writes must carry a source and a date, and no
DrugBank data may be used.

Run from the repo root:  uv run --project pipeline pipeline/build_atlas.py
"""

from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "data"
OUTPUT = DATA_DIR / "atlas.json"


def main() -> int:
    print(f"build_atlas: stub, nothing built yet (future output: {OUTPUT.relative_to(REPO_ROOT)})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
