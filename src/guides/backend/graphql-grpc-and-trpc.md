---
title: "REST, GraphQL, gRPC and tRPC"
description: "What each style of API is good at, what it costs and how it fails. With batching to fix the many queries a resolver can cause."
order: 39
checked: 2026-12-28
sources:
  - name: "GraphQL: serving over HTTP"
    url: https://graphql.org/learn/serving-over-http/
  - name: "GraphQL: performance"
    url: https://graphql.org/learn/performance/
  - name: "GraphQL: security"
    url: https://graphql.org/learn/security/
  - name: "gRPC: core concepts"
    url: https://grpc.io/docs/what-is-grpc/core-concepts/
  - name: "gRPC: gRPC-Web basics"
    url: https://grpc.io/docs/platforms/web/basics/
  - name: "gRPC-Web: README, streaming support"
    url: https://github.com/grpc/grpc-web
  - name: "tRPC: concepts"
    url: https://trpc.io/docs/concepts
related:
  - backend/api-design
  - backend/http-caching
  - backend/authorization-and-multi-tenancy
  - backend/websockets-and-sse
---

## In brief

The four are ways for a client to ask a server for work. They differ in who decides the shape of the answer, how the contract is written and what the network in between understands. Choose by who your callers are.

## How it works

- **REST over HTTP.** Resources with addresses, acted on with HTTP methods. Browsers, proxies and caches already understand it.
- **GraphQL.** Usually one endpoint. The client names the fields it wants and the server resolves them one by one. Queries and mutations are sent with POST, and queries may also use GET.
- **gRPC.** The contract is written in a schema and code is generated from it. A call can be one request and one reply, or a stream from the server, from the client or both. A browser needs gRPC-Web and a proxy, usually Envoy. gRPC-Web supports single calls and server streams only, and server streams need its text mode.
- **tRPC.** Server functions that a TypeScript client calls with the types carried across. It is designed for TypeScript monorepos, where client and server change together.

Save this as `resolvers.mjs`.

```js
// A resolver per field is easy to write and easy to make slow.
let calls = 0;
const authors = new Map([[1, 'Ines'], [2, 'Aziz'], [3, 'Malia']]);
const posts = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, authorId: (i % 3) + 1 }));
const db = async (ids) => ((calls += 1), ids.map((id) => authors.get(id)));

// Collect the keys asked for in one tick, then make one call.
function batcher(load) {
  let queue = [];
  return (key) =>
    new Promise((resolve) => {
      if (queue.length === 0) {
        queueMicrotask(async () => {
          const batch = queue;
          queue = [];
          const keys = [...new Set(batch.map((item) => item.key))];
          const values = await load(keys);
          for (const item of batch) item.resolve(values[keys.indexOf(item.key)]);
        });
      }
      queue.push({ key, resolve });
    });
}

calls = 0;
await Promise.all(posts.map(async (post) => (await db([post.authorId]))[0]));
console.log(`one call per post: ${calls}`);

calls = 0;
const author = batcher(db);
const names = await Promise.all(posts.map((post) => author(post.authorId)));
console.log(`batched: ${calls}, first three: ${names.slice(0, 3).join(', ')}`);
```

It prints:

```text
one call per post: 30
batched: 1, first three: Ines, Aziz, Malia
```

The same data took 30 calls with one key each and one call when the keys were collected.

## Where it breaks in production

- **One query per item.** A resolver that loads an author runs once for every post. Collect the keys and load them together, as the sample does.
- **Queries that cost too much.** A client can ask for deeply nested data. Limit depth and cost, or for your own clients allow only documents registered in advance.
- **Errors inside a 200.** A GraphQL answer with partial data can report errors and still be successful to the network. Monitor the errors, not only status codes.
- **Permissions in the wrong place.** Check them in the business logic that resolvers call, so that every path to a field is covered.
- **No deadline.** A gRPC call can carry one. Set it, or a slow service holds its callers.

## Trade-offs

| Style | Good for | Watch for |
|---|---|---|
| REST | Public APIs, caching, many kinds of caller | Several calls, or more data than needed |
| GraphQL | Many screens with different needs over many sources | Cost of queries, caching, monitoring |
| gRPC | Calls between services, streams | Browser support, harder to read by eye |
| tRPC | One TypeScript team on both sides | Callers outside that code get no help |

## Interview questions

### When would you not use GraphQL? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When there are few clients with similar needs, or when HTTP caching of public resources matters most. REST is simpler to run and to read.

**Follow-ups**

- What would make you change your mind?

**Red flags**

- Saying it is always faster.

</details>

### A GraphQL page takes 31 database queries. Why, and what do you do? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A resolver loads one related item per row. Batch the keys collected in one tick into one query, keep the batcher per request, and check the plan of the batched query.

**Follow-ups**

- Why per request?

**Red flags**

- Adding a cache and leaving the loop.

</details>

### Choose an API style for a product with a web app, a mobile app and partners. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask who changes with whom. Partners need a stable, documented contract, often REST with an OpenAPI description. Your own apps may use a layer shaped to their screens. Say how each is versioned and limited.

**Follow-ups**

- Partners ask for GraphQL.

**Red flags**

- One style for everything because it is new.

</details>

### How do you stop one client from overloading a GraphQL API? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Trusted documents for first party clients. For others, limits on depth, list sizes and computed cost, timeouts, and rate limits counted by cost as well as by request. Measure the real queries before setting numbers.

**Follow-ups**

- A valid query is simply expensive.

**Red flags**

- A limit on requests per minute alone.

</details>

## Practise

**Exercise.** In `resolvers.mjs`, load the authors of the first fifteen posts, wait, then load the other fifteen. Predict the number of batched calls.

**Expected result.** Two. A batch holds the keys asked for in the same tick, so waiting between them starts a second call.
