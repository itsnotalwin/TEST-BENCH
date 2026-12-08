# Import scripts
Ingest validates metadata and safely extracts ZIPs; builds the catalog from prompts and run index from runs. Validate checks both derived files. make_zip packages one project. Run `python -m unittest discover -s scripts -p 'test_*.py' -v`, then ingest and validate.

`data/rubric.json` defines scorecard v2 (12 named 0–10 axes, half-point steps). Ingest validates modern and legacy score exports, preserves old values, derives titles from HTML without executing it, and indexes modern averages only. `browser_smoke.py` exercises cards, direct tabs, scorecards and comparisons in a temporary fixture.

`capture_previews.py` and `preview.Dockerfile` render submitted entry pages in a read-only, network-disabled container, with isolated browser contexts and per-project HTTP roots. Output is separate from submissions; existing valid WebPs are skipped unless refreshed. Rebuild the index after captures.

Browser regression also explicitly tests one model submitted via two harnesses and ensures filters, coverage, and rankings never conflate the two identities. The refresh-previews workflow dispatch input must be a valid GitHub Actions expression (no leading escape character).

The ZIP importer safely normalizes Windows `\\` separators to `/` after validating the complete normalized member list; traversal, absolute paths, symlinks, encrypted entries and duplicate normalized paths remain rejected. `test_windows_zip_separators` covers successful recovery and malicious path/collision cases. Never relax these checks.

The Gemini harness `gemini-chat` is an organizer-confirmed legacy alias for Neon's `gemini-web`. The importer canonicalizes run names and stored meta.json, and legacy scores filenames are accepted for the canonical run; all other harnesses stay distinct. Regression test: `test_canonical_gemini_harness`.

2026-12-08: organizer-confirmed `stealth-tinsel-alpha` / `tinsel-alpha` → `muse-ember-1.1` for intake. JSON reads accept BOM-marked UTF-8/UTF-16; the DSH workspace wrapper is accepted only for the Muse alias with matching prompt manifest and final submission metadata. Empty `.gitkeep` placeholders are discarded, not executable assets. Targeted rejected-archive recovery preserves original ZIPs and error sidecars under `inbox/recovered/`; duplicates and ambiguous/missing metadata stay rejected. Regression: `test_bom_recovery_and_muse_workspace`.
