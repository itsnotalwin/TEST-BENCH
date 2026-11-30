#!/usr/bin/env python3
"""Package a single project with meta.json and index.html."""
from pathlib import Path
from ingest import catalog, metadata, SKIP
import sys, zipfile
p = Path(sys.argv[1]).resolve()
metadata(p, {r["id"] for r in catalog(Path("prompts"))})
out = Path("dist") / (p.name + ".zip")
out.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(p.rglob("*")):
        if f.is_symlink():
            raise ValueError("symlink not allowed")
        if f.is_file() and not any(x in SKIP for x in f.relative_to(p).parts):
            z.write(f, Path(p.name) / f.relative_to(p))
print(out)
