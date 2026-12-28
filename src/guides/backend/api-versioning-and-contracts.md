---
title: "Contracts and versioning"
description: "Change an API without breaking the callers you cannot update: what counts as breaking, how to announce removal and how to know who still calls."
order: 40
checked: 2026-12-28
sources:
  - name: "OpenAPI Specification"
    url: https://spec.openapis.org/oas/latest.html
  - name: "Protocol Buffers: proto3 language guide"
    url: https://protobuf.dev/programming-guides/proto3/
  - name: "RFC 9745: the Deprecation header"
    url: https://www.rfc-editor.org/rfc/rfc9745.html
  - name: "RFC 8594: the Sunset header"
    url: https://www.rfc-editor.org/rfc/rfc8594.html
related:
  - backend/api-design
  - backend/graphql-grpc-and-trpc
  - backend/migrations-without-downtime
---

## In brief

Once someone else calls your API, the shape is a promise. Write it down, add to it without taking away, and when you must remove something say when and check who still depends on it.

## How it works

- **A written contract.** OpenAPI describes an HTTP API so that people and tools can read it. A `.proto` file does the same for protocol buffers. Check changes against it in CI.
- **Add, do not change.** A new optional field is safe for clients that ignore what they do not know.
- **Breaking.** Removing or renaming a field, changing its type or meaning, requiring new input. A new value in a list of choices can break a client that handles only the old ones.
- **Field numbers.** In protocol buffers, never reuse a number. Reserve the ones you remove.
- **Announce.** The `Deprecation` header gives the date something was or will be deprecated, and `Sunset` the time it is likely to stop answering.

Save this as `contract.mjs`.

```js
// Compare two versions of a response. What can break a client that already exists?
const before = { id: 'string', total: 'number', note: 'string', status: ['open', 'paid'] };
const after = { id: 'string', total: 'string', status: ['open', 'paid', 'refunded'], currency: 'string' };

function changes(old, next) {
  return [...new Set([...Object.keys(old), ...Object.keys(next)])].flatMap((field) => {
    if (!(field in next)) return [`breaking: ${field} removed`];
    if (!(field in old)) return [`safe: ${field} added`];
    if (Array.isArray(old[field])) {
      const added = next[field].filter((value) => !old[field].includes(value));
      return added.length ? [`check: ${field} can now be ${added.join(', ')}`] : [];
    }
    return old[field] === next[field] ? [] : [`breaking: ${field} is now a ${next[field]}`];
  });
}

console.log(changes(before, after).join('\n'));
```

It prints:

```text
breaking: total is now a string
breaking: note removed
check: status can now be refunded
safe: currency added
```

Two changes here break existing clients and one needs thought, although the new shape looks like a small tidy up.

## Where it breaks in production

- **A rename that looked small.** It is a removal and an addition at once.
- **Same name, new meaning.** Totals that start to include tax pass every type check.
- **Strict clients.** A client that rejects unknown fields turns every addition into a break. Say in your documentation that fields may be added.
- **Nobody knows who calls.** Without identified callers and usage counts, a removal is a guess.
- **Announced and forgotten.** A header that nobody reads is not notice. Contact the callers who still use it.

## Trade-offs

| Way to version | Gain | Cost |
|---|---|---|
| Version in the path | Visible and easy to route | Each new version bundles many changes, so each move is large |
| Version in a header or date | Finer steps | Harder to see and test |
| No versions, only additions | Callers never have to move | Old shapes pile up |
| Separate deployments per version | Isolation | Every fix is made more than once |

## Interview questions

### Is adding a field a breaking change? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Not for a client that ignores fields it does not know. It is for one that rejects them, so say in the contract that fields may be added.

**Follow-ups**

- And adding a required request field?

**Red flags**

- Saying any change needs a new version.

</details>

### You need to change a total from a number to a string. How? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Add a new field with the new type beside the old one, move callers over, watch usage of the old one, then remove it with notice.

**Follow-ups**

- Why not change it in version 2 only?

**Red flags**

- Changing it and telling support.

</details>

### How do you stop breaking changes reaching production? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Compare the contract in every pull request and fail on breaking changes, run consumer tests where you have them, and require a named decision to override.

**Follow-ups**

- The comparison misses a change of meaning.

**Red flags**

- Relying on review alone.

</details>

### Retire an endpoint used by two hundred customers. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Measure who uses it and how much, offer the replacement and a guide, announce a date in headers, documentation and directly, help the large users, try short planned outages with warning, then remove and watch.

**Follow-ups**

- One large customer will not move.

**Red flags**

- Removing it on the date with no usage data.

</details>

## Practise

**Exercise.** In `contract.mjs`, rename `total` to `amount` in the new shape and keep it a number. Predict the report before you run it.

**Expected result.** It reports that `total` was removed and `amount` added. A rename breaks old callers even when nothing else changes.
