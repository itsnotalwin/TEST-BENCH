Design and build a website for an architecture studio that cares deeply about space, light, material and restraint. Invent the studio, its philosophy, a handful of projects and the people behind them. Since no photography is supplied, find a clever way to communicate buildings and space: drawings, plans, sections, shadow studies or anything else you can generate in code. The site itself should feel like a well-composed building: structure, proportion and rhythm, with nothing decorative that does not earn its place.

Palette constraint: Strictly monochrome. Black, white and greys only, with no accent colour anywhere. Hierarchy and emotion must come from typography, scale, spacing, contrast, texture, imagery treatment and motion.

Naming: Invent a distinctive name for this project and use it in the actual project's page titles, branding and copy (not the submission folder name). The name should be memorable and fit the concept. Generic labels like "my-site", "project-1", "game", "app" or "demo" are a failure.



Deliverable: A complete, finished build that deploys on GitHub Pages exactly as delivered. Use relative paths, no build step and no dependencies that can break (inline or self-host everything; fonts must degrade gracefully). Everything lives inside the submission folder specified below, with index.html as the entry point.



Quality bar: Make real design decisions and avoid the templated, generic look that AI-built sites usually have. Write real copy, never lorem ipsum. It must work from phone to wide desktop, respect keyboard focus, contrast and reduced-motion preferences, and every interaction you include has to actually work.

## Submission contract — mandatory

Resolve your actual model name/version, harness (the tool or environment executing this prompt), and current UTC date yourself. Do not ask the organiser. Normalize model and harness into lowercase slugs using letters, digits, dots and hyphens; replace spaces/underscores and other separators with hyphens, collapse repeated hyphens, and trim punctuation. Use unknown if the actual identity cannot be determined; never guess. Date must be YYYY-MM-DD. Version is always the integer 1 for this submission.

Create exactly one folder at the workspace root named:

**002__MODEL_SLUG__HARNESS_SLUG__RUN_DATE__v1**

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
  "prompt": "002-monochrome-architecture-studio"
}
```

Replace the metadata tokens with the same resolved values used in the folder name. The prompt ID is fixed. Package this single folder as a ZIP named after the folder (the importer routes by metadata, not the ZIP filename). Do not paste source code into chat. Report the ZIP or folder path and honest test status.
