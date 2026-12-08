#!/usr/bin/env python3
"""Safe metadata-routed, immutable per-prompt ZIP intake."""
import argparse
import json
import math
import html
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

# Explicit organizer alias: gemini-chat is the same harness as gemini-web.
def canonical_harness(value):
    return "gemini-web" if value == "gemini-chat" else value

# Organizer-confirmed model identity, 2026-12-08.
def canonical_model(value):
    return "muse-ember-1.1" if value in ("stealth-tinsel-alpha", "tinsel-alpha") else value

RUBRIC_IDS = tuple(a['id'] for a in json.loads((Path(__file__).resolve().parents[1] / 'data/rubric.json').read_text(encoding='utf-8'))['axes'])


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")

def read(p):
    return json.loads(p.read_bytes())  # JSON supports UTF-8/UTF-16 BOMs; validation is unchanged.

def write(p, obj):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

def catalog(directory):
    rows = []
    for p in sorted(directory.glob("[0-9][0-9][0-9]-*.md")):
        if not PID_RE.fullmatch(p.stem):
            raise ValueError("invalid prompt filename: " + p.name)
        number, category, title = p.stem.split("-", 2)
        body = p.read_text(encoding="utf-8").strip()
        expected = f"**{number}__MODEL_SLUG__HARNESS_SLUG__RUN_DATE__v1**"
        if (body.count("## Submission contract — mandatory") != 1
            or expected not in body or f'"prompt": "{p.stem}"' not in body):
            raise ValueError("missing or mismatched submission contract: " + p.name)
        rows.append({"id": p.stem, "number": int(number), "category": category,
                     "title": title.replace("-", " ").title(), "prompt": body})
    if [p["number"] for p in rows] != list(range(1, 101)):
        raise ValueError("expected exactly prompts 001 through 100")
    return rows

def safe_extract(path, dest):
    """Accept Windows-created ZIP separators only after strict path validation."""
    with zipfile.ZipFile(path) as archive:
        entries = archive.infolist()
        if len(entries) > 5000 or sum(i.file_size for i in entries) > 250 * 1024 * 1024:
            raise ValueError("ZIP exceeds 5000 entries or 250 MiB expanded")
        seen, validated = set(), []
        # Validate every normalized name before extracting any data.
        for entry in entries:
            name = entry.filename.replace("\\", "/")
            parts = name.rstrip("/").split("/")
            if (not name or any(x in ("", ".", "..") or ":" in x for x in parts)
                or any(x.startswith(".") and x != ".DS_Store" and not
                       (x == ".gitkeep" and j == len(parts)-1 and entry.file_size == 0 and not name.endswith("/"))
                       for j, x in enumerate(parts))
                or any(x in ("node_modules", "__pycache__") for x in parts)
                or stat.S_ISLNK(entry.external_attr >> 16) or entry.flag_bits & 1):
                raise ValueError("unsafe ZIP entry: " + entry.filename)
            key = name.rstrip("/").casefold()
            if key in seen:
                raise ValueError("duplicate ZIP entry after separator normalization: " + name)
            seen.add(key)
            validated.append((entry, parts, name.endswith("/")))
        for entry, parts, directory in validated:
            target = dest.joinpath(*parts)
            if directory:
                target.mkdir(parents=True, exist_ok=True)
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                with archive.open(entry) as source, target.open("xb") as output:
                    shutil.copyfileobj(source, output)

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
    model = canonical_model(model)
    harness = canonical_harness(harness)
    name = f"{model}__{harness}__{date}" + (f"__r{version}" if version > 1 else "")
    return name, pid, {"run": name, "model": model, "harness": harness, "date": date, "rep": version}

def ingest_zip(path, runs, ids):
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp)
        safe_extract(path, root)
        candidates = [p for p in root.rglob("meta.json") if not any(x in SKIP for x in p.relative_to(root).parts)]
        # The DSH workspace export has a prompt manifest plus one final submission.
        # Accept only the verified Tinsel/Muse layout, never choose between arbitrary metadata.
        wrapped = False
        if len(candidates) == 2:
            visible = [p for p in root.iterdir() if p.name not in SKIP]
            if len(visible) == 1 and visible[0].is_dir():
                workspace = visible[0]
                source = workspace / "submission"
                if set(candidates) == {workspace / "meta.json", source / "meta.json"}:
                    manifest, final = read(workspace / "meta.json"), read(source / "meta.json")
                    if (isinstance(manifest, dict) and isinstance(final, dict)
                        and manifest.get("promptId") == final.get("prompt")
                        and canonical_model(final.get("model")) == "muse-ember-1.1"
                        and final.get("harness") == "dsh"):
                        wrapped = True
        if not wrapped:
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
        shutil.copytree(source, dest, ignore=shutil.ignore_patterns(*SKIP, ".gitkeep"))
        # Canonicalize metadata only; project code and assets remain byte-identical.
        saved_meta = read(dest / "meta.json")
        if saved_meta["harness"] != info["harness"] or saved_meta["model"] != info["model"]:
            saved_meta["harness"] = info["harness"]
            saved_meta["model"] = info["model"]
            write(dest / "meta.json", saved_meta)
        if not (run / "run.json").exists():
            write(run / "run.json", info)
        return wrapped

