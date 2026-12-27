---
title: "MCP Apps: your interface inside an assistant"
description: "How a server shows its own interface in a chat, what the sandbox allows, and which messages the view and the host must refuse."
order: 12
checked: 2026-12-27
sources:
  - name: "MCP Apps specification, 26 January 2026"
    url: https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx
  - name: "MDN: Window.postMessage"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage
related:
  - ai/mcp-server
  - ai/tool-use
  - ai/prompt-injection
---

## In brief

MCP Apps is an optional extension to the Model Context Protocol. A server gives the host an HTML page, and the host shows it in a sandboxed frame next to the conversation. The page talks to the host with JSON-RPC over `postMessage`. You are writing an embedded app that runs on someone else's platform with someone else's rules.

## How it works

The server declares a resource with a `ui://` address and the type `text/html;profile=mcp-app`. A tool points at it with `_meta.ui.resourceUri`. Client and server agree on the extension, named `io.modelcontextprotocol/ui`. A host without it uses the tool as plain text, so always return a useful text result.

The view sends `ui/initialize`, waits for the reply, then sends `ui/notifications/initialized`. The host must not send anything before that arrives. Then come the tool input and the result. The view can call tools through the host, and can tell the host what the model should know with `ui/update-model-context`. Network access is closed unless the resource lists the domains it needs under `_meta.ui.csp`. This guide follows the version of the extension dated 26 January 2026.

The view must know that an answer came from its host. Save this as `bridge.mjs`:

```js
// The view's side of the channel. Only the host window may answer.
export function createBridge(win) {
  let nextId = 1;
  const waiting = new Map();
  // a sandboxed view may not know the host's origin, so it checks senders instead
  const send = (message) => win.parent.postMessage({ jsonrpc: '2.0', ...message }, '*');
  win.addEventListener('message', (event) => {
    if (event.source !== win.parent) return; // another frame or window
    const message = event.data;
    if (message?.jsonrpc !== '2.0' || message.method) return; // not a reply
    const call = waiting.get(message.id);
    if (!call) return;
    waiting.delete(message.id);
    if (message.error) call.reject(new Error(message.error.message));
    else if ('result' in message) call.resolve(message.result);
    else call.reject(new Error('Reply with no result'));
  });
  return {
    request: (method, params) => new Promise((resolve, reject) => {
      const id = nextId++;
      send({ id, method, params }); // if this throws, nothing is left waiting
      waiting.set(id, { resolve, reject });
    }),
    notify: (method, params) => send({ method, params }),
  };
}
```

Save this as `bridge-check.mjs`:

```js
import { createBridge } from './bridge.mjs';

const view = new EventTarget();
const sent = [];
view.parent = { postMessage: (message) => sent.push(message) };
const deliver = (source, data) => view.dispatchEvent(Object.assign(new Event('message'), { source, data }));

const { request, notify } = createBridge(view);
const hello = request('ui/initialize', {}); // real parameters left out
deliver(view.parent, { jsonrpc: '2.0', id: sent[0].id, result: {} });
await hello;
notify('ui/notifications/initialized');

const answer = request('tools/call', { name: 'get_orders' });
const { id } = sent.at(-1);
deliver({}, { jsonrpc: '2.0', id, result: 'forged by another frame' });
deliver(view.parent, { jsonrpc: '2.0', method: 'ui/notifications/tool-input', params: {} });
deliver(view.parent, { jsonrpc: '2.0', id: id + 1, result: 'for a different request' });
deliver(view.parent, { jsonrpc: '2.0', id, result: '2 orders' });
console.log(sent.map((message) => message.method).join(' '));
console.log(await answer);
```

It prints:

```text
ui/initialize ui/notifications/initialized tools/call
2 orders
```

The three other messages are ignored. The sample matches replies and sends notifications. Requests from the host, such as `ping` or `ui/resource-teardown`, need an answer and are left to you. The short example without an SDK in the specification rejects a waiting request when any other message arrives, so do not copy it as it is.

## Where it breaks in production

### The app is treated as a safe place

A tool can be marked for the app only, with `visibility: ["app"]`. A host that supports Apps keeps it away from the model. A host that does not sees an ordinary tool and may show it to the model, so register such tools only when the client declares the extension. Your server cannot prove that a person confirmed anything. Authorize every call there, and confirm large actions in your own product.

### It works in one host

Hosts differ in size, theme, display modes and what they allow. Read the host context you are given, do not assume a viewport and test the text fallback.

### A blocked request looks like a bug

The default policy allows no network connections. Declare the domains you need, expect the person to be warned about them and show a real error when a request is refused.

### The host trusts the view

If you build the host, a view is untrusted code. Sandbox it on a different origin, check the sender of every message, validate the shape and ask the person before a view causes anything with effect.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Text result only | Works in every host | Poor for tables, forms and charts |
| An MCP App | Real interface in the conversation | Another surface to secure and test |
| Self contained HTML | Fits the strict default policy | A larger resource to send |
| Loading from your domains | Smaller and easier to update | Needs declared domains and user trust |

## Interview questions

### Why does the view run in a sandboxed frame? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The HTML comes from a server the host may not control. The sandbox stops it reading the host page or the conversation, and everything it wants goes through messages the host can check.

**Follow-ups**

- What can a hostile view still do?

**Red flags**

- Injecting the HTML into the host page.

</details>

### A view shows stale data after an action. Where do you look? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Whether the view asked again or waited for a push, whether the reply matched the request id, whether the host cached the resource and whether the tool result itself was old.

**Follow-ups**

- How do you keep the model's view of the data in step with the screen?

**Red flags**

- Polling every second as the first answer.

</details>

### Design a refund screen that works inside an assistant. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A read tool returns the order as text and data. If the client declares the extension, the server also registers an app only refund tool, and the view calls it with an idempotency key after the person confirms. The server checks identity, permission and amount. It cannot see the confirmation, so large refunds are confirmed in your own product. Without Apps support there is no refund tool, only a link.

**Follow-ups**

- What stops the model from issuing the refund itself?

**Red flags**

- Trusting the amount sent by the view.

</details>

## Practise

**Exercise.** Extend the bridge with a timeout and with handling for a notification named `ui/notifications/tool-result`. Messages from any other window must still be ignored.

**Expected result.** A request with no reply rejects after the time you set and leaves nothing waiting. A forged notification does not reach your handler.
