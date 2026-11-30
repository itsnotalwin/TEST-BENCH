Design and build a portfolio website for a working photographer whose practice you get to invent. Decide what kind of photographer they are (documentary, studio, wedding, street, architectural, anything) and let that choice shape the whole site. No real photographs are supplied, so work out a convincing way for images to exist: generated compositions, canvas or SVG studies, tonal textures, or typographic stand-ins that feel intentional rather than empty. The work must feel like the star and the site must feel like the frame. Think carefully about how a gallery is browsed, how a series is presented and how an enquiry or booking happens.

Palette constraint: Strictly monochrome. Black, white and greys only, with no accent colour anywhere. Hierarchy and emotion must come from typography, scale, spacing, contrast, texture, imagery treatment and motion.

Naming: Invent a distinctive name for this project and use it in the actual project's page titles, branding and copy (not the submission folder name). The name should be memorable and fit the concept. Generic labels like "my-site", "project-1", "game", "app" or "demo" are a failure.



Deliverable: A complete, finished build that deploys on GitHub Pages exactly as delivered. Use relative paths, no build step and no dependencies that can break (inline or self-host everything; fonts must degrade gracefully). Everything lives inside the submission folder specified below, with index.html as the entry point.



Quality bar: Make real design decisions and avoid the templated, generic look that AI-built sites usually have. Write real copy, never lorem ipsum. It must work from phone to wide desktop, respect keyboard focus, contrast and reduced-motion preferences, and every interaction you include has to actually work.

## Submission contract — mandatory

Resolve your actual model name/version, harness (the tool or environment executing this prompt), and current UTC date yourself. Do not ask the organiser. Normalize model and harness into lowercase slugs using letters, digits, dots and hyphens; replace spaces/underscores and other separators with hyphens, collapse repeated hyphens, and trim punctuation. Use unknown if the actual identity cannot be determined; never guess. Date must be YYYY-MM-DD. Version is always the integer 1 for this submission.

Create exactly one folder at the workspace root named:

**001__MODEL_SLUG__HARNESS_SLUG__RUN_DATE__v1**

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
  "prompt": "001-monochrome-photography-portfolio"
}
```

Replace the metadata tokens with the same resolved values used in the folder name. The prompt ID is fixed. Package this single folder as a ZIP named after the folder (the importer routes by metadata, not the ZIP filename). Do not paste source code into chat. Report the ZIP or folder path and honest test status.
