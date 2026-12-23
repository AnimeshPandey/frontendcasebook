# 6. Demos share a kit

Status: accepted, 22 Dec 2026 (batch 1), 23 Dec 2026 (batch 2)

## Context

Each of 261 demos styled its own buttons and status labels inline: 3,302 inline style strings and 361 raw colours. A runtime scanner (`markStates` in `demo-loader.js`) guessed which text was a status to print its mark.

## Decision

`src/assets/css/demo-kit.css` holds the shared demo pieces on tokens: `dk-btn` (and `dk-btn--primary`), status colours `dk-ok`, `dk-bad`, `dk-warn`, and one-declaration utilities for spacing, type, colour, borders and layout. `src/assets/js/demos/kit/kit.js` has HTML helpers for new demos. Demos move over in batches; each batch is proven by rendering every replaced style and its class side by side and comparing computed styles, plus a box-by-box comparison of the demos before and after.

`markStates` also reads the kit's status classes, and is removed when the last batch lands.

## Consequences

Batch 1 moved 147 demos (404 inline styles). The accepted shift: a button sitting directly in the demo viewport keeps its 6 px block padding, which the old look had zeroed; one-line buttons look the same because of their 48 px minimum height.

Batch 2 replaced 266 raw colours in 58 demos with theme tokens and moved 845 inline styles in 218 demos to 69 utility classes: inline style strings in demos went from 2,898 to 2,053 and raw colours from 361 to 95. The 95 left are values the reader is meant to see, such as contrast pairs, theme values, a fixed avatar palette and the text "Deploy #482". A style attribute moved only when every declaration in it had a utility, and never on a `p`, `label`, `input`, `button` or `a`, which `look-case.css` can style by their inline style.
