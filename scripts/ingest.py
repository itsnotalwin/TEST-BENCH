#!/usr/bin/env python3
"""Ingest run zips and score files from inbox/ into runs/, then rebuild runs/index.json.

Inbox contents:
  <run-folder>.zip          a run folder containing prompt outputs (+ optional scores.json)
  <run-folder>.scores.json  scores for a run that already exists in runs/

Anything that fails validation is moved to inbox/rejected/ with a .errors.txt note.
"""
import argparse
import json
import re
import shutil
import tempfile
import zipfile
from datetime import datetime, timezone
from pathlib import Path

RUN_RE = re.compile(
    r"^(?P<model>[a-z0-9][a-z0-9.-]*)__(?P<harness>[a-z0-9][a-z0-9.-]*)__"
    r"(?P<date>\d{4}-\d{2}-\d{2})(?:__r(?P<rep>\d+))?$"
)
FILE_RE = re.compile(r"^(?P<pid>[a-z]+-\d{2,3})\.html$")
DIR_RE = re.compile(r"^(?P<pid>[a-z]+-\d{2,3})$")
SKIP = {"__MACOSX", ".DS_Store"}


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def load_prompt_ids(path):
    return {p["id"] for p in json.loads(Path(path).read_text(encoding="utf-8"))}


def validate_scores(data, prompt_ids):
    scores = data.get("scores") if isinstance(data, dict) else None
    if not isinstance(scores, dict):
        return ['scores file needs a "scores" object']
    errors = []
    for pid, v in scores.items():
        subs = v.get("subs") if isinstance(v, dict) else None
        if pid not in prompt_ids:
            errors.append(f"score for unknown prompt: {pid}")
        elif not isinstance(subs, list) or len(subs) != 5 or any(
            not isinstance(x, int) or isinstance(x, bool) or x not in (0, 1, 2) for x in subs
        ):
            errors.append(f"bad subs for {pid}: need 5 integers, each 0, 1 or 2")
    return errors


def check_run(run_dir, prompt_ids):
    if not RUN_RE.match(run_dir.name):
        return [f"folder name must be <model>__<harness>__<YYYY-MM-DD>[__rN], got: {run_dir.name}"]
    errors, outputs = [], 0
    for child in sorted(run_dir.iterdir()):
        if child.name in SKIP:
            continue
        if child.is_file() and child.suffix == ".html":
            fm = FILE_RE.match(child.name)
            if not fm:
                errors.append(f"bad output file name: {child.name} (use <prompt-id>.html)")
            elif fm["pid"] not in prompt_ids:
                errors.append(f"unknown prompt id in {child.name}")
            else:
                outputs += 1
        elif child.is_dir():
            dm = DIR_RE.match(child.name)
            if not dm or dm["pid"] not in prompt_ids:
                errors.append(f"bad output folder: {child.name}")
            elif not (child / "index.html").exists():
                errors.append(f"{child.name}/ needs an index.html")
            else:
                outputs += 1
    if outputs == 0:
        errors.append("no prompt outputs found")
    sc = run_dir / "scores.json"
    if sc.exists():
        try:
            errors += validate_scores(json.loads(sc.read_text(encoding="utf-8")), prompt_ids)
        except json.JSONDecodeError as e:
            errors.append(f"scores.json is not valid JSON: {e}")
    return errors


def safe_extract(zip_path, dest):
    root = dest.resolve()
    with zipfile.ZipFile(zip_path) as z:
        for name in z.namelist():
            if not (dest / name).resolve().is_relative_to(root):
                raise ValueError(f"unsafe path in zip: {name}")
        z.extractall(dest)


def locate_run(zip_path, tmp):
    entries = [p for p in tmp.iterdir() if p.name not in SKIP]
    if len(entries) == 1 and entries[0].is_dir():
        return entries[0]
    run_dir = tmp / zip_path.stem  # flat zip: wrap files in a folder named after the zip
    run_dir.mkdir()
    for p in entries:
        shutil.move(str(p), str(run_dir / p.name))
    return run_dir


