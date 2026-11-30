import tempfile
import unittest
import zipfile
from pathlib import Path
from ingest import catalog, ingest_zip, build_index, write, ingest_scores, RUBRIC_IDS, normalize_score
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

    def test_traversal(self):
        with tempfile.TemporaryDirectory() as t:
            root=Path(t)
            z=root/"bad.zip"
            with zipfile.ZipFile(z,"w") as a:
                a.writestr("../escape","bad")
            with self.assertRaises(ValueError):
                ingest_zip(z,root,set())
            self.assertFalse((root.parent/"escape").exists())
