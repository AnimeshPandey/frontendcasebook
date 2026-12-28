---
title: "Design handoff and design tokens"
description: "Give design and code one set of named decisions, generate the code side from it, and agree on the states a mockup leaves out."
order: 22
checked: 2026-12-28
sources:
  - name: "Design Tokens Community Group, Format Module 2025.10"
    url: https://www.designtokens.org/tr/2025.10/format/
  - name: "Design Tokens Community Group, Color Module 2025.10"
    url: https://www.designtokens.org/tr/2025.10/color/
  - name: "Style Dictionary, DTCG support"
    url: https://styledictionary.com/info/dtcg/
  - name: "MDN, Using CSS custom properties"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Cascading_variables/Using_custom_properties
  - name: "MDN, forced-colors"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/forced-colors
cases: [dark-mode-tokens]
book: [40-design-tokens-perf, 41-theming-runtime-cost, 68-component-api-design]
related: [frontend/design-docs-and-decisions, frontend/forms-that-help, frontend/code-review-round]
---

## In brief

A mockup shows one screen in one state. Code needs names for the decisions behind it, and answers for the states nobody drew. Tokens cover the first. A short list agreed with the designer covers the second.

## How it works

### Name decisions, not values

A name such as `color.text.muted` survives a rebrand. A raw grey used in forty places does not. Keep two layers: a palette of what exists, and names for what each thing is for. Components use only the second.

### One file both sides can read

The Design Tokens Community Group format is JSON. A token is an object with a `$value`. A `$type` can sit on a token or a group. A value written as `{color.black}` refers to another token. A colour is an object with a colour space and components, with `hex` as an optional extra. The 2025.10 report is stable and meant to be implemented, but it is not a W3C standard.

### Generate the code

Save this as `tokens.json`:

```json
{
  "color": {
    "$type": "color",
    "black": { "$value": { "colorSpace": "srgb", "components": [0, 0, 0], "hex": "#000000" } },
    "text": { "$value": "{color.black}" }
  },
  "space": {
    "$type": "dimension",
    "small": { "$value": { "value": 8, "unit": "px" } }
  }
}
```

And this as `build-tokens.mjs`:

```js
import { readFileSync } from "node:fs";

const tree = JSON.parse(readFileSync("tokens.json", "utf8"));
const tokens = new Map();
(function walk(node, path, type) {
  if (node.$value !== undefined) return tokens.set(path.join("."), { value: node.$value, type: node.$type ?? type });
  for (const [name, child] of Object.entries(node)) {
    if (!name.startsWith("$")) walk(child, [...path, name], node.$type ?? type);
  }
})(tree, []);

const cssName = (path) => "--" + path.replaceAll(".", "-");
function css(value) {
  if (typeof value === "string" && value.startsWith("{")) {
    const target = value.slice(1, -1);
    if (!tokens.has(target)) throw new Error(`Unknown token: ${value}`);
    return `var(${cssName(target)})`;
  }
  if (value.hex && (value.alpha ?? 1) === 1) return value.hex;
  if (value.unit) return `${value.value}${value.unit}`;
  throw new Error(`Cannot convert ${JSON.stringify(value)}`);
}

console.log(":root {");
for (const [path, { value }] of tokens) console.log(`  ${cssName(path)}: ${css(value)};`);
console.log("}");
```

`node build-tokens.mjs` prints:

```css
:root {
  --color-black: #000000;
  --color-text: var(--color-black);
  --space-small: 8px;
}
```

It handles dimensions and opaque colours that have a `hex`, and stops on anything else, to show the shape. For real work use a tool such as Style Dictionary, and check which parts of the format it supports: its documentation says support for 2025.10 is not yet complete.

### Agree on the missing states

Before building, settle these with the designer: loading, empty, error and partly loaded; the longest real text and one long unbroken word; a 320 pixel screen and a very wide one; keyboard focus; disabled, and how the reader learns why; right to left; dark and forced colours; reduced motion.

## Where it breaks in production

- Someone edits the generated file by hand, and the next build overwrites the fix.
- A component reads a palette value directly, so the dark theme misses it.
- Two tools read different versions of the format. Pin the version and test the output.
- Contrast is checked on the palette and not on the pairs that appear together on screen.
- Forced colours mode replaces your colours. A state shown only by a background colour can disappear.

## Trade-offs

- A token for every number slows everyone down. Name what changes together: colour, spacing, type, corners, motion.
- A build step keeps one source of truth, and adds output to review.
- Keeping references as `var()` lets a theme change one value while the page runs, if it overrides it on `:root`. On a part of the page, declare the references again too. Writing out final values is simpler and loses the link.

## Interview questions

### What is a design token? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** A named design decision, such as a colour or a space, stored in one place and turned into what each platform needs. Changing it changes every use.

**Follow-ups**

- How is it different from a CSS custom property?
- Where would you store them?

**Red flags**

- "It is just a variable for a colour."

</details>

### Why have a palette layer and a meaning layer? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** So a theme can point a meaning at another palette entry without touching components. Without it, a dark theme means finding every place a grey was used and guessing what it was for.

**Follow-ups**

- Where does a one-off value go?
- Would you add a layer per component?

**Red flags**

- Components that use palette names.

</details>

### Design files and the product have drifted apart. How do you close the gap? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Pick one source for tokens, generate both sides from it, and compare screenshots of the components that matter. Fix the components used most first. Agree how a change is proposed so the gap does not reopen.

**Follow-ups**

- Who owns the token file?
- How do you rename a token safely?

**Red flags**

- A one time cleanup with no rule for changes.

</details>

### Three brands and two platforms share components. How do you structure the tokens? (staff)

<details>
<summary>Answer</summary>

**Strong answer.** Shared names for meaning, a palette and overrides per brand, and a build per platform. Components depend on meaning only. Version the package and mark old names as deprecated before removing them.

**Follow-ups**

- What stops one brand forking a component?
- How do you test every combination?

**Red flags**

- A copy of the whole token set for each brand.

</details>

## Practise

**Exercise.** Save the two files above and run the script. Then change `{color.black}` to `{color.blak}` and run it again.

**Expected result.** The first run prints the three custom properties. The second stops with `Unknown token: {color.blak}`.
