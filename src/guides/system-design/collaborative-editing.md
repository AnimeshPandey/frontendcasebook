---
title: "Design collaborative editing"
description: "Two people type at once: why positions fail, how ids and CRDTs converge, when a server can decide, and what presence and offline need."
order: 10
checked: 2026-12-28
sources:
  - name: "Yjs: document updates"
    url: https://docs.yjs.dev/api/document-updates
  - name: "Figma: how multiplayer works"
    url: https://www.figma.com/blog/how-figmas-multiplayer-technology-works/
related:
  - backend/websockets-and-sse
  - backend/replication-and-consistency
  - system-design/chat-messaging
  - ai/streaming-through-your-server
---

## In brief

Several people edit one document and each sees their own typing at once. The copies must end up the same. Positions such as "insert at 2" stop meaning the same thing as soon as someone else types, so the design is about naming edits in a way that survives that.

## How it works

- **Edit locally first**, then send the change. Waiting for the server makes typing feel slow.
- **Name things, not positions.** Give each character or object an id, and say "after this id".
- **CRDT.** The data is built so that replicas which have the same updates hold the same result. Yjs says its updates can be applied in any order and more than once.
- **Server decides.** With one server, it can order the changes. Figma describes taking ideas from CRDTs while letting its server have the last word, for example the last value wins for one property of one object.
- **Presence** (cursors, who is here) is short lived. Send it apart from the document and do not store it.
- **Persistence.** Keep a snapshot and the updates since, and compact them.

Save this as `merge.mjs`.

```js
// Each character has its own id and names the character it was typed after.
const base = [{ id: 'a1', after: 'start', char: 'c' }, { id: 'a2', after: 'a1', char: 't' }];
const ana = { id: 'b1', after: 'a1', char: 'a' }; // ct -> cat
const ben = { id: 'c1', after: 'a2', char: 's' }; // ct -> cts

function text(ops) {
  const unique = new Map(ops.map((op) => [op.id, op]));
  const children = (parent) => [...unique.values()]
    .filter((op) => op.after === parent)
    .sort((x, y) => (x.id < y.id ? 1 : -1));
  const walk = (parent) => children(parent).map((op) => op.char + walk(op.id)).join('');
  return walk('start');
}

console.log('ana then ben:', text([...base, ana, ben]));
console.log('ben then ana:', text([...base, ben, ana]));
console.log('ana twice:   ', text([...base, ana, ben, ana]));
```

It prints:

```text
ana then ben: cats
ben then ana: cats
ana twice:    cats
```

The result depends only on which edits are in the set, so order and repeats do not matter. This toy has no delete. An edit that points to one that has not arrived is left out until it does.

## Where it breaks in production

- **Index based edits.** Two inserts at the same place land differently on each side.
- **Delete and edit at once.** Someone types inside a paragraph another person removed. Decide what the product does.
- **Long offline sessions.** A large batch arrives at once, and the merge may be valid yet read badly.
- **Growth.** Deleted items are often kept as markers so that later edits can still refer to them.
- **Undo.** It should undo your own last change, not whatever happened last.
- **Permissions.** Check every update on the server, including those made offline before access was removed.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| CRDT library | Merges without a central order, works offline | Extra data kept per item, and a library to learn |
| Operational transformation | Small operations for long text | Figma calls it complicated and hard to implement correctly |
| Server orders, last write wins | Simple to reason about | Concurrent changes to the same value lose one |
| Lock the section | No conflicts | People wait for each other |

## Interview questions

### Why not send the whole document on each change? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The later save wipes the earlier one and it is wasteful. Send the changes.

**Follow-ups**

- What if both changed different paragraphs?

**Red flags**

- Assuming people will not type at once

</details>

### What goes wrong with "insert at position 2"? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Another insert before it shifts the meaning, so replicas apply it to different places. Refer to ids, or transform the position.

**Follow-ups**

- Give a two user example.

**Red flags**

- Saying WebSockets keep order, so it is fine

</details>

### CRDT or a server that decides? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask whether offline and peer to peer matter, what kind of data it is, and whether losing one of two concurrent values is acceptable. Then pick, and often reuse a library.

**Follow-ups**

- What does your choice store per character?

**Red flags**

- Writing a new text merge algorithm for a product deadline

</details>

### How do you keep this working for thousands of documents? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Route each document to one process that holds it in memory, persist updates before confirming, snapshot, move documents when a process dies, and limit size and rate.

**Follow-ups**

- What do clients do on reconnect?

**Red flags**

- Broadcasting every update to every server

</details>

## Practise

**Exercise.** In `merge.mjs`, change Ben to insert after `a1`, the same place as Ana. Predict the word.

**Expected result.** All three lines print `csat`. The copies agree, yet neither person meant that word. Converging is not the same as keeping intent.