def normalize_score(score):
    if not isinstance(score, dict):
        raise ValueError("score must be an object")
    if score.get("rubric_version") == 2:
        axes = score.get("axes")
        if not isinstance(axes, dict) or set(axes) != set(RUBRIC_IDS):
            raise ValueError("rubric v2 requires all 12 named axes")
        for v in axes.values():
            if type(v) not in (int, float) or not math.isfinite(v) or not 0 <= v <= 10 or v * 2 != int(v * 2):
                raise ValueError("axis scores must be 0–10 in half-point steps")
        return {"rubric_version": 2, "axes": {k: axes[k] for k in RUBRIC_IDS}, "notes": str(score.get("notes", ""))}
    if score.get("rubric_version") not in (None, 1):
        raise ValueError("unsupported rating rubric version")
    subs = score.get("subs")
    if not isinstance(subs, list) or len(subs) != 5 or any(type(v) is not int or v not in (0,1,2) for v in subs):
        raise ValueError("legacy ratings require five 0–2 integer subscores")
    return {"subs": subs, "notes": str(score.get("notes", ""))}

def modern_total(score):
    if score.get("rubric_version") != 2:
        return None
    axes = normalize_score(score)["axes"]
    return round(sum(axes.values()) / len(RUBRIC_IDS) + 1e-10, 2)

def build_title(path):
    with path.open(encoding="utf-8", errors="replace") as f:
        head = f.read(65536)
    match = re.search(r"<title\b[^>]*>(.*?)</title\s*>", head, re.I | re.S)
    return re.sub(r"\s+", " ", html.unescape(match.group(1))).strip()[:160] if match else ""

def ingest_scores(path, runs, ids):
    name = path.name[:-len(".scores.json")]
    if not RUN_RE.fullmatch(name):
        raise ValueError("unknown run for score file")
    name = name.replace("__gemini-chat__", "__gemini-web__")
    if not (runs / name / "run.json").is_file():
        raise ValueError("unknown run for score file")
    run = runs / name
    data = read(path)
    if not isinstance(data, dict) or not isinstance(data.get("scores"), dict):
        raise ValueError("expected scores object")
    for pid, score in data["scores"].items():
        if pid not in ids or not (run / pid / "index.html").is_file():
            raise ValueError("score has no matching imported output: " + pid)
        normalize_score(score)
    target = run / "scores.json"
    old = read(target) if target.exists() else {"run": name, "scores": {}}
    old["scores"].update({p: normalize_score(v) for p,v in data["scores"].items()})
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
        totals = [v for s in scores.values() if (v := modern_total(s)) is not None]
        titles = {pid: title for pid, rel in outputs.items() if (title := build_title(d / rel))}
        legacy_scored = sum(1 for s in scores.values() if s.get("rubric_version") != 2)
        previews = {}
        for pid in outputs:
            preview_dir = runs.parent / "previews" / d.name / pid
            if all((preview_dir / file).is_file() and (preview_dir / file).stat().st_size > 0
                   for file in ("desktop.webp", "thumb.webp")):
                prefix = f"previews/{d.name}/{pid}/"
                previews[pid] = {"small": prefix + "thumb.webp", "large": prefix + "desktop.webp"}
        rows.append({**info, "outputs": outputs, "titles": titles, "previews": previews, "scores": scores, "scored": len(totals), "legacy_scored": legacy_scored,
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

def archive_recovered(path, inbox):
    dest = inbox / "recovered"
    dest.mkdir(exist_ok=True)
    target = dest / path.name
    n = 2
    while target.exists() or (dest / (target.name + ".errors.txt")).exists():
        target = dest / (path.stem + "-" + str(n) + path.suffix)
        n += 1
    sidecar = path.with_name(path.name + ".errors.txt")
    shutil.move(str(path), str(target))
    if sidecar.exists():
        shutil.move(str(sidecar), str(dest / (target.name + ".errors.txt")))

def recover_rejected(inbox, runs, ids):
    """Retry only known recoverable encoding and placeholder rejections.
    Retain original archives and rejection evidence; leave failures untouched.
    """
    for path in sorted((inbox / "rejected").glob("*.zip")):
        sidecar = path.with_name(path.name + ".errors.txt")
        if not sidecar.is_file():
            continue
        error = sidecar.read_text(encoding="utf-8")
        if not ("Unexpected UTF-8 BOM" in error or
                "'utf-8' codec can't decode byte 0xff in position 0" in error or
                (error.startswith("unsafe ZIP entry: ") and error.rstrip().endswith("/.gitkeep"))):
            continue
        try:
            ingest_zip(path, runs, ids)
        except (ValueError, KeyError, TypeError, OSError, RuntimeError, zipfile.BadZipFile, NotImplementedError) as exc:
            print("Still rejected", path.name, ":", exc)
        else:
            archive_recovered(path, inbox)
            print("Recovered", path.name)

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
            wrapped = fn(path, runs, ids)
        except (ValueError, KeyError, TypeError, OSError, RuntimeError, zipfile.BadZipFile, NotImplementedError) as e:
            reject(path, inbox, e)
        else:
            if wrapped:
                archive_recovered(path, inbox)
            else:
                path.unlink()
            print("Imported", path.name)
    recover_rejected(inbox, runs, ids)
    rows = build_index(runs, ids)
    index = runs / "index.json"
    if not index.exists() or read(index).get("runs") != rows:
        write(index, {"generated_at": now(), "runs": rows})

if __name__ == "__main__":
    main()
