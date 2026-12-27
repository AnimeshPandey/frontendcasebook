---
title: API design that survives its callers
description: Methods, status codes, one error shape, cursors, safe concurrent updates and how to change an API people already use.
order: 5
checked: 2026-12-27
sources:
  - name: "RFC 9110: HTTP Semantics (idempotent methods, If-Match, 409 and 412)"
    url: https://www.rfc-editor.org/rfc/rfc9110.html
  - name: "RFC 9457: Problem Details for HTTP APIs"
    url: https://www.rfc-editor.org/rfc/rfc9457.html
  - name: "RFC 6585: Additional HTTP Status Codes (428 and 429)"
    url: https://www.rfc-editor.org/rfc/rfc6585.html
  - name: "RFC 9745: The Deprecation HTTP Response Header Field"
    url: https://www.rfc-editor.org/rfc/rfc9745.html
  - name: "RFC 8594: The Sunset HTTP Header Field"
    url: https://www.rfc-editor.org/rfc/rfc8594.html
cases:
  - pagination-cursor
  - optimistic-lock-version
book:
  - 47-api-styles-and-bff
related:
  - backend/idempotency-keys
  - backend/webhooks-and-outbox
---

## In brief

An API is a promise to code you cannot redeploy. As a frontend engineer you have been on the receiving end: a field that changed type, an error that was a string one day and an object the next, a list that repeated a row. Designing one well means deciding, before anyone calls it, what a retry does, what an error looks like, what happens when two people write at once, and how the thing will change.

## How it works

**Methods carry promises.** RFC 9110 defines which requests can be repeated.

| Method | Safe (only reads) | Idempotent (repeating it has the same intended effect) |
|---|---|---|
| GET, HEAD, OPTIONS | yes | yes |
| PUT, DELETE | no | yes |
| POST, PATCH | no | not promised |

A client, a proxy or a library may retry an idempotent request on its own after a lost connection. If your GET writes, or your PUT appends, that retry is a bug you designed. For POST, [an idempotency key](/guides/backend/idempotency-keys/) adds the promise.

**One error shape.** RFC 9457 defines `application/problem+json`: `type` (a URI that names the kind of problem, and the thing clients should switch on), `title`, `status`, `detail` and `instance`, plus your own fields.

**Cursors.** A cursor says "after this item", so rows added or removed earlier in the list cannot shift the next page. Keep it opaque, so you can change what is inside.

**Two writers.** The server sends a version as an `ETag`. A writer sends it back in `If-Match`. If the thing has changed since, the server answers 412 and nothing is written. To insist that writers do this, answer 428 when the header is missing.

This server has all four. Save it as `api.mjs`.

```js
import http from 'node:http';

const invoices = new Map(
  ['inv_1', 'inv_2', 'inv_3'].map((id, i) => [id, { id, total: (i + 1) * 500, status: 'draft', version: 1 }]),
);

const send = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'content-type': 'application/json', ...headers });
  res.end(JSON.stringify(body));
};
const problem = (res, status, type, title, extra = {}) =>
  send(res, status, { type: `https://api.example.com/problems/${type}`, title, status, ...extra }, { 'content-type': 'application/problem+json' });
const etag = (invoice) => `"v${invoice.version}"`;

async function readJson(req, limit = 10_000) {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (text.length > limit) throw Object.assign(new Error('too large'), { tooLarge: true });
  }
  return JSON.parse(text);
}

function list(res, url) {
  const limit = Math.min(Math.max(Math.trunc(Number(url.searchParams.get('limit'))) || 2, 1), 100);
  const after = Buffer.from(url.searchParams.get('cursor') ?? '', 'base64url').toString();
  if (url.searchParams.has('cursor') && !/^inv_\d+$/.test(after)) return problem(res, 400, 'bad-cursor', 'Use the next_cursor you were given');
  const rows = [...invoices.values()].filter((i) => i.id > after).sort((a, b) => (a.id < b.id ? -1 : 1));
  const data = rows.slice(0, limit);
  const next_cursor = rows.length > limit ? Buffer.from(data.at(-1).id).toString('base64url') : null;
  send(res, 200, { data, next_cursor });
}

