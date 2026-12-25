# 6. Demos share a kit

Status: accepted, 22 Dec 2026 (batch 1), 23 Dec 2026 (batch 2), 24 Dec 2026 (batches 3 to 5), 25 Dec 2026 (batches 6 to 9)

## Context

Each of 261 demos styled its own buttons and status labels inline: 3,302 inline style strings and 361 raw colours. A runtime scanner (`markStates` in `demo-loader.js`) guessed which text was a status to print its mark.

## Decision

`src/assets/css/demo-kit.css` holds the shared demo pieces on tokens: `dk-btn` (and `dk-btn--primary`), status colours `dk-ok`, `dk-bad`, `dk-warn`, and one-declaration utilities for spacing, type, colour, borders and layout. `src/assets/js/demos/kit/kit.js` has HTML helpers for new demos. Demos move over in batches; each batch is proven by rendering every replaced style and its class side by side and comparing computed styles, plus a box-by-box comparison of the demos before and after.

`markStates` also reads the kit's status classes, and is removed when the last batch lands.

## Consequences

Batch 1 moved 147 demos (404 inline styles). The accepted shift: a button sitting directly in the demo viewport keeps its 6 px block padding, which the old look had zeroed; one-line buttons look the same because of their 48 px minimum height.

Batch 2 replaced 266 raw colours in 58 demos with theme tokens and moved 845 inline styles in 218 demos to 69 utility classes: inline style strings in demos went from 2,898 to 2,053 and raw colours from 361 to 95. The 95 left are values the reader is meant to see, such as contrast pairs, theme values, a fixed avatar palette and the text "Deploy #482". A style attribute moved only when every declaration in it had a utility, and never on a `p`, `label`, `input`, `button` or `a`, which `look-case.css` can style by their inline style.

Batches 3 to 12 go one or two tracks at a time, about 30 demos each. Batch 3 (accessibility, testing and quality) moved 164 inline styles in 26 demos: inline style strings in demos went from 2,016 to 1,852. A declaration with no utility gets one named from it (`margin-left:8px` is `dk-ml-8`); a status colour picked at run time becomes a class toggle (`${ok ? 'dk-ok' : 'dk-bad'}`), which markStates reads as it read the inline colour; a computed width or indent stays inline, and only its static neighbours move. Token buttons became `dk-btn`, unless the demo's script sets their styles. Not moved: raw colours, gradients, declarations the script clears or replaces, and the two touch-target demos, whose inline sizes are the lesson. Each batch is proven by comparing every element's box and 27 computed properties before and after at 375 and 320 px, in the fixed and broken states and after pressing each of the demo's buttons. Batch 3's only differences: buttons' block padding (as in batch 1) and two labels in the colour-contrast demo, now 700 like every demo label. Utilities keep their exact values: nothing is rounded, so a value a case names stays as it was. They stay in the shared bundle, because demos run on case pages, book chapters, the home page and the styleguide, and a demo-only stylesheet would add a second render-blocking request to all of them. Each batch records the bundle's size: batch 3 took `casebook-bundle.css` from 208,483 to 216,213 bytes, 39,557 to 40,521 gzipped (+964).

Batch 4 (browser and DOM, JavaScript) moved 142 inline styles in 21 demos: inline style strings in demos went from 1,843 to 1,701. Its only difference is buttons' block padding again. Checkbox labels that set their own height keep it inline, because the house rule for checkbox labels outranks a utility. Bundle: 217,268 to 222,586 bytes, 40,726 to 41,361 gzipped (+635).

Batch 5 (CSS layout, animation and motion) moved 105 inline styles in 20 demos: 1,701 to 1,596. Its only difference is buttons' block padding again. One demo found its column with a `[style*="flex:1"]` selector, which now reads a `data-col` attribute instead; no other demo selects on its own inline styles. Bundle: 222,586 to 227,842 bytes, 41,361 to 42,053 gzipped (+692).

Batch 6 (React, state and architecture) moved 171 inline styles in 24 demos: 1,596 to 1,425. Its only difference is buttons' block padding again. A token button that does not set `cursor:pointer` itself stays inline, because `dk-btn` would give it a pointer cursor. Bundle: 228,222 to 231,567 bytes, 42,111 to 42,540 gzipped (+429).

Batch 7 (performance and Core Web Vitals, networking) moved 183 inline styles in 25 demos: 1,425 to 1,242. Its only difference is buttons' block padding again. A declaration now also stays inline when the script clears a longhand of it or a shorthand over it: `content-visibility-sections` clears `padding-top` on reveal, which an inline `padding` lost but a `dk-p-14-16` class would not. A check of every demo for that pattern found one earlier case, from batch 2: that demo's jump counter clears its colour on Reset and now returns to `dk-faint`, its colour on load, where it used to inherit the darker text colour. It is kept. Bundle: 231,567 to 238,178 bytes, 42,540 to 43,374 gzipped (+834).

Batch 8 (agentic AI and agent architecture) moved 141 inline styles in 23 demos: 1,242 to 1,101. Besides buttons' block padding, the two buttons in `evals-for-ui-diffs`, each disabled at one point, now show the default cursor while disabled: an inline `cursor:pointer` used to outrank the house rule for disabled demo buttons, which `dk-btn` does not. Disabled `dk-btn` buttons in earlier batches already behave this way. Bundle: 238,178 to 242,110 bytes, 43,374 to 43,862 gzipped (+488).

Batch 9 (AI in the frontend, psychology and perception) moved 226 inline styles in 26 demos: 1,101 to 875. Its first comparison found three places where a house rule in `look-case.css` hid an inline value that a class would show, and the codemod now leaves each one alone. A label's `font-weight` stays inline, because the label rule's weight outranks a utility. On token-background buttons the `!important` rule hid inline border and background values, so those are dropped rather than turned into classes. A token-background button in a demo whose script writes any style stays inline: the write re-serializes the attribute (`background: var(`), and the house rule's attribute match stops applying. A scan of every merged demo found no button of the third kind. Besides buttons' block padding, the Run button in `fallback-model-degraded` shows the default cursor while disabled, as in batch 8. Bundle: 242,110 to 247,590 bytes, 43,862 to 44,503 gzipped (+641).
