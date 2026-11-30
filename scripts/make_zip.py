#!/usr/bin/env python3
"""Validate a run folder and package it as dist/<run-folder>.zip, ready to upload to inbox/.

Usage: python scripts/make_zip.py path/to/<model>__<harness>__<YYYY-MM-DD>
"""
import sys
import zipfile
from pathlib import Path

from ingest import SKIP, check_run, load_prompt_ids

def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    run = Path(sys.argv[1]).resolve()
    errors = check_run(run, load_prompt_ids("data/prompts.json"))
    if errors:
        print("\n".join(errors))
        sys.exit(1)
    out = Path("dist") / f"{run.name}.zip"
    out.parent.mkdir(exist_ok=True)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for f in run.rglob("*"):
            if f.is_file() and not any(part in SKIP for part in f.parts):
                z.write(f, Path(run.name) / f.relative_to(run))
    print(f"wrote {out}; upload it to inbox/ on GitHub")

if __name__ == "__main__":
    main()
