---
title: "Agreeing an API contract with the backend"
description: "What the screen needs written down before either side builds: shapes, empty and failed states, ids and money. With a boundary check you can run."
order: 6
checked: 2026-12-28
sources:
  - name: "OpenAPI Specification"
    url: https://spec.openapis.org/oas/latest.html
  - name: "Pact documentation, contract testing"
    url: https://docs.pact.io/
  - name: "Mock Service Worker documentation"
    url: https://mswjs.io/docs/
  - name: "MDN, Number.MAX_SAFE_INTEGER"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/MAX_SAFE_INTEGER
cases: [contract-tests-msw, point-one-plus-point-two, date-shows-a-day-early]
related: [backend/api-design, frontend/design-docs-and-decisions]
---

## In brief

An API contract is the list of things both sides may rely on. The frontend knows which states the screen has to show, so it should write its half down: what can be missing, what can be empty, how failure looks and which values must survive the trip exactly.

## How it works

Start from the screen. For each thing it shows, ask:

- **Can it be missing, null or empty?** "No phone number", "not loaded" and "you may not see this" need different answers, or the screen guesses.
- **How does a list end?** A cursor or page number, the sort order, and what happens when items are added while someone pages.
- **How does failure look?** A status code, a stable error code the client can branch on, and which field was wrong. Messages change and get translated, so do not branch on them.
- **What must be exact?** JavaScript numbers are exact integers only up to [`Number.MAX_SAFE_INTEGER`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/MAX_SAFE_INTEGER). Send large ids as strings. Send money as a whole number of the smallest unit with its currency, and say whether a time is an instant or a calendar date.
- **What may be sent twice?** A double click or a retry must not create two orders.

Write it in a form a machine can read. An [OpenAPI](https://spec.openapis.org/oas/latest.html) document can generate types and mock responses. With it agreed, the screen can be built against a mock such as [Mock Service Worker](https://mswjs.io/docs/), which intercepts requests so the app's own fetching code runs unchanged.

Types generated from a document describe what was promised, not what arrives. Check the parts you depend on where the data comes in.

## Where it breaks in production

### The id that changes by one

An id larger than the safe integer range can be rounded by `JSON.parse`, with no error. The next request asks for a record that is not there, or for someone else's.

### The new value nobody handles

The server adds an order status. A `switch` with no default renders nothing. Agree that lists of values can grow, and decide what the screen shows for one it does not know.

### The mock that drifted

The screen passes against a mock that the real service stopped matching months ago. [Contract testing](https://docs.pact.io/) records what the client expects and checks it against the provider.

### Old clients

A tab opened last week still sends last week's request. Add fields, keep old ones until they are unused, and do not change the meaning of one.

## Trade-offs

A written schema costs time before anything shows on screen and saves it when two teams work in parallel. Runtime checks on every response catch drift and add code and work; check what you branch on, show or send back. A shared types package is quick inside one repository and hides the fact that deployed clients and servers can be different versions.

## Interview questions

### The design shows a list. What do you ask the backend before building it? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The shape of an item, which fields can be absent, the order, how more items are fetched, and what an empty list and an error look like.

**Follow-ups**

- What if the total count is expensive?
- What does the screen do while loading?

**Red flags**

- Asking only for an example response.

</details>

### Frontend and backend must be built in the same two weeks. How? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Agree the contract first, including errors and empty states. The frontend builds against mocks made from it, the backend tests its responses against it, and both integrate a thin slice early.

**Follow-ups**

- Who may change the contract, and how is the other side told?
- What do you demo at the end of week one?

**Red flags**

- Waiting for the endpoint.
- Mocks that only return the happy path.

</details>

### A field must change from a single value to a list. Plan it. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Add the list beside the old field, fill both, move clients, measure who still reads the old one, then remove it. Say what writes do during the overlap and how long old tabs and mobile builds live.

**Follow-ups**

- How do you know the old field is unused?
- When is a new version of the API the better answer?

**Red flags**

- Changing the type in place in one release.

</details>

## Practise

**Exercise.** Save this as `boundary.mjs` and run `node boundary.mjs`.

```js
// Read an order at the boundary: keep ids exact, and survive a status you do not know.
const KNOWN = ['paid', 'shipped'];

export function readOrder(json) {
  const data = JSON.parse(json);
  if (typeof data.id !== 'string') throw new Error('id must be a string');
  if (!Number.isSafeInteger(data.totalPaise)) throw new Error('totalPaise must be a whole number');
  return { id: data.id, totalPaise: data.totalPaise, status: KNOWN.includes(data.status) ? data.status : 'unknown' };
}

console.log(JSON.parse('{"id": 9007199254740993}').id);
console.log(readOrder('{"id": "9007199254740993", "totalPaise": 4990, "status": "returned"}'));
```

**Expected result.** The first line prints `9007199254740992`, which is not the number that was sent. The second keeps the id and reports the status as `unknown`. Now change `id` in the second call to a number and watch the check refuse it.
