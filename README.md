# Test Bench

A benchmark for comparing how AI models build complete, working single-file web artifacts from fixed prompts. Results are collected as run folders, ingested by GitHub Actions, and browsed in a dashboard.

## Naming schema

**Run folder:** `<model>__<harness>__<YYYY-MM-DD>[__rN]`

- `model`: the model id, lowercase, e.g. `claude-opus-5-5`
- `harness`: where it was run, e.g. `claude-ai`, `claude-code`, `api`, `cursor`, `chatgpt-web`
- `date`: the UTC date the run started
- `rN`: optional rerun counter. The first run has no suffix, and reruns use `__r2`, `__r3` and so on.

Example: `claude-opus-5-5__claude-ai__2026-11-30`

**Output files** inside the run folder:

- `<prompt-id>.html` for a single-file output, e.g. `web-01.html`
- `<prompt-id>/index.html` for multi-file output, e.g. `web-01/index.html`

**Scores:** `scores.json` inside the run folder, or `<run-folder>.scores.json` uploaded to the inbox to score a run that already exists.

**Zip:** the zip name must match the run folder, e.g. `claude-opus-5-5__claude-ai__2026-11-30.zip`.

## Repo layout

```
data/prompts.json      the prompt suite (single source of truth)
runs/                  ingested run folders plus index.json
inbox/                 upload zips and score files here
inbox/rejected/        files that failed validation, with .errors.txt notes
scripts/               ingest, validate and packaging scripts
.github/workflows/     ingest, validate and Pages deploy
dashboard.html         browse runs, preview outputs, score them
SCORING.md             the rubric
```

## Workflow

1. Run each prompt from `data/prompts.json` in the model under test, using no extra instructions.
2. Save the outputs into a run folder using the naming schema above.
3. Score the outputs in `dashboard.html` (serve the folder over HTTP, or use GitHub Pages), then export `<run>.scores.json`. Scores are optional at first.
4. Zip the run folder. `python scripts/make_zip.py <run-folder>` validates it and writes `dist/<run>.zip`.
5. Upload the zip to `inbox/` on the `main` branch (Add file > Upload files on GitHub).
6. The **Ingest inbox** workflow validates the zip, moves it to `runs/`, rebuilds `runs/index.json` and commits the result. Rejected files go to `inbox/rejected/` with the reasons in the matching `.errors.txt`.
7. **Validate** runs on pull requests and checks the prompts, run folders and index. **Deploy dashboard** publishes the site to GitHub Pages.

## Setup

```bash
cd test-bench
git init && git add . && git commit -m "Initial test bench"
git branch -M main
git remote add origin https://github.com/YOUR_USER/test-bench.git
git push -u origin main
```

Then enable Pages under Settings > Pages, with source set to GitHub Actions.

## Adding prompts

Append an object to `data/prompts.json` with a unique `id` (for example `web-16`), a `category`, a `difficulty` of easy, medium or hard, a `title` and the `prompt` text. Categories are free text, so new categories can be added without changes to the scripts. Run `python scripts/validate.py` to check the file.
