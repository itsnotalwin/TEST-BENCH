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
    def test_traversal(self):
        with tempfile.TemporaryDirectory() as t:
            root=Path(t)
            z=root/"bad.zip"
            with zipfile.ZipFile(z,"w") as a:
                a.writestr("../escape","bad")
            with self.assertRaises(ValueError):
                ingest_zip(z,root,set())
            self.assertFalse((root.parent/"escape").exists())
