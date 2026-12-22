# 4. Colours are design tokens

Status: accepted, 22 Dec 2026 (PR 188)

## Context

Colours were split across `theme.css`, `casebook-tokens.css` and `casebook-look-a.css`, with 217 raw values. Contrast was measured by hand.

## Decision

`tokens/tokens.json` (W3C design-token format) holds reference colours (`ref`), the shared look (`look`) and one group per theme: light, dark, pocket, blueprint, thermal, high contrast. `lib/tokens.js` writes `src/assets/css/generated/tokens.css` before every build, and `npm start` rewrites it when the file changes. `tests/static/assert-token-colours.mjs` fails on any raw colour in a stylesheet. The contrast unit test, the theme e2e spec and the table on `/accessibility/` read the same file.

## Consequences

A colour change is one edit and re-measures itself. Adding a theme is one group in `tokens.json` plus its name in four places: `THEMES` in `lib/tokens.js`, `partials/theme-options.njk`, the boot script at the top of `layouts/casebook-layout.njk`, and `LABELS` (with `DARK` for a dark theme) in `public/assets/theme.js`. The e2e checks read `THEMES`. Demos still carry 361 raw colours; ADR 6 moves them.
