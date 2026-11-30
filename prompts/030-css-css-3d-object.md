Build a convincing 3D object using only CSS transforms and make it respond to the pointer. Invent the object (a product, a machine, an architectural model, anything), give it believable materials and lighting through CSS alone, and make it feel like something solid you could pick up.

Naming: Invent a distinctive name for this project and use it everywhere: the project folder name, page titles, branding, copy and metadata. The name should be memorable and fit the concept. Generic labels like "my-site", "project-1", "game", "app" or "demo" are a failure.

Output location: Your work goes in `{model}-{harness}/030-{project-name}/`. `{model}-{harness}` is a single top-level folder named after the model that is writing this and the harness it is running in, in lowercase kebab-case, for example `claude-opus-5-5-claude-code` or `gpt-5-codex-cli`. Identify both yourself, honestly and as precisely as you can: the full model name and version, and the actual tool, app or environment you are operating in. If you do not know one of them, write `unknown` rather than guessing. If that top-level folder already exists, reuse it and add your project beside what is there. `030-{project-name}` is your project folder: the prompt number 030, then the creative name you invented, in kebab-case. Do not write files anywhere else and do not modify any other project's folder.

Deliverable: One single self-contained index.html inside the project folder described above, with HTML, CSS and JavaScript inline, no external requests and no separate asset files. It must open with a double-click and also work when hosted on GitHub Pages.

README.md: Inside your project folder, include a short README.md stating the project name, the prompt ID (030-css-css-3d-object), your exact model name, your harness, the date, the idea in one sentence and how to open it. Also put your model and harness in an HTML comment at the top of the main HTML file.

Quality bar: This should look like it was made by someone who obsesses over detail. Keep it fast and smooth, handle window resizing, degrade gracefully on weaker hardware and give the person something to interact with, not just watch. Spend your effort on craft, composition and polish.

Constraint: No JavaScript at all. Everything must be achieved with HTML and CSS.
