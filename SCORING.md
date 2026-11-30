# Detailed scoring rubric (v2)

Every axis is scored from **0 to 10** in 0.5 increments. Overall score is the arithmetic mean of all 12 axes (equal weight), rounded to two decimals. Complete all axes to rank; partial scores are not published as completed. Legacy five-by-two scorecards remain readable and exportable but are excluded from v2 leaderboard averages. Retest to replace them deliberately.

| Criterion | Evidence |
|---|---|
| Brief adherence | Every explicit constraint and deliverable is met. |
| Feature completeness | Required interactions and features are implemented end-to-end. |
| Correctness & reliability | Results are correct; edge cases and errors are handled; no crashes. |
| Visual craft | Typography, layout, hierarchy, contrast and composition feel intentional. |
| Originality & concept | Distinctive, coherent creative direction; not a generic template. |
| UX & interaction | Clear navigation, controls, feedback and understandable workflows. |
| Responsive behavior | Works at narrow and wide viewports without clipping or overflow. |
| Accessibility | Keyboard, focus, semantics, labels, contrast and reduced motion. |
| Performance | Loading speed, frame pacing, latency and resource usage under testing. |
| Motion & feedback | Animation, transitions, game feel and feedback enhance the experience; restraint when appropriate. |
| Depth & refinement | Content, mechanics, edge cases and finishing details show sustained attention. |
| Engineering & portability | Readable maintainable code, relative assets, no broken dependencies or build requirements. |

Anchors: 0 = absent or fundamentally broken; 5 = adequate with meaningful shortcomings; 10 = exceptional and demonstrably meets the criterion. Evaluate each run against its own brief with the same browser, viewport and test conditions. For minimalist/static tasks, score appropriate restraint rather than rewarding unnecessary motion. Record observed failures, device, and measurements in notes. Do not reward invented performance metrics.

The shared machine-readable contract is `data/rubric.json`. Exported scores have `rubric_version: 2`, `axes` keyed by the 12 IDs, and `notes`. Legacy `subs` arrays remain accepted.
