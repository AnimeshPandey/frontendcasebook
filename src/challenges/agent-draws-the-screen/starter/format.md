# The screen messages

A small format of our own for this challenge, not a standard. A2UI (https://a2ui.org/) is an open project built on the same idea, with many more parts.

Every message is an AG-UI `CUSTOM` event named `screen`. Its `value` is one of these:

- `{ op: 'put', id, type, props, children, fallback }` adds a part, or replaces the part with that id. `children` is a list of ids, used by `stack`. `fallback` is optional: the id of a part to show instead when this page does not know `type`.
- `{ op: 'drop', id }` removes a part and everything under it.
- `{ op: 'data', key, value }` sets a value that parts can show.
- `{ op: 'ready' }` says the screen is complete. More messages may still come after it.

The part with the id `root` is the screen. Parts arrive in any order: a child may be named before it exists, and may come before its parent.

## Types

- `stack`: `across`, true or false, optional
- `text`: `text`; `heading`, true or false, optional; `link`, an `https:` address, optional
- `metric`: `label`; `value`, text or a number
- `table`: `head`, a list of at least one text; `rows`, a list of lists of text
- `field`: `label`, not empty; `key`; `options`, a list of text, left out for free text
- `button`: `label`; `action`, one of `book`, `refine` or `dismiss`
- `bars`: `label`; `items`, a list of `{ label, value }` where `value` is a number, 0 or more

A part with a prop that is not listed, or a prop of the wrong kind, is refused whole. In `bars`, an item that does not fit is left out on its own.

A prop written `{ "$": "price" }` means "the current value of `price`". Only `text` in a text, and `label` and `value` in a metric, may be written that way.

## Fields and actions

A field shows the value under its `key`. What people enter is stored under the same key, and wins over the assistant's `data`.

A button calls `send({ action, fields })` from `casebook/agent`, with every field's key and value. The reply is a run of the same messages, for the same screen.

## Recordings

`start` plays the `good` recording. To watch another in your preview, add it to the input: `start({ text: 'Find me a bike', recording: 'nasty' })`. The others are `shuffled`, `odd`, `newer` and `stuck`. The tests pick their own.
