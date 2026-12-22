# 6. Demos share a kit

Status: accepted, 22 Dec 2026 (batch 1; later batches pending)

## Context

Each of 261 demos styled its own buttons and status labels inline: 3,302 inline style strings and 361 raw colours. A runtime scanner (`markStates` in `demo-loader.js`) guessed which text was a status to print its mark.

## Decision

`src/assets/css/demo-kit.css` holds the shared demo pieces on tokens: `dk-btn` (and `dk-btn--primary`), status colours `dk-ok`, `dk-bad`, `dk-warn`, and margin steps. `src/assets/js/demos/kit/kit.js` has HTML helpers for new demos. Demos move over in batches; each batch is proven by rendering every replaced style and its class side by side and comparing computed styles, plus a box-by-box comparison of the demos before and after.

`markStates` also reads the kit's status classes, and is removed when the last batch lands.

## Consequences

Batch 1 moved 147 demos (404 inline styles). The accepted shift: a button sitting directly in the demo viewport keeps its 6 px block padding, which the old look had zeroed; one-line buttons look the same because of their 48 px minimum height.
