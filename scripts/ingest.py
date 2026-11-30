#!/usr/bin/env python3
"""Safe metadata-routed, immutable per-prompt ZIP intake."""
import argparse
import json
import re
import shutil
import stat
import tempfile
import zipfile
from datetime import datetime, timezone
from pathlib import Path

RUN_RE = re.compile(r"^[a-z0-9][a-z0-9.-]{0,99}__[a-z0-9][a-z0-9.-]{0,99}__\d{4}-\d{2}-\d{2}(?:__r[1-9]\d*)?$")
PID_RE = re.compile(r"^\d{3}-[a-z0-9]+(?:-[a-z0-9]+)*$")
SLUG = re.compile(r"^[a-z0-9][a-z0-9.-]{0,99}$")
SKIP = {"__MACOSX", ".DS_Store"}
CONTRACT = "SUBMISSION CONTRACT (overrides earlier folder/output instructions): Build one finished project with index.html and local relative-path assets. Include meta.json at project root with schema_version: 1, model: your actual lowercase model slug, harness: your actual lowercase environment slug, date: actual UTC YYYY-MM-DD, version: 1, entry: \"index.html\", prompt: the exact ID below. Use unknown if identity is unavailable; do not invent it. ZIP the single project folder or its contents. Do not include scores, dependencies, secrets or other projects. Deliver the ZIP, not pasted source code."

def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")

def read(p):
    return json.loads(p.read_text(encoding="utf-8"))

def write(p, obj):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

def catalog(directory):
    rows = []
    for p in sorted(directory.glob("[0-9][0-9][0-9]-*.md")):
        if not PID_RE.fullmatch(p.stem):
            raise ValueError("invalid prompt filename: " + p.name)
        number, category, title = p.stem.split("-", 2)
        # Replace packaging-only paragraphs while preserving creative requirements.
        body = p.read_text(encoding="utf-8")
        body = re.sub(r"(?m)^Output location:.*(?:\n(?!\n).*)*", "", body)
        body = re.sub(r"(?m)^README\.md:.*(?:\n(?!\n).*)*", "", body)
        body = body.strip() + "\n\n" + CONTRACT + "\nExact prompt ID: " + p.stem
        rows.append({"id": p.stem, "number": int(number), "category": category,
                     "title": title.replace("-", " ").title(), "prompt": body})
    if [p["number"] for p in rows] != list(range(1, 101)):
        raise ValueError("expected exactly prompts 001 through 100")
    return rows

def safe_extract(path, dest):
    with zipfile.ZipFile(path) as archive:
        entries = archive.infolist()
        if len(entries) > 5000 or sum(i.file_size for i in entries) > 250 * 1024 * 1024:
            raise ValueError("ZIP exceeds 5000 entries or 250 MiB expanded")
        seen = set()
        for i in entries:
            name = i.filename
            parts = name.rstrip("/").split("/")
            if (not name or "\\" in name or any(x in ("", ".", "..") or ":" in x for x in parts)
                or any(x.startswith(".") and x != ".DS_Store" for x in parts)
                or any(x in ("node_modules", "__pycache__") for x in parts)
                or stat.S_ISLNK(i.external_attr >> 16) or i.flag_bits & 1):
                raise ValueError("unsafe ZIP entry: " + name)
            key = name.rstrip("/").casefold()
            if key in seen:
                raise ValueError("duplicate ZIP entry: " + name)
            seen.add(key)
        archive.extractall(dest)

def metadata(source, ids):
    m = read(source / "meta.json")
    if not isinstance(m, dict) or type(m.get("schema_version")) is not int or m["schema_version"] != 1:
        raise ValueError("meta.json needs schema_version 1")
    model, harness, date, version, pid = (m.get(k) for k in ("model", "harness", "date", "version", "prompt"))
    if not all(isinstance(x, str) and SLUG.fullmatch(x) for x in (model, harness)):
        raise ValueError("model and harness must be lowercase slugs")
    if not isinstance(date, str) or datetime.strptime(date, "%Y-%m-%d").date().isoformat() != date:
        raise ValueError("date must be YYYY-MM-DD")
    if type(version) is not int or not 1 <= version <= 999:
        raise ValueError("version must be a positive integer up to 999")
    if not isinstance(pid, str) or pid not in ids:
        raise ValueError("unknown prompt: use its exact 001-... through 100-... ID")
    if m.get("entry") != "index.html" or not (source / "index.html").is_file():
        raise ValueError("index.html must be at project root")
    if "scores" in m or (source / "scores.json").exists():
        raise ValueError("scores are organizer-owned")
    name = f"{model}__{harness}__{date}" + (f"__r{version}" if version > 1 else "")
    return name, pid, {"run": name, "model": model, "harness": harness, "date": date, "rep": version}

