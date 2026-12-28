---
title: "Writing an MCP server that you can leave running"
description: "One tool, a test, the 2026-07-28 protocol, and the security questions an interviewer or a reviewer will ask."
order: 4
checked: 2026-12-29
sources:
  - name: "MCP specification, revision 2026-07-28"
    url: https://modelcontextprotocol.io/specification/2026-07-28
  - name: "MCP specification, key changes in 2026-07-28"
    url: https://modelcontextprotocol.io/specification/2026-07-28/changelog
  - name: "MCP specification, Tools"
    url: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
  - name: "MCP TypeScript SDK, version 2, tools"
    url: https://ts.sdk.modelcontextprotocol.io/v2/servers/tools
  - name: "MCP TypeScript SDK, version 2, serving over stdio"
    url: https://ts.sdk.modelcontextprotocol.io/v2/serving/stdio
cases: [mcp-host-client-server, local-mcp-stdio-security, mcp-tools-vs-prompt]
related: [ai/tool-use, ai/evals]
---

## In brief

The Model Context Protocol (MCP) is a common way to plug tools and data into AI applications. You write a server once, and any application that speaks the protocol can use it. The application is the host; inside it, one client talks to each server.

For a frontend engineer it looks like a small JSON-RPC API with a discovery endpoint. The unusual part is the caller: a model decides what to call, and text it has read can influence that decision.

## How it works

A server can offer tools (functions the model may call), resources (data the application can read) and prompts (templates a person picks). Most start with tools.

It runs in one of two ways. Over **stdio**, the host starts it as a local process and the two talk over standard input and output. Over **Streamable HTTP**, it is a web service with one endpoint.

