---
title: "Generative UI"
description: "Three ways to let a model put interface on screen, what each allows it to do, and how a renderer refuses what is not in its catalog."
order: 32
checked: 2026-12-28
sources:
  - name: "AG-UI: generative UI"
    url: https://docs.ag-ui.com/concepts/generative-ui-specs
  - name: "A2UI: overview"
    url: https://a2ui.org/
  - name: "A2UI 1.0 specification"
    url: https://a2ui.org/specification/v1.0-a2ui/
  - name: "MCP Apps specification, 2026-01-26"
    url: https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx
  - name: "AI SDK: generative user interfaces"
    url: https://ai-sdk.dev/docs/ai-sdk-ui/generative-user-interfaces
related:
  - ai/mcp-apps
  - ai/structured-output
  - ai/ag-ui-server
  - ai/prompt-injection
  - ai/tool-use
---

## In brief

A model can answer with more than text: a price card, a form, a chart. The design question is how much of the interface the model decides. The more freedom a model or a server has, the more it can show and the more your page must defend itself.

## How it works

- **Your components, chosen by the model.** A tool returns data and your code draws a known component for it. The AI SDK documents this pattern for React.
- **A description built from a catalog.** The model sends data that names components and how they fit together, and your renderer draws them. A2UI, whose current version is 1.0, works this way. Open-JSON-UI is also declarative.
- **A page from someone else.** MCP Apps lets a server supply HTML, which the host shows in a sandboxed frame and talks to by messages.
- **Streaming.** The description can arrive in pieces, so the screen has a half built state.
- **Actions.** A button the model placed still calls your code. Treat what it sends as a request from a stranger.

Save this as `render.mjs`.

```js
// The model sends data that names components. Only what the catalog allows is drawn.
const catalog = {
  Text: { text: 'string' },
  Price: { amount: 'number', currency: 'string' },
  Button: { label: 'string', action: ['add_to_cart', 'show_details'] },
};

function check({ component, props }) {
  if (typeof component !== 'string' || typeof props !== 'object' || props === null) return 'refused: not a component';
  // hasOwn, so that a name such as "constructor" is not found on the prototype.
  if (!Object.hasOwn(catalog, component)) return `refused: no component called ${component}`;
  const rules = catalog[component];
  for (const name of Object.keys(props)) {
    if (!Object.hasOwn(rules, name)) return `refused: ${component} has no ${name}`;
  }
  for (const [name, rule] of Object.entries(rules)) {
    if (!Object.hasOwn(props, name)) return `refused: ${component} is missing ${name}`;
    const value = props[name];
    // Infinity and NaN are numbers to typeof, so ask for a finite one.
    const fits = Array.isArray(rule) ? rule.includes(value) : rule === 'number' ? Number.isFinite(value) : typeof value === rule;
    if (!fits) return `refused: ${component} has a bad ${name}`;
  }
  return `draw ${component}`;
}

const fromModel = [
  { component: 'Price', props: { amount: 24.5, currency: 'EUR' } },
  { component: 'Price', props: { amount: '24.50', currency: 'EUR' } },
  { component: 'Script', props: { text: 'alert(1)' } },
  { component: 'Button', props: { label: 'OK', action: 'delete_account' } },
  { component: 'Text', props: { text: 'Hello', onclick: 'steal()' } },
  { component: 'constructor', props: {} },
  { component: 'Text' },
];
for (const part of fromModel) console.log(check(part));
```

It prints:

```text
draw Price
refused: Price has a bad amount
refused: no component called Script
refused: Button has a bad action
refused: Text has no onclick
refused: no component called constructor
refused: not a component
```

Each refusal is something a model can produce. The check is only as strong as the catalog: a component that accepts any link or any HTML would pass it and still be unsafe.

## Where it breaks in production

- **Trusting the shape.** A string where a number should be breaks a component. A schema checks shape and not truth, so take prices and ids from your own data.
- **A catalog that is too wide.** A component that takes raw HTML gives the model a way to run code. A link or an image from any address can send data out, an image without a click. Allow known hosts only, inside Markdown too.
- **Actions with no check.** A label says Show details and the action behind it deletes something. Check permission on the server. Permission is not enough when the label misleads, so let your code write the wording of risky actions and ask the user to confirm them.
- **Half a screen.** A stream stops part way and leaves a form that looks complete. Show that it is unfinished.
- **Nothing for a screen reader.** New content arrives with no heading, no focus order and no announcement.

## Trade-offs

| Approach | Gain | Cost |
|---|---|---|
| Known components per tool | Safe and on brand | Only what you built |
| Composition from a catalog | New layouts without new code | A renderer, a schema and more ways to be wrong |
| HTML in a sandboxed frame | Anything can be shown | Looks and behaves unlike your app, and needs isolation |
| Text only | Simple and accessible | Hard to compare or to act |

## Interview questions

### What is generative UI? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Interface chosen or described by the model at run time: from picking one of your components to composing a layout or showing a server's page.

**Follow-ups**

- Which would you use for a price?

**Red flags**

- Saying the model writes React into the app and you run it.

</details>

### A tool result drives a component. What can go wrong? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Wrong types, missing fields, stale data, a loading or error state nobody drew, and actions that trust the values. Validate at the boundary and design every state.

**Follow-ups**

- The model calls the tool twice.

**Red flags**

- Passing the object straight to the component.

</details>

### Design a system where agents build forms inside your product. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A small versioned catalog, a schema checked on the client, actions from a fixed list checked on the server, streaming with a visible unfinished state, accessibility in the components, and logs of what was shown.

**Follow-ups**

- A partner wants their own components.

**Red flags**

- Allowing an HTML component for flexibility.

</details>

### When would you allow third party HTML in your product? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When the value needs interface you cannot build, and only in a sandboxed frame on another origin, with a strict content policy, checked messages, consent for actions and a way to remove a bad provider. Mark where the frame begins and ends, because it can still phish.

**Follow-ups**

- The frame asks for the user's data.

**Red flags**

- Injecting their markup into your page.

</details>

## Practise

**Exercise.** In `render.mjs`, add a `Price` with an amount and no currency. Predict the line before you run it.

**Expected result.** `refused: Price is missing currency`. A price with no currency would be drawn and could be read in the wrong one.