def ingest_zip(path, runs, ids):
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp)
        safe_extract(path, root)
        candidates = [p for p in root.rglob("meta.json") if not any(x in SKIP for x in p.relative_to(root).parts)]
        if len(candidates) != 1:
            raise ValueError("ZIP must contain exactly one project meta.json")
        source = candidates[0].parent
        if source != root and (source.parent != root or any(p != source and p.name not in SKIP for p in root.iterdir())):
            raise ValueError("use a flat archive or one wrapper folder")
        name, pid, info = metadata(source, ids)
        run = runs / name
        dest = run / pid
        if dest.exists():
            raise ValueError("output already exists; choose a new version for a rerun")
        run.mkdir(exist_ok=True)
        shutil.copytree(source, dest, ignore=shutil.ignore_patterns(*SKIP))
        if not (run / "run.json").exists():
            write(run / "run.json", info)

def ingest_scores(path, runs, ids):
    name = path.name[:-len(".scores.json")]
    if not RUN_RE.fullmatch(name) or not (runs / name / "run.json").is_file():
        raise ValueError("unknown run for score file")
    run = runs / name
    data = read(path)
    if not isinstance(data, dict) or not isinstance(data.get("scores"), dict):
        raise ValueError("expected scores object")
    for pid, score in data["scores"].items():
        if pid not in ids or not (run / pid / "index.html").is_file():
            raise ValueError("score has no matching imported output: " + pid)
        subs = score.get("subs") if isinstance(score, dict) else None
        if not isinstance(subs, list) or len(subs) != 5 or any(type(x) is not int or x not in (0,1,2) for x in subs):
            raise ValueError("five integer subscores from 0 to 2 required")
    target = run / "scores.json"
    old = read(target) if target.exists() else {"run": name, "scores": {}}
    old["scores"].update({p: {"subs": v["subs"], "notes": str(v.get("notes", ""))} for p,v in data["scores"].items()})
    write(target, old)

def build_index(runs, ids):
    rows = []
    for d in sorted(runs.iterdir()):
        if not d.is_dir() or not RUN_RE.fullmatch(d.name) or not (d / "run.json").is_file():
            continue
        info = read(d / "run.json")
        outputs = {p.name: p.name + "/index.html" for p in sorted(d.iterdir())
                   if p.name in ids and (p / "index.html").is_file()}
        scores = read(d / "scores.json").get("scores", {}) if (d / "scores.json").exists() else {}
        scores = {k:v for k,v in scores.items() if k in outputs}
        totals = [sum(v["subs"]) for v in scores.values()]
        rows.append({**info, "outputs": outputs, "scores": scores, "scored": len(totals),
                     "avg": round(sum(totals)/len(totals), 2) if totals else None})
    return rows

def reject(path, inbox, error):
    dest = inbox / "rejected"
    dest.mkdir(exist_ok=True)
    target = dest / path.name
    n = 2
    while target.exists():
        target = dest / (path.stem + "-" + str(n) + path.suffix)
        n += 1
    shutil.move(str(path), str(target))
    (dest / (target.name + ".errors.txt")).write_text(str(error) + "\n", encoding="utf-8")
    print("Rejected", path.name, ":", error)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--inbox", default="inbox")
    ap.add_argument("--runs", default="runs")
    ap.add_argument("--prompts", default="prompts")
    ap.add_argument("--catalog", default="data/catalog.json")
    a = ap.parse_args()
    inbox, runs = Path(a.inbox), Path(a.runs)
    inbox.mkdir(exist_ok=True)
    runs.mkdir(exist_ok=True)
    prompts = catalog(Path(a.prompts))
    ids = {p["id"] for p in prompts}
    write(Path(a.catalog), prompts)
    files = sorted(p for p in inbox.iterdir() if p.is_file())
    jobs = [(p, ingest_zip) for p in files if p.suffix.lower() == ".zip"]
    jobs += [(p, ingest_scores) for p in files if p.name.endswith(".scores.json")]
    for path, fn in jobs:
        try:
            fn(path, runs, ids)
        except (ValueError, KeyError, TypeError, OSError, RuntimeError, zipfile.BadZipFile, NotImplementedError) as e:
            reject(path, inbox, e)
        else:
            path.unlink()
            print("Imported", path.name)
    rows = build_index(runs, ids)
    index = runs / "index.json"
    if not index.exists() or read(index).get("runs") != rows:
        write(index, {"generated_at": now(), "runs": rows})

if __name__ == "__main__":
    main()
