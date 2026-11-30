# TEST BENCH

100 numbered challenges, one canonical suite in `prompts/001-*.md` through `100-*.md`. The previous `data/prompts.json` is retained as historical material and is no longer used by the dashboard. The importer generates `data/catalog.json` from the 100 Markdown briefs, preserving the consistent submission contract embedded in each brief.

## Submit a run

1. Open the dashboard and copy a challenge prompt (including ZIP instructions).
2. Build one project in `PROMPT_NUMBER__MODEL_SLUG__HARNESS_SLUG__RUN_DATE__v1` (e.g. `001__gpt-6.2__chatgpt-web__2026-11-30__v1`). Resolve identity and date automatically; include index.html, meta.json and permitted local assets. ZIP the folder, ideally using the same name. The ZIP filename is not a routing input.
3. Upload to [inbox](https://github.com/itsnotalwin/TEST-BENCH/upload/main/inbox) on main. Actions validates, routes, rebuilds the index and deploys Pages. Rejections remain in inbox/rejected with an error file.

Example meta.json:

```json
{"schema_version":1,"model":"gpt-6.2","harness":"chatgpt-web","date":"2026-11-30","version":1,"entry":"index.html","prompt":"001-monochrome-photography-portfolio"}
```

Use the exact numbered prompt ID, not an old ModelBench category. Different challenges from the same model/harness/date/version group into one run. Duplicate outputs are rejected. Version 1 is the default; increment only for intentional reruns. Old filename-only ZIPs are not accepted; add metadata and repackage. Keep submissions self-contained and do not upload confidential data. Preview in the isolated dashboard iframe rather than opening untrusted HTML directly.

## Ratings

Select Runs or Compare, rate the 12 detailed axes from 0–10 in half-point steps, then export the selected run's scores JSON and upload it to inbox to persist ratings. Local drafts remain in browser storage. Leaderboard averages only completed v2 scorecards; legacy scorecards remain readable and exportable but are ranked separately from the new rubric.

## Local checks

```sh
python -m unittest discover -s scripts -p 'test_*.py' -v
python scripts/ingest.py
python scripts/validate.py
python -m http.server 8000
```

Open /dashboard.html. GitHub Pages source must be GitHub Actions; workflow permissions must permit committing imports.

## Testing workspace
In Runs, Open in new tab opens the original index.html directly with normal browser permissions (trusted submissions only). Open test launches an isolated, full-window project in a separate tab; Quick preview stays in the dashboard. Compare two runs on a shared challenge with live side-by-side frames, desktop/tablet/phone widths, restart controls and an independent comparison tab. Ratings are shared across dashboard tabs via browser storage; export them for persistence in Git. For trusted submissions only, the dedicated testing workspace offers an explicit unsandboxed original launch (which can access same-origin data). The browser smoke test uses temporary fixture runs and never modifies submissions.

The Runs tab displays every imported project across all models by default. Click the main project card to open its original build in a new tab; Inspect run also exposes Open build, preview, and scoring. Filter by model, category, search or rating status only when desired.

The dashboard is a standalone neutral monochrome sidebar workspace using dashboard.css; the borrowed ModelBench theme is retired. Run cards use genuine browser screenshots. Filtering, favourites, direct build links and the 12-axis /10 rubric remain supported.

## Automatic project screenshots
Every import scans all indexed builds, including existing ones. Missing previews are captured at 1280×720 and resized to 480×270 in a network-disabled browser container, stored outside submissions in `previews/<run>/<prompt>/`. The gallery shows genuine screenshots, inspector shows the large view, and missing previews use a neutral fallback. External resources are deliberately blocked; this is not a performance or correctness test. Existing valid captures are reused. Manually dispatch the import workflow with `refresh_previews: true` to recapture all. No build or rating files are changed.

## Harness support and UI
Model and harness remain separate fields supplied by each ZIP's meta.json; never merge a model across harnesses. The sidebar Harnesses page counts projects, models, completed ratings and model × harness coverage, with drill-down to matching Runs. Runs has independent model/harness filters; Challenges filters by harness; Leaderboard filters harness, model and challenge; Compare supports separate harnesses A and B. Run cards show harness badges. All dashboard chrome is monochrome, while real screenshots remain unaltered for accurate evaluation.

Harness-regression coverage includes a synthetic **same model on two different harnesses** test. Browser CI verifies both projects stay separately visible in Runs and Leaderboard, and both cells appear in the model × harness matrix. The manual screenshot recapture workflow input uses the proper GitHub Actions boolean expression.

Windows-created archives whose members contain literal `\\` path separators are safely normalized by the importer; neither path traversal nor colliding normalized paths is accepted. The initial rejected Beam, Nemotron Super VL and Particle archives were re-queued for automated recovery on 2026-11-30; existing GPT-5.6 Sol run is a duplicate and must not be overwritten or silently version-bumped.

## Gemini harness canonicalization (2026-12-01)
Use **`gemini-web`**, the harness of Gemini 4 Neon, for Gemini submissions. The historical `gemini-chat` label is an accepted alias that the importer normalizes to `gemini-web`; it is not a second independent environment. Hydrogen Thinking has been migrated without changing the project's HTML or screenshots. Existing draft ratings and bookmarks are carried to the new run identity in the dashboard. Legacy score exports are accepted. Other harnesses remain independent.
