#!/usr/bin/env python3
"""Validate prompts, run folders and runs/index.json. Run in CI on pull requests."""
import json
import sys
from pathlib import Path

from ingest import RUN_RE, build_index, check_run

def main():
    errors = []
    prompts = json.loads(Path("data/prompts.json").read_text(encoding="utf-8"))
    ids = [p.get("id") for p in prompts]
    if len(ids) != len(set(ids)):
        errors.append("duplicate prompt ids")
    for p in prompts:
        for key in ("id", "category", "difficulty", "title", "prompt"):
            if not p.get(key):
                errors.append(f"{p.get('id', '?')}: missing {key}")
        if p.get("difficulty") not in ("easy", "medium", "hard"):
            errors.append(f"{p.get('id', '?')}: difficulty must be easy, medium or hard")

    prompt_ids = set(ids)
    runs = Path("runs")
    for d in sorted(p for p in runs.iterdir() if p.is_dir()) if runs.exists() else []:
        if RUN_RE.match(d.name):
            errors += [f"{d.name}: {e}" for e in check_run(d, prompt_ids)]

    index_path = runs / "index.json"
    existing = json.loads(index_path.read_text(encoding="utf-8")).get("runs", []) if index_path.exists() else []
    if existing != build_index(runs):
        errors.append("runs/index.json is out of date; run scripts/ingest.py")

    for e in errors:
        print(f"::error::{e}")
    print(f"{len(prompts)} prompts, {len(errors)} problems")
    sys.exit(1 if errors else 0)

if __name__ == "__main__":
    main()