async function patch(req, res, invoice) {
  let change;
  try {
    change = await readJson(req);
  } catch (error) {
    if (error.tooLarge) return problem(res, 413, 'too-large', 'The body is too large');
    return problem(res, 400, 'bad-json', 'The body is not JSON this API accepts');
  }
  // Check the version after the last await, so nothing can slip between check and write.
  const match = req.headers['if-match'];
  if (!match) return problem(res, 428, 'precondition-required', 'Send If-Match with the ETag you read');
  const tags = match.split(',').map((tag) => tag.trim()); // a list is allowed, and * means any version
  if (match !== '*' && !tags.includes(etag(invoice))) return problem(res, 412, 'stale', 'Someone else changed this invoice');
  // Name the fields a caller may change. Never copy the whole body onto the record.
  if (typeof change !== 'object' || change === null || Array.isArray(change))
    return problem(res, 422, 'invalid-change', 'Send an object', { rejected: [] });
  const extra = Object.keys(change).filter((key) => key !== 'status');
  if (extra.length || !['sent', 'void'].includes(change.status))
    return problem(res, 422, 'invalid-change', 'Only status can change, to sent or void', { rejected: extra });
  invoice.status = change.status;
  invoice.version += 1;
  send(res, 200, invoice, { etag: etag(invoice) });
}

const notAllowed = (res, allow) => {
  res.setHeader('allow', allow);
  problem(res, 405, 'method-not-allowed', `Use ${allow}`);
};

async function route(req, res) {
  if (!req.url.startsWith('/')) return problem(res, 400, 'bad-request', 'Send a path');
  const url = new URL(`http://localhost${req.url}`);
  if (url.pathname === '/invoices') return req.method === 'GET' ? list(res, url) : notAllowed(res, 'GET');
  const invoice = invoices.get(url.pathname.match(/^\/invoices\/(\w+)$/)?.[1]);
  if (!invoice) return problem(res, 404, 'not-found', 'No such invoice');
  if (req.method === 'GET') return send(res, 200, invoice, { etag: etag(invoice) });
  if (req.method === 'PATCH') return patch(req, res, invoice);
  notAllowed(res, 'GET, PATCH');
}

// Nothing awaits a request handler, so an error that escapes it ends the process.
export const server = http.createServer((req, res) => {
  route(req, res).catch((error) => {
    console.error(error); // log it here; the caller gets no details
    if (!res.headersSent) problem(res, 500, 'internal', 'Something went wrong');
  });
});
```

And a caller, `client.mjs`:

```js
import { server } from './api.mjs';

await new Promise((done) => server.listen(0, done));
const base = `http://localhost:${server.address().port}`;
const call = async (path, options) => {
  const res = await fetch(base + path, options);
  return { status: res.status, etag: res.headers.get('etag'), body: await res.json() };
};
const patch = (body, ifMatch) =>
  call('/invoices/inv_1', { method: 'PATCH', headers: ifMatch ? { 'if-match': ifMatch } : {}, body });

const page1 = await call('/invoices?limit=2');
const page2 = await call(`/invoices?limit=2&cursor=${page1.body.next_cursor}`);
console.log('pages   ', page1.body.data.map((i) => i.id).join(' '), '|', page2.body.data.map((i) => i.id).join(' '), '| next', page2.body.next_cursor);