The [2026-07-28 revision](https://modelcontextprotocol.io/specification/2026-07-28/changelog) made the protocol stateless. There is no opening handshake and no session id: each request states its protocol version and the client's capabilities. A server that needs to remember something across calls returns an id and takes it back as an argument. Many clients still speak an older revision, so check what yours negotiates.

This is a whole server with version 2 of the TypeScript SDK. Install it with `npm install @modelcontextprotocol/server @modelcontextprotocol/client zod` (tested with 2.6.0). Save as `server.mjs`:

```js
import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';

const orders = new Map([
  ['A1', { status: 'shipped', owner: 'ana' }],
  ['B2', { status: 'packing', owner: 'ben' }],
]);

// The user comes from whoever started the server or signed in, never from the model.
export function createServer(user) {
  const server = new McpServer({ name: 'orders', version: '1.0.0' });
  server.registerTool(
    'get_order',
    {
      description: 'Status of one order that belongs to the signed-in user',
      inputSchema: z.object({ orderId: z.string().regex(/^[A-Z]\d+$/).describe('Order number, for example A1') }),
      outputSchema: z.object({ status: z.string() }),
      annotations: { readOnlyHint: true },
    },
    async ({ orderId }) => {
      const order = orders.get(orderId);
      if (!order || order.owner !== user) {
        // the same words for "missing" and "not yours", so neither can be probed
        return { content: [{ type: 'text', text: `No order ${orderId} on this account` }], isError: true };
      }
      return {
        content: [{ type: 'text', text: `${orderId} is ${order.status}` }],
        structuredContent: { status: order.status },
      };
    },
  );
  return server;
}
```

To run it under a host, save as `stdio.mjs` and give the host the command `node` with the full path to `stdio.mjs` as its argument, and `ORDERS_USER` set:

```js
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createServer } from './server.mjs';

const user = process.env.ORDERS_USER;
if (!user) throw new Error('Set ORDERS_USER');
void serveStdio(() => createServer(user));
console.error('orders server ready'); // stderr: stdout belongs to the protocol
```

And the test, `server.test.mjs`. Run it with `node --test server.test.mjs`:

```js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { createServer } from './server.mjs';

test('ana sees her own order and nobody else’s', async () => {
  const handler = createMcpHandler(() => createServer('ana')); // no port: requests stay in this process
  const client = new Client({ name: 'test', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
  await client.connect(new StreamableHTTPClientTransport(new URL('http://test.local/mcp'), {
    fetch: (url, init) => handler.fetch(new Request(url, init)),
  }));
  const ask = (args) => client.callTool({ name: 'get_order', arguments: args });

  assert.deepEqual((await ask({ orderId: 'A1' })).structuredContent, { status: 'shipped' });
  assert.equal((await ask({ orderId: 'B2' })).isError, true); // ben's
  assert.equal((await ask({ orderId: 'the blue one' })).isError, true); // fails the schema
  await assert.rejects(client.callTool({ name: 'delete_order', arguments: {} }), { code: -32602 });

  await client.close();
  await handler.close();
});
```

The last two assertions show the two kinds of failure. Bad arguments come back as a result with `isError: true`, which the model can read and correct. A tool that does not exist is a protocol error.

## Where it breaks in production

### One `console.log` breaks the stdio server

Standard output carries the protocol, and the host [parses every line of it as a message](https://ts.sdk.modelcontextprotocol.io/v2/serving/stdio). Log to standard error.

### A thrown error leaks what was in it

`McpServer` turns an exception into an error result that carries the exception's message, and the model sees it. A database driver's message can name tables and hosts. Catch and write your own.

### The old client never moved

In version 2 of the SDK, a client uses the older handshake unless you ask for negotiation (`versionNegotiation: { mode: 'auto' }`, as in the test). Test your server with both an old and a new client.

### The annotation was trusted

`readOnlyHint` is a hint for the host's interface. The specification says clients [must treat annotations as untrusted](https://modelcontextprotocol.io/specification/2026-07-28/server/tools) unless the server is trusted, and nothing stops a "read only" tool from writing. Enforce permissions in the tool.

### The local server can do anything you can

A stdio server is a process with your user's permissions. Installing one is installing a program. Pin the version, read what it does, and give it only the folders and keys it needs.

### A tool description carries instructions

Descriptions and results are read by the model. A hostile or compromised server can put instructions there. Connect servers you have a reason to trust, show people what a tool is about to do, and ask before anything destructive.

## Trade-offs

| Transport | For | Against |
|---|---|---|
| stdio | No network, simple for one person's machine | Installed and updated per machine; runs with that user's rights |
| Streamable HTTP | One deployment, central logs and updates | You must do authentication, limits and tenancy |

| Choice | For | Against |
|---|---|---|
| Tool | The model can act when it needs to | It may act when it should not |
| Resource | The application decides what goes in context | The model cannot fetch it on its own |
| A plain API and a prompt | Nothing new to run | Every host integrates it again |

## Interview questions

### What problem does MCP solve? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Without it, each AI application writes its own integration for each tool. With a shared protocol, a tool is written once as a server and any compatible host can list and call it.

**Follow-ups**

- What is the difference between a tool and a resource?
- Which side runs the model?

**Red flags**

- "MCP is a model."
- "The server calls the model to decide which tool to use."

</details>

### Your server works in one host and not another. How do you find out why? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Check what protocol revision each side speaks, read the host's server log (standard error), run the server under a test client or an inspector, look for anything written to standard output, and check the environment variables and working directory the host starts it with.

**Follow-ups**

- The host starts your process in `/`. What did you assume?
- How would a test have caught it?

**Red flags**

- Reinstalling until it works.
- Adding `console.log` to a stdio server.

</details>

### You are exposing a company API as a remote MCP server. What must be true before launch? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Each request is authenticated and authorised as the real user; tokens issued for your server are not passed on to other services; tools are narrow; writes are idempotent and audited; there are rate limits and timeouts; errors leak nothing; and there is a switch to turn a tool off.

**Follow-ups**

- Where does the user's identity come from inside a tool?
- A retry arrives after a timeout on a write. What happens?

**Red flags**

- One service key with full access behind every user.
- A `userId` argument the model fills in.

</details>

### Should every internal team run its own MCP server? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Weigh ownership against sprawl. Teams own their tools; a platform gives them authentication, logging, review and a registry; a gateway or allow list decides what each assistant may reach. Measure which tools are used and remove the rest. Some things should stay ordinary APIs.

**Follow-ups**

- How do you version a tool that many hosts use?
- Two servers offer a tool with the same name.

**Red flags**

- Wrapping every endpoint automatically and calling it done.
- No owner for a server after launch.

</details>

## Practise

**Exercise.** Add a `cancel_order` tool. It must refuse shipped orders, refuse other people's orders, and be safe to call twice.

**Expected result.** The test cancels `B2` as `ben`, cancels it again and gets the same success without a second effect, gets `isError` for `A1` as `ana` because it has shipped, and gets `isError` for `B2` as `ana` with the same words as for an order that does not exist. A new server instance is built for each request here, so whatever records the cancellation must live outside `createServer`.
