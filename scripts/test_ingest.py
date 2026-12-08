import tempfile
import unittest
import zipfile
from pathlib import Path
from ingest import catalog, ingest_zip, build_index, write, ingest_scores, RUBRIC_IDS, normalize_score, recover_rejected
import json

class Intake(unittest.TestCase):
    def test_catalog(self):
        rows = catalog(Path("prompts"))
        self.assertEqual(len(rows), 100)
        for p in rows:
            self.assertIn(f"**{p['number']:03d}__MODEL_SLUG__HARNESS_SLUG__RUN_DATE__v1**", p["prompt"])
            self.assertIn(f'"prompt": "{p["id"]}"', p["prompt"])
            self.assertEqual(p["prompt"].count("## Submission contract — mandatory"), 1)
            self.assertNotIn("{model}-{harness}", p["prompt"])
    def test_import_duplicate_and_scores(self):
        with tempfile.TemporaryDirectory() as t:
            root = Path(t)
            runs = root / "runs"
            runs.mkdir()
            ids = {"001-monochrome-photography-portfolio", "002-monochrome-architecture-studio"}
            meta = {"schema_version":1,"model":"test-model","harness":"test","date":"2026-11-30","version":1,"entry":"index.html","prompt":sorted(ids)[0]}
            for i, pid in enumerate(sorted(ids)):
                meta["prompt"] = pid
                z = root / f"anything-{i}.ZIP"
                with zipfile.ZipFile(z,"w") as a:
                    prefix = "wrapper/" if i else ""
                    a.writestr(prefix+"meta.json",json.dumps(meta))
                    a.writestr(prefix+"index.html","<!doctype html><title>Test</title>")
                ingest_zip(z,runs,ids)
                with self.assertRaises(ValueError):
                    ingest_zip(z,runs,ids)
            rows = build_index(runs,ids)
            self.assertEqual(len(rows),1)
            self.assertEqual(len(rows[0]["outputs"]),2)
            s = root / (rows[0]["run"]+".scores.json")
            write(s,{"scores":{sorted(ids)[0]:{"subs":[2,2,2,2,2]}}})
            ingest_scores(s,runs,ids)
            self.assertIsNone(build_index(runs,ids)[0]["avg"])
            self.assertEqual(build_index(runs,ids)[0]["legacy_scored"],1)
            new = {"rubric_version":2,"axes":{k:8.5 for k in RUBRIC_IDS},"notes":"tested"}
            write(s,{"scores":{sorted(ids)[1]:new}})
            ingest_scores(s,runs,ids)
            row = build_index(runs,ids)[0]
            self.assertEqual(row["avg"],8.5)
            self.assertEqual(row["scored"],1)
            self.assertEqual(row["legacy_scored"],1)
            self.assertEqual(row["titles"][sorted(ids)[0]],"Test")
            self.assertEqual(row["scores"][sorted(ids)[1]],new)
            self.assertEqual(row["previews"],{})
            preview = root / "previews" / row["run"] / sorted(ids)[0]
            preview.mkdir(parents=True)
            (preview / "desktop.webp").write_bytes(b"derived test fixture")
            self.assertEqual(build_index(runs,ids)[0]["previews"],{})
            (preview / "thumb.webp").write_bytes(b"derived test fixture")
            self.assertEqual(build_index(runs,ids)[0]["previews"][sorted(ids)[0]]["small"],f"previews/{row['run']}/{sorted(ids)[0]}/thumb.webp")
            for bad in (11,True,3.2,float("nan")):
                invalid = {**new,"axes":{**new["axes"],RUBRIC_IDS[0]:bad}}
                with self.assertRaises(ValueError):
                    normalize_score(invalid)
            with self.assertRaises(ValueError):
                normalize_score({"rubric_version":2,"axes":{}})
    def test_windows_zip_separators(self):
        """Windows ZIP path separators work, without allowing traversal or collisions."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            runs = root / "runs"
            runs.mkdir()
            pid = "001-monochrome-photography-portfolio"
            prefix = "001__recovered-test__opencode__2026-11-30__v1"
            meta = {"schema_version":1,"model":"recovered-test","harness":"opencode",
                    "date":"2026-11-30","version":1,"entry":"index.html","prompt":pid}
            zip_path = root / "windows.zip"
            with zipfile.ZipFile(zip_path,"w",compression=zipfile.ZIP_DEFLATED) as archive:
                archive.writestr(prefix + "\\index.html","<!doctype html><title>Recovered</title>")
                archive.writestr(prefix + "\\meta.json",json.dumps(meta))
            ingest_zip(zip_path, runs, {pid})
            self.assertTrue((runs / "recovered-test__opencode__2026-11-30" / pid / "index.html").is_file())
            self.assertEqual(build_index(runs,{pid})[0]["titles"][pid],"Recovered")
            cases = [
                ("wrapper\\..\\escape.txt", "bad"),
                ("\\absolute.txt","bad"),
                ("wrapper\\index.html","first"),
                ("wrapper/index.html","second"),
            ]
            for i, extra in enumerate((cases[:1], cases[1:2], cases[2:])):
                bad = root / f"unsafe-{i}.zip"
                with zipfile.ZipFile(bad,"w") as archive:
                    for filename, body in extra:
                        archive.writestr(filename,body)
                with self.assertRaises(ValueError):
                    ingest_zip(bad, runs, {pid})
            self.assertFalse((root / "escape.txt").exists())
    def test_canonical_gemini_harness(self):
        """Gemini aliases share a harness but not model identities or scores."""
        with tempfile.TemporaryDirectory() as t:
            root = Path(t)
            runs = root / "runs"
            runs.mkdir()
            pid = "001-monochrome-photography-portfolio"
            meta = {"schema_version":1,"model":"hydrogen-thinking","harness":"gemini-chat",
                    "date":"2026-11-30","version":1,"entry":"index.html","prompt":pid}
            archive = root / "old-label.zip"
            with zipfile.ZipFile(archive, "w") as z:
                z.writestr("index.html", "<!doctype html><title>Hydrogen</title>")
                z.writestr("meta.json", json.dumps(meta))
            ingest_zip(archive, runs, {pid})
            canonical = "hydrogen-thinking__gemini-web__2026-11-30"
            project = runs / canonical / pid
            self.assertTrue((project / "index.html").is_file())
            self.assertEqual(json.loads((project / "meta.json").read_text())["harness"], "gemini-web")
            self.assertEqual(build_index(runs,{pid})[0]["harness"], "gemini-web")
            meta["harness"] = "gemini-web"
            duplicate = root / "duplicate.zip"
            with zipfile.ZipFile(duplicate, "w") as z:
                z.writestr("index.html", "<!doctype html><title>Duplicate</title>")
                z.writestr("meta.json", json.dumps(meta))
            with self.assertRaises(ValueError):
                ingest_zip(duplicate, runs, {pid})
            legacy_scores = root / "hydrogen-thinking__gemini-chat__2026-11-30.scores.json"
            write(legacy_scores, {"scores": {pid: {"subs":[2,2,2,2,2]}}})
            ingest_scores(legacy_scores, runs, {pid})
            self.assertEqual(build_index(runs,{pid})[0]["legacy_scored"], 1)

    def test_bom_recovery_and_muse_workspace(self):
        with tempfile.TemporaryDirectory() as t:
            root = Path(t)
            runs = root / "runs"
            runs.mkdir()
            inbox = root / "inbox"
            rejected = inbox / "rejected"
            rejected.mkdir(parents=True)
            ids = {"001-monochrome-photography-portfolio", "002-monochrome-architecture-studio"}
            for i, encoding in enumerate(("utf-8-sig", "utf-16")):
                pid = sorted(ids)[i]
                meta = {"schema_version":1,"model":"test-model","harness":"dsh",
                        "date":"2026-12-07","version":1,"entry":"index.html","prompt":pid}
                archive = rejected / f"bom-{i}.zip"
                with zipfile.ZipFile(archive, "w") as z:
                    z.writestr("meta.json", json.dumps(meta).encode(encoding))
                    z.writestr("index.html", "<title>Original</title>")
                (rejected / (archive.name + ".errors.txt")).write_text(
                    "Unexpected UTF-8 BOM" if i == 0 else "'utf-8' codec can't decode byte 0xff in position 0")
            recover_rejected(inbox, runs, ids)
            self.assertEqual(len(build_index(runs, ids)[0]["outputs"]), 2)
            self.assertEqual(len(list((inbox / "recovered").glob("*.zip"))), 2)
            pid = sorted(ids)[0]
            meta.update(model="stealth-tinsel-alpha", prompt=pid)
            workspace = root / "workspace.zip"
            with zipfile.ZipFile(workspace, "w") as z:
                z.writestr("workspace/meta.json", json.dumps({"promptId":pid}).encode("utf-8-sig"))
                z.writestr("workspace/src/.gitkeep", "")
                z.writestr("workspace/src/index.html", "NOT THE FINAL")
                z.writestr("workspace/submission/.gitkeep", "")
                z.writestr("workspace/submission/meta.json", json.dumps(meta))
                z.writestr("workspace/submission/index.html", "<title>Final</title>")
                z.writestr("workspace/submission/assets/style.css", "body{}")
            self.assertTrue(ingest_zip(workspace, runs, ids))
            project = runs / "muse-ember-1.1__dsh__2026-12-07" / pid
            self.assertEqual((project / "index.html").read_text(), "<title>Final</title>")
            self.assertEqual(json.loads((project / "meta.json").read_text())["model"], "muse-ember-1.1")
            self.assertTrue((project / "assets/style.css").is_file())
            self.assertFalse((project / ".gitkeep").exists())
            with self.assertRaises(ValueError):
                ingest_zip(workspace, runs, ids)
            ambiguous = root / "ambiguous.zip"
            with zipfile.ZipFile(ambiguous, "w") as z:
                z.writestr("workspace/meta.json", json.dumps({"promptId":"wrong"}))
                z.writestr("workspace/submission/meta.json", json.dumps(meta))
                z.writestr("workspace/submission/index.html", "<title>Wrong</title>")
            with self.assertRaises(ValueError):
                ingest_zip(ambiguous, runs, ids)

    def test_traversal(self):
        with tempfile.TemporaryDirectory() as t:
            root=Path(t)
            z=root/"bad.zip"
            with zipfile.ZipFile(z,"w") as a:
                a.writestr("../escape","bad")
            with self.assertRaises(ValueError):
                ingest_zip(z,root,set())
            self.assertFalse((root.parent/"escape").exists())
