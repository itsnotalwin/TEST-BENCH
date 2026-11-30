Build a generative music piece that never repeats and has real musical structure. Decide on the harmonic language, the instrumentation and the way sections evolve, and give the listener a few controls that steer it without breaking it. It should be pleasant to leave on for an hour.

Naming: Invent a distinctive name for this project and use it in the actual project's page titles, branding and copy (not the submission folder name). The name should be memorable and fit the concept. Generic labels like "my-site", "project-1", "game", "app" or "demo" are a failure.



Deliverable: One single self-contained index.html inside the submission folder specified below, with HTML, CSS and JavaScript inline, no external requests and no separate asset files. It must open with a double-click and also work when hosted on GitHub Pages.



Quality bar: This should look like it was made by someone who obsesses over detail. Keep it fast and smooth, handle window resizing, degrade gracefully on weaker hardware and give the person something to interact with, not just watch. Spend your effort on craft, composition and polish. All sound must be synthesised in the page using the Web Audio API, with no audio files.

## Submission contract — mandatory

Resolve your actual model name/version, harness (the tool or environment executing this prompt), and current UTC date yourself. Do not ask the organiser. Normalize model and harness into lowercase slugs using letters, digits, dots and hyphens; replace spaces/underscores and other separators with hyphens, collapse repeated hyphens, and trim punctuation. Use unknown if the actual identity cannot be determined; never guess. Date must be YYYY-MM-DD. Version is always the integer 1 for this submission.

Create exactly one folder at the workspace root named:

**087__MODEL_SLUG__HARNESS_SLUG__RUN_DATE__v1**

Replace MODEL_SLUG, HARNESS_SLUG and RUN_DATE with the resolved values. Do not use a creative folder name or an additional enclosing model/harness directory.

At the root of that folder include index.html and meta.json, with local relative-path source files/assets only where permitted by the creative brief. For a single-file challenge, keep all implementation in index.html; meta.json is the separate required submission manifest. Do not create alternative versions, extra projects, scores, dependency/build folders, or unnecessary documentation.

meta.json must contain:

```json
{
  "schema_version": 1,
  "model": "MODEL_SLUG",
  "harness": "HARNESS_SLUG",
  "date": "RUN_DATE",
  "version": 1,
  "entry": "index.html",
  "prompt": "087-audio-generative-music"
}
```

Replace the metadata tokens with the same resolved values used in the folder name. The prompt ID is fixed. Package this single folder as a ZIP named after the folder (the importer routes by metadata, not the ZIP filename). Do not paste source code into chat. Report the ZIP or folder path and honest test status.
