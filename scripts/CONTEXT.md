# Import scripts
Ingest validates metadata and safely extracts ZIPs; builds the catalog from prompts and run index from runs. Validate checks both derived files. make_zip packages one project. Run `python -m unittest discover -s scripts -p 'test_*.py' -v`, then ingest and validate.

`data/rubric.json` defines scorecard v2 (12 named 0–10 axes, half-point steps). Ingest validates modern and legacy score exports, preserves old values, derives titles from HTML without executing it, and indexes modern averages only. `browser_smoke.py` exercises cards, direct tabs, scorecards and comparisons in a temporary fixture.
