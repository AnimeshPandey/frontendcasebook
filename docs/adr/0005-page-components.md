# 5. Case pages are built from components

Status: accepted, 22 Dec 2026 (PR 189)

## Context

260 case pages carried 708 inline styles and 259 copies of the demo shell, so restyling a code block meant editing every case.

## Decision

Page components are Nunjucks shortcodes in `lib/components.js`: chapter, tone, code, compare, panel, figure, strip, takeaways, check, pin and demo. Their styles live in `src/assets/css/case-components.css`; one-off mockups in `case-mockups.css`. `/styleguide/` (unlisted) shows every component with extreme data and is in the axe and layout specs.

Existing cases stay `index.njk` and use the classes and the demo shortcode; their checks and pins are still hand-written HTML. New cases are `case.md` with shortcodes (D12): Markdown rewrites HTML around blank lines and indentation, so converting 260 pages could not be proven identical.

## Consequences

Restyling a code block or the demo shell is one edit. Changing a check's markup still means 18 story cases until their checks become shortcodes. Code that reads case source as text goes through `lib/case-source.js`.
