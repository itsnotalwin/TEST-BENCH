import tempfile
import unittest
import zipfile
from pathlib import Path
from ingest import catalog, ingest_zip, build_index, write, ingest_scores
import json

class Intake(unittest.TestCase):
    def test_catalog(self):
        self.assertEqual(len(catalog(Path("prompts"))), 100)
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
            self.assertEqual(build_index(runs,ids)[0]["avg"],10)
    def test_traversal(self):
        with tempfile.TemporaryDirectory() as t:
            root=Path(t)
            z=root/"bad.zip"
            with zipfile.ZipFile(z,"w") as a:
                a.writestr("../escape","bad")
            with self.assertRaises(ValueError):
                ingest_zip(z,root,set())
            self.assertFalse((root.parent/"escape").exists())