const read = await call('/invoices/inv_1');
console.log('no match', (await patch('{"status":"sent"}')).status);
console.log('first   ', (await patch('{"status":"sent"}', read.etag)).status);
console.log('second  ', (await patch('{"status":"void"}', read.etag)).status);
const sneaky = await patch('{"status":"void","total":0}', '"v2"');
console.log('sneaky  ', sneaky.status, sneaky.body.rejected.join(' '));
console.log('bad json', (await patch('{', '"v2"')).status);
server.close();
```

`node client.mjs` prints:

```text
pages    inv_1 inv_2 | inv_3 | next null
no match 428
first    200
second   412
sneaky   422 total
bad json 400
```

The second writer used the version they had read before the first one saved. Without `If-Match`, they would have voided a sent invoice without knowing it was sent.

## Where it breaks in production

### A change that looks safe and is not

Adding an optional field is usually safe. Renaming one, removing one, changing a type, making an input required or adding a value to a list that clients switch over all break someone. Decide which of these you promise never to do, and test the promise against recorded requests from real callers.

### Removing something without telling the machine

A changelog reaches people. A response header reaches code and logs. `Deprecation` (RFC 9745) says a resource is deprecated, or will be, from a date. `Sunset` (RFC 8594) says when it is expected to stop responding. The sunset date must not be earlier than the deprecation date. Count who still calls the old one before you switch it off.

### The body is trusted

Copying a request body onto a record lets a caller set `total`, `role` or `owner_id`. Name the fields each endpoint accepts. Validate types and ranges at the edge, and limit body size before parsing.

### 200 for everything

`{ "ok": false }` with status 200 defeats retries, caches, monitoring and every HTTP client's error handling. Use the status code, then explain in the body.

### Errors that leak

A stack trace or a database message in a response tells an attacker your file paths, table names and versions. Log it with a request id, and send the caller the id.

## Trade-offs

| Style | Good at | Watch for |
|---|---|---|
| REST over HTTP | Public APIs, HTTP caching, any client | Several round trips, or fields nobody needs |
| GraphQL | Many screens that need different shapes | Cost limits, batching and caching become your work |
| RPC (gRPC, tRPC) | Calls between services or one TypeScript codebase | Tight coupling to the schema or the types |

| Paging | Good at | Watch for |
|---|---|---|
| Offset and limit | Jumping to page 40, small stable lists | Repeats and gaps when rows change, and slow deep pages |
| Cursor | Feeds and large tables | No jumping, and the sort key must be unique |

| Versioning | Good at | Watch for |
|---|---|---|
| Only additive changes | No version to manage | Old fields stay for years |
| Version in the path | Obvious and easy to route | Two copies to run |
| Version by date in a header | Small steps per caller | Translation code for every change |

## Interview questions

### A user double clicks Pay. What should the API do? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The button should disable, and that is not enough, because requests are also retried by code. The client creates one idempotency key for the payment attempt and sends it with both requests. The server stores the key with the result and returns the same result for a repeat.

**Follow-ups**

- What if the second request arrives while the first is still running?
- What if the same key comes with a different amount?

**Red flags**

- "I would debounce the button" and nothing on the server.

</details>

### Design the errors for a public API. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The right status code, and one body shape everywhere, such as problem details: a stable `type` that code can switch on, a readable `title` and `detail`, field level errors for validation, and a request id. Say which errors are worth retrying, and send `Retry-After` with 429 and 503.

**Follow-ups**

- 400 or 422 for a value that parses but is not allowed?
- How do you change an error message without breaking a client?

**Red flags**

- Clients matching on the message text.

</details>

### Two people edit the same record. What happens in your API? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Say what should happen, then enforce it. A version or ETag on the record, `If-Match` on the write, 412 when stale, and a screen that shows what changed and lets the person decide. The check and the write must be one atomic step in the database, such as `UPDATE ... WHERE version = $1`.

**Follow-ups**

- When is last write wins acceptable?
- The two edits touch different fields. Must one fail?

**Red flags**

- Read, compare in application code, then write, with no lock or condition.

</details>

### You must remove a field that other companies use. Walk me through it. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Measure who reads it, per caller. Ship the replacement first. Announce a date, mark responses with `Deprecation` and `Sunset`, contact the heavy users, and watch the numbers fall. Offer a short opt out for stragglers, then remove it. If it cannot be measured, say so and plan for that.

**Follow-ups**

- How would you know whether a caller reads a field?
- A large customer will not move in time. What then?

**Red flags**

- "Bump the version" with no plan for the old one.

</details>

### A list endpoint is slow on page 500. Why, and what would you change? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** With an offset the database still reads and discards every earlier row. Switch to a cursor on a unique sort key with a matching index, so each page is a range scan. Check the query plan before and after. Keep offset only if people truly jump to a page number.

**Follow-ups**

- The sort is by name, which is not unique. What goes in the cursor?
- The product wants a total count. What does that cost?

**Red flags**

- Adding a cache first.

</details>

## Practise

**Exercise.** Change the list so it sorts by `total`, largest first, and still pages with a cursor. Add a test that inserts an invoice with the largest total between page one and page two.

**Expected result.** The cursor carries both the total and the id, because totals repeat. Page two returns the same items with or without the insert: nothing repeats and nothing is skipped. An offset version of the same test repeats one row.
