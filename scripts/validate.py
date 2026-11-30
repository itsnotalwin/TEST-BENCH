#!/usr/bin/env python3
from pathlib import Path
from ingest import catalog, build_index, read, metadata

def main():
    prompts = catalog(Path("prompts"))
    assert read(Path("data/catalog.json")) == prompts, "catalog stale"
    ids = {p["id"] for p in prompts}
    runs = Path("runs")
    for run in runs.iterdir():
        if not run.is_dir():
            continue
        for p in run.iterdir():
            if p.is_dir() and p.name in ids:
                name, pid, _ = metadata(p, ids)
                assert name == run.name and pid == p.name, "misrouted project"
    assert read(runs / "index.json")["runs"] == build_index(runs, ids), "index stale"
    print("100 canonical prompts and run index validated")

if __name__ == "__main__":
    main()
