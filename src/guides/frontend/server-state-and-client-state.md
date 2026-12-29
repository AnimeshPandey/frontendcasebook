---
title: "Server state is a copy: caching, staleness and optimistic updates"
description: "Data from a server is a cached copy that others can change. Keep it apart from state your page owns, and undo a failed update without losing later ones."
order: 62
checked: 2026-12-29
sources:
  - name: "TanStack Query, important defaults"
    url: https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults
  - name: "TanStack Query, optimistic updates"
    url: https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates
  - name: "React, useOptimistic"
    url: https://react.dev/reference/react/useOptimistic
cases: [optimistic-ui-rollback, fetch-race-abort, stale-while-revalidate, closure-stale-state]
book: [09-normalized-cache, 10-optimistic-ui, 46-query-cache-and-invalidation, 180-cache-that-stays-honest]
related: [frontend/cancelling-async-work, frontend/fast-navigation-without-stale-pages]
---

## In brief

Whether a menu is open belongs to your page. A list of orders belongs to the server, and what you hold is a copy that was true when you asked. Treating the two the same way causes stale screens and lost edits.

## How it works

### Two kinds of state

Client state is yours: your page is the authority for it. Server state needs a key, a way to fetch it, a rule for when it is stale and a way to refresh it. A query library gives you these. TanStack Query treats cached data as stale by default and refetches stale data on occasions such as the window regaining focus. `staleTime` sets how long data stays fresh.

### After a write

Either refetch what the write affected, or put the server's reply into the cache. Refetching is simple and costs a request. Writing into the cache is quick and you must find every place that shows the item.

### Optimistic updates

Show the expected result at once, then confirm or undo it. Undo only your own change. Restoring a snapshot taken before the request also removes whatever happened since.

### Order

Replies can arrive in a different order from the requests. Ignore a reply that is older than what you already show, by aborting the earlier request or by comparing a version from the server.

## Where it breaks in production

- A list is copied into component state once and never updates when the cache does.
- A failed save restores an old snapshot and removes an item added after it.
- A slow reply to an old search overwrites the newer results.
- Every component fetches the same resource under a slightly different key.
- An optimistic row has no real id yet, and a second action on it fails.

## Trade-offs

- Refetching after writes is hard to get wrong and uses more requests.
- A normalised cache updates an item everywhere and is more code to keep right.
- Optimistic updates feel fast and are a bad fit when the server often refuses or computes the result.

## Interview questions

### Why not keep fetched data in a global store like any other state? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** You can, but then you write loading flags, errors, caching, refetching and removal of duplicate requests yourself. The data also goes stale without you knowing. A query cache does that bookkeeping by key.

**Follow-ups**

- What goes into the key?
- What stays in the store?

**Red flags**

- Says a store is always wrong.
- Has no answer for how the data is refreshed.

</details>

### Two quick likes, the first fails, and both disappear. Why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** The failure handler restored the value saved before the first request, which was also before the second. Remove only the failed change, or refetch after the last pending write settles.

**Follow-ups**

- How would you count likes safely?
- What should the person see?

**Red flags**

- Disables the button and calls it fixed, without the reason.
- Ignores the second request.

</details>

### Design the client state for a task board that several people edit. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Cache server data by id, keep drafts and view settings on the client, send writes with the version they were based on, apply live updates only if newer, and define what the person sees when the server refuses because the task changed.

**Follow-ups**

- What happens offline?
- How do you test ordering?

**Red flags**

- Assumes the last write wins is fine for every field.
- Has no conflict path.

</details>

## Practise

**Exercise.** Both functions add an item optimistically. Predict what each list holds when the slow save fails and the quick one succeeds. It needs only Node. Save as `optimistic.mjs` and run `node optimistic.mjs`.

```js
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
let list;
let nextId = 1;

async function addWithSnapshot(name, ms, fails) {
  const before = list;
  list = [...list, { id: nextId++, name }]; // show it at once
  await wait(ms); // the server answers
  if (fails) list = before;
}

async function addWithUndo(name, ms, fails) {
  const id = nextId++; // a temporary id of its own
  list = [...list, { id, name }];
  await wait(ms);
  if (fails) list = list.filter((x) => x.id !== id);
}

for (const add of [addWithSnapshot, addWithUndo]) {
  list = [{ id: 0, name: 'milk' }];
  // Bread is slow and fails. Eggs is quick and is saved.
  await Promise.all([add('bread', 20, true), add('eggs', 10, false)]);
  console.log(add.name, list.map((x) => x.name).join(', '));
}
```

**Expected result.** `addWithSnapshot milk` has lost the eggs, which the server saved. `addWithUndo milk, eggs` is right. It removes its own entry by a temporary id. Removing by name would also delete a saved item with the same name.
