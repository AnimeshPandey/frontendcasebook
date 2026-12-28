---
title: "WebMCP: tools on your page for browser agents"
description: "Offering actions to a browser agent: what Chrome ships today, what the newer spec changes and why your function must check every argument."
order: 11
checked: 2026-12-29
sources:
  - name: "Chrome: WebMCP"
    url: https://developer.chrome.com/docs/ai/webmcp
  - name: "Chrome: WebMCP imperative API"
    url: https://developer.chrome.com/docs/ai/webmcp/imperative-api
  - name: "Chrome: WebMCP best practices"
    url: https://developer.chrome.com/docs/ai/webmcp/best-practices
  - name: "Chrome: WebMCP tool security"
    url: https://developer.chrome.com/docs/ai/webmcp/secure-tools
  - name: "WebMCP draft community group report, 24 December 2026"
    url: https://webmachinelearning.github.io/webmcp/
  - name: "Chrome: WebMCP declarative API"
    url: https://developer.chrome.com/docs/ai/webmcp/declarative-api
  - name: "Chrome Platform Status: WebMCP"
    url: https://chromestatus.com/feature/5117755740913664
related:
  - ai/tool-use
  - ai/mcp-server
  - ai/prompt-injection
---

## In brief

WebMCP lets a page offer named actions to an agent running in the browser. The agent calls your function instead of guessing where to click. The function runs in your page with the visitor's session, so treat each call like a request from a stranger. It is not a finished standard: Chrome offers it in an origin trial from Chrome 149, and both the draft and the API are changing.

## How it works

You register a tool with a name, a description, a JSON Schema for its input and a function. A form can become a tool too, with `toolname` and `tooldescription` attributes.

Chrome's documented entry point is `document.modelContext`. The draft dated 24 December 2026 has moved to `window.toolManager`, replaces the yes or no annotations with named values, and moves the description and schemas into `naturalLanguageProperties`. A tool registered without that object is not shown to the browser's agent, so renaming the entry point is not enough. Chrome 159 has no `window.toolManager`.

On 24 December Chrome also posted its intent to ship the new API in Chrome 162, and has approval to keep the old trial running until Chrome 166. An intent to ship is a request, not a release. Keep registration in one place so you can follow the change.

Save this as `tools.mjs`:

```js
// A tool the page offers to browser agents. Check the input as you would a request body.
const MAX = 5;

export function addToCart(input, stock) {
  const { sku, quantity } = input ?? {};
  if (typeof sku !== 'string' || !Object.hasOwn(stock, sku)) {
    return `Not added. Unknown product. Use one of: ${Object.keys(stock).join(', ')}.`;
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX) {
    return `Not added. Quantity must be a whole number from 1 to ${MAX}.`;
  }
  if (stock[sku] < quantity) return `Not added. Only ${stock[sku]} left.`;
  stock[sku] -= quantity;
  return `Added ${quantity} of ${sku}.`;
}

export function registerTools(modelContext, stock, signal) {
  return modelContext.registerTool({
    name: 'add_to_cart',
    description: 'Add a product to the cart of the person using this page.',
    inputSchema: {
      type: 'object',
      properties: {
        sku: { type: 'string', enum: Object.keys(stock) },
        quantity: { type: 'integer', minimum: 1, maximum: MAX },
      },
      required: ['sku', 'quantity'],
    },
    execute: async (input) => addToCart(input, stock),
  }, { signal });
}

// In the page:
// if (document.modelContext) await registerTools(document.modelContext, stock, controller.signal);
```

Save this as `tools-check.mjs`:

```js
import { addToCart } from './tools.mjs';

const stock = { mug: 3 };
for (const input of [
  { sku: 'mug', quantity: -999 },
  { sku: 'mug', quantity: '2' },
  { sku: 'toString', quantity: 1 },
  { sku: 'mug', quantity: 4 },
  { sku: 'mug', quantity: 2 },
]) console.log(JSON.stringify(input), addToCart(input, stock));
console.log('left', stock.mug);
```

It prints:

```text
{"sku":"mug","quantity":-999} Not added. Quantity must be a whole number from 1 to 5.
{"sku":"mug","quantity":"2"} Not added. Quantity must be a whole number from 1 to 5.
{"sku":"toString","quantity":1} Not added. Unknown product. Use one of: mug.
{"sku":"mug","quantity":4} Not added. Only 3 left.
{"sku":"mug","quantity":2} Added 2 of mug.
left 1
```

The checks matter because the schema is a description, not a guard. We registered this schema in Chrome 159 with the testing feature on and called the tool through `document.modelContext.executeTool`. A quantity of `-999`, a quantity of `"lots"` and an empty object all reached the function.

## Where it breaks in production

### The schema is trusted

In our test Chrome 159 passed values that broke the schema when our script called the tool. Do not expect the browser to check them. Chrome's best practices page says the same in a heading: "Validate strictly in code, loosely in schema". Check types, ranges, identifiers and permissions inside the function, and again on your server.

### An error hides the reason

In Chrome 159 a tool that throws reaches the caller as `Tool execution failed.` Return a short sentence that says what to change. The draft instead passes the rejection to the caller, so never put internal details in an error.

### Tools outlive the screen

A single page app registers a tool on one view and leaves it there. Pass an `AbortSignal` when you register and abort it when the view goes. Registering the same name twice fails.

### Text from strangers comes back

A tool that returns reviews or messages can carry instructions to the agent. Chrome has a hint for this, `untrustedContentHint`, and `consequentialHint` for actions such as paying. They are hints. Ask the person yourself before anything that cannot be undone.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Offer tools | Agents act through your own code | A second way in that you must secure and test |
| Let agents click the page | Nothing to build | Slow and breaks when the layout changes |
| Declarative form tools | Little code, visible to the person | Only what a form can express |
| Imperative tools | Any action and result | You own validation and lifecycle |
| Ship during a trial | Early feedback | The API moves under you |

## Interview questions

### How is this different from an MCP server? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** An MCP server is a separate program that a client connects to. A WebMCP tool is a function in an open page, so it uses the page's state and the person's session, and it exists only while the page is open.

**Follow-ups**

- Which one suits a nightly job?

**Red flags**

- Saying a page can be called when no one has it open.

</details>

### What do you check inside a tool that deletes a project? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The type and existence of the id, that this user may delete it, and that the person confirmed in your own interface. The server checks permission again. The annotation only informs the agent.

**Follow-ups**

- The agent calls it twice. What happens?

**Red flags**

- Relying on the JSON Schema or the hint.

</details>

### Would you ship WebMCP on a checkout this quarter? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Name what is known: an origin trial, a new API that Chrome has asked to ship and no way to know which agents will call it. Ship behind feature detection on a low risk action first, measure calls and failures, keep payment behind the normal button and plan for the rename.

**Follow-ups**

- What would make you remove it?

**Red flags**

- Treating a trial API as a stable one.

</details>

## Practise

**Exercise.** First make `add_to_cart` record what it adds in a `cart` object. Then add a `remove_from_cart` tool. It must refuse products that are not in the cart, give the stock back and stop working after its signal is aborted.

**Expected result.** Tests show a refusal for `-1`, a wrong type and an unknown product, and the stock returns to where it started. In a browser with the testing feature, the tool is gone from the list after `abort`.