def ingest_zip(zip_path, runs_dir, prompt_ids):
    with tempfile.TemporaryDirectory() as t:
        tmp = Path(t)
        try:
            safe_extract(zip_path, tmp)
        except (zipfile.BadZipFile, ValueError) as e:
            return [str(e)]
        run_dir = locate_run(zip_path, tmp)
        if run_dir.name != zip_path.stem:
            return [f"zip name {zip_path.name} does not match folder {run_dir.name}"]
        errors = check_run(run_dir, prompt_ids)
        if errors:
            return errors
        dest = runs_dir / run_dir.name
        if dest.exists():
            return [f"run already exists: {dest.name} (use a __rN suffix for reruns)"]
        shutil.copytree(run_dir, dest, ignore=shutil.ignore_patterns(*SKIP))
    if not (dest / "run.json").exists():
        m = RUN_RE.match(dest.name).groupdict()
        meta = {"run": dest.name, **m, "rep": int(m["rep"] or 1), "ingested_at": now()}
        (dest / "run.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    return []


def ingest_scores(json_path, runs_dir, prompt_ids):
    run_name = json_path.name[: -len(".scores.json")]
    if not RUN_RE.match(run_name):
        return [f"scores file must be named <run-folder>.scores.json, got {json_path.name}"]
    run_dir = runs_dir / run_name
    if not run_dir.is_dir():
        return [f"no such run to score: {run_name}"]
    try:
        data = json.loads(json_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        return [f"invalid JSON: {e}"]
    errors = validate_scores(data, prompt_ids)
    if errors:
        return errors
    target = run_dir / "scores.json"
    existing = json.loads(target.read_text(encoding="utf-8")) if target.exists() else {"scores": {}}
    existing["scores"].update(data["scores"])
    existing["run"] = run_name
    existing["updated_at"] = now()
    target.write_text(json.dumps(existing, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    return []


def build_index(runs_dir):
    runs = []
    for d in sorted(p for p in runs_dir.iterdir() if p.is_dir()):
        m = RUN_RE.match(d.name)
        if not m:
            continue
        outputs = {}
        for child in sorted(d.iterdir()):
            fm = FILE_RE.match(child.name)
            if child.is_file() and fm:
                outputs[fm["pid"]] = child.name
            elif child.is_dir() and DIR_RE.match(child.name) and (child / "index.html").exists():
                outputs[child.name] = f"{child.name}/index.html"
        scores = {}
        sc = d / "scores.json"
        if sc.exists():
            scores = json.loads(sc.read_text(encoding="utf-8")).get("scores", {})
        scores = {k: v for k, v in scores.items() if k in outputs}
        totals = [sum(v["subs"]) for v in scores.values()]
        runs.append({
            "run": d.name,
            **m.groupdict(),
            "rep": int(m["rep"] or 1),
            "outputs": outputs,
            "scores": scores,
            "scored": len(totals),
            "avg": round(sum(totals) / len(totals), 2) if totals else None,
        })
    return runs


def write_index(runs_dir):
    runs = build_index(runs_dir)
    out = {"generated_at": now(), "runs": runs}
    (runs_dir / "index.json").write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")
    return runs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--inbox", default="inbox")
    ap.add_argument("--runs", default="runs")
    ap.add_argument("--prompts", default="data/prompts.json")
    a = ap.parse_args()
    inbox, runs = Path(a.inbox), Path(a.runs)
    runs.mkdir(exist_ok=True)
    inbox.mkdir(exist_ok=True)
    prompt_ids = load_prompt_ids(a.prompts)

    jobs = [(p, ingest_zip) for p in sorted(inbox.glob("*.zip"))]
    jobs += [(p, ingest_scores) for p in sorted(inbox.glob("*.scores.json"))]
    for path, fn in jobs:
        errors = fn(path, runs, prompt_ids)
        if errors:
            rejected = inbox / "rejected"
            rejected.mkdir(exist_ok=True)
            shutil.move(str(path), str(rejected / path.name))
            (rejected / (path.name + ".errors.txt")).write_text("\n".join(errors) + "\n", encoding="utf-8")
            for e in errors:
                print(f"::error file={path.name}::{e}")
            print(f"rejected {path.name}")
        else:
            path.unlink()
            print(f"ingested {path.name}")

    write_index(runs)
    print("index rebuilt")


if __name__ == "__main__":
    main()
