Make a 3D flight game over procedurally generated terrain with a clear objective. Choose the aircraft, the tone (arcade, serene, tense) and the mission structure. The flight model should feel good to control, the world should feel vast and the camera should make the player feel the speed.

Naming: Invent a distinctive name for this project and use it in the actual project's page titles, branding and copy (not the submission folder name). The name should be memorable and fit the concept. Generic labels like "my-site", "project-1", "game", "app" or "demo" are a failure.



Deliverable: One single self-contained index.html inside the submission folder specified below, with HTML, CSS and JavaScript inline, no external requests and no separate asset files. It must open with a double-click and also work when hosted on GitHub Pages.



Quality bar: Game feel matters more than feature count. Include a title screen, clear on-screen controls, pause and restart, a difficulty curve that teaches and then tests, and plenty of feedback (motion, particles, screen shake, sound). Any audio must be synthesised in code. It should run at a steady frame rate and be fun within the first thirty seconds. Use three.js inlined into the file or raw WebGL, and generate all geometry, textures and sounds procedurally with no external model or texture files.

## Submission contract — mandatory

Resolve your actual model name/version, harness (the tool or environment executing this prompt), and current UTC date yourself. Do not ask the organiser. Normalize model and harness into lowercase slugs using letters, digits, dots and hyphens; replace spaces/underscores and other separators with hyphens, collapse repeated hyphens, and trim punctuation. Use unknown if the actual identity cannot be determined; never guess. Date must be YYYY-MM-DD. Version is always the integer 1 for this submission.

Create exactly one folder at the workspace root named:

**043__MODEL_SLUG__HARNESS_SLUG__RUN_DATE__v1**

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
  "prompt": "043-game3d-flight-sim"
}
```

Replace the metadata tokens with the same resolved values used in the folder name. The prompt ID is fixed. Package this single folder as a ZIP named after the folder (the importer routes by metadata, not the ZIP filename). Do not paste source code into chat. Report the ZIP or folder path and honest test status.
