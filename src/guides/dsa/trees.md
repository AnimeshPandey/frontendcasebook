---
title: "Trees: walk replies without running out of stack"
description: "Turn a flat list with parent ids into a thread in one pass and one walk. Predict, trace, order the lines, then write it in your browser."
order: 11
checked: 2026-12-29
lesson: trees
sources:
  - name: "MDN: too much recursion"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Errors/Too_much_recursion
  - name: "MDN: Array.prototype.toReversed"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toReversed
related:
  - coding/trees-and-recursion
  - coding/graph-search
  - dsa/stacks
---

## In brief

A comment thread arrives from the server as a flat list, each comment with the id of its parent. The page built the thread by asking, for every comment, which comments reply to it. Long discussions took seconds to open.

```js
function thread(comments, parent = 0) {
  return comments
    .filter((comment) => comment.parent === parent)
    .flatMap((comment) => [comment.id, ...thread(comments, comment.id)]);
}
```

It reads the whole list once for every comment. It also calls itself once per level of replies, so a very long chain of replies overflows the stack.

Read the list once and group the replies under their parent. Then walk the groups, keeping what is still to be shown on a stack of your own.

## How it works

A tree is items with one parent each, and no loops. Walking it depth first shows an item, then everything below it, then its next sibling. A stack holds what is waiting.

### Predict

This version keeps its own stack. Comments 1 and 2 are both top level, and 1 comes first. What does it return: `[1,2]`, `[2,1]` or `[1]`?

```js
function thread(comments) {
  const replies = new Map();
  for (const { id, parent } of comments) {
    if (!replies.has(parent)) replies.set(parent, []);
    replies.get(parent).push(id);
  }
  const stack = [...(replies.get(0) ?? [])];
  const out = [];
  while (stack.length) {
    const id = stack.pop();
    out.push(id);
    stack.push(...(replies.get(id) ?? []));
  }
  return out;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `[2,1]`. A stack gives back the last thing put in, so the last comment is shown first. Push in reverse to show them in the order they arrived.

</details>

### Trace it

Comments 1 and 2 are top level. Comment 1 has replies 3 and 4, and comment 3 has reply 5. As each comment is shown, what is its depth and how many are left waiting on the stack?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Comment shown | Its depth | Still waiting on the stack |
|---|---|---|
| 1 | 0 | 3 |
| 3 | 1 | 3 |
| 5 | 2 | 2 |
| 4 | 1 | 1 |
| 2 | 0 | 0 |

</details>

### Read a solution

```js
function thread(comments) {
  // Group the replies under their parent.
  const replies = new Map();
  for (const { id, parent } of comments) {
    if (!replies.has(parent)) replies.set(parent, []);
    replies.get(parent).push(id);
  }
  // What is still to be shown, the next one on top.
  const stack = (replies.get(0) ?? []).toReversed();
  const out = [];
  // Show one, then put its replies above the rest.
  while (stack.length) {
    const id = stack.pop();
    out.push(id);
    const below = replies.get(id) ?? [];
    for (let i = below.length - 1; i >= 0; i -= 1) stack.push(below[i]);
  }
  return out;
}
```

Replies are pushed from last to first, so the first is on top. The same loop with a queue in place of the stack would show the thread level by level.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
}
out.push(id);
}
function thread(comments) {
}
while (stack.length) {
if (!replies.has(parent)) replies.set(parent, []);
const stack = replies.get(0) ?? [];
const below = replies.get(id) ?? [];
const stack = (replies.get(0) ?? []).toReversed();
const replies = new Map();
return out;
const id = stack.pop();
replies.get(parent).push(id);
const id = stack.shift();
for (let i = below.length - 1; i >= 0; i -= 1) stack.push(below[i]);
const out = [];
for (const { id, parent } of comments) {
```

</div>

## Where it breaks in production

- **A reply whose parent is missing.** Deleted or on another page of results, it is never reached and vanishes. Show a placeholder.
- **A loop in the data.** Comments that are each other's parent are never reached from the top. They vanish without an error.
- **Two records with one id.** A comment can then be its own reply, and the walk never ends.
- **Depth on screen.** Ten levels of indent leave no room on a phone. Stop indenting after a few levels.
- **Thousands of rows.** Building the order is cheap. Drawing them all is not, so draw what is visible.

## Trade-offs

| Way | Cost | Use when |
|---|---|---|
| Filter the list for each node | Grows with the square | A handful of items |
| Group once, then recurse | One pass and one walk | Depth is small and known |
| Group once, then your own stack | One pass and one walk | Depth comes from users |
| Fetch replies when opened | One request per branch | The thread is very large |
| Ask the database for the subtree | Left to the database | Only one branch is needed |

## Interview questions

### Turn a flat list with parent ids into a tree. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** One pass to make a map from id to node, or from parent id to children, then one pass to link them, so the work grows with the list. I ask what to do with missing parents and whether order matters.

**Follow-ups**

- The parent can arrive after the child. Does your code cope?
- How do you find a loop?

**Red flags**

- Searches the list inside the loop.

</details>

### Depth first or breadth first? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Depth first follows one branch to the end, with a stack or recursion, and suits showing a thread or deleting a folder. Breadth first takes a level at a time, with a queue, and finds the nearest match. Both visit each node once.

**Follow-ups**

- Which uses more memory on a very wide tree?
- How would you stop at the first match?

**Red flags**

- Uses `shift` on a large array for the queue without knowing it may move every item.

</details>

### Delete a folder with everything in it. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Walk the subtree to collect ids, then delete children before parents, in batches. It will be interrupted, so it must be safe to run again, and readers should see the folder as gone at once, for example by marking the root first and cleaning up after.

**Follow-ups**

- Somebody adds a file while you are deleting. What happens?
- How do you undo it?

**Red flags**

- One long transaction over millions of rows.

</details>

## Practise

**Exercise.** Write `thread` and run the tests. The last two have 100,000 comments: one all top level, which is slow to filter, and one a single chain, which overflows a recursive answer.

Then write `levels(comments)`: a list for each depth, the top level first, keeping the order in which parents appear.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All seven tests pass in the first box and all four in the second.

The same walk renders nested menus, searches a folder tree and finds everything a deleted item takes with it.
