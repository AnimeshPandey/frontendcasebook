---
title: "Trees: walk replies without running out of stack"
description: "Turn a flat list with parent ids into a thread in one pass and one walk. Predict, trace, order the lines, then write it in your browser."
order: 11
checked: 2026-12-30
lesson: trees
sources:
  - name: "MDN: too much recursion"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Errors/Too_much_recursion
  - name: "MDN: Array.prototype.toReversed"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toReversed
  - name: "PostgreSQL: WITH queries, recursive queries"
    url: https://www.postgresql.org/docs/current/queries-with.html
related:
  - coding/trees-and-recursion
  - coding/graph-search
  - dsa/stacks
---

## In brief

A comment thread arrives from the server as a flat list, each comment with the id of its parent. The page built the thread by asking, for every comment, which comments reply to it. Long discussions took seconds to open. The story is made up.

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

### Why it works

Each comment is filed under its parent once, so finding replies no longer means searching every comment.

The stack holds what is still to be shown. The next one is always the last pushed, so a comment's replies all come out before the comment after it. Replies are pushed last first, which makes the first one come out first.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Top level comments are not reversed | `thread([{"id":1,"parent":0},{"id":2,"parent":0}])` | `[1,2]` | `[2,1]` |
| Replies are pushed in the order they arrived | `thread([{"id":1,"parent":0},{"id":2,"parent":1},{"id":3,"parent":1}])` | `[1,2,3]` | `[1,3,2]` |
| Takes from the front of the stack | `thread([{"id":1,"parent":0},{"id":2,"parent":0},{"id":3,"parent":1}])` | `[1,3,2]` | `[2,1,3]` |
| Each reply replaces the one before | `thread([{"id":1,"parent":0},{"id":2,"parent":0}])` | `[1,2]` | `[2]` |

### What it costs

One pass files the comments and one walk shows them, so the work grows with the number of comments. The stack is on the heap, so depth is limited by memory and not by the call stack.

The counts come from comments that are all at the top level. Each number is how many times a comment's parent was read.

| Comments | File once, then walk | Filter for every comment |
|---|---|---|
| 1,000 | 1,000 | 1,001,000 |
| 2,000 | 2,000 | 4,002,000 |
| 4,000 | 4,000 | 16,004,000 |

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

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| Level by level | Keep the order and take from the front | `thread([{"id":1,"parent":0},{"id":2,"parent":0},{"id":3,"parent":1}])` | `[1,2,3]` |
| How many replies sit under comment 1 | Start from its replies and return the length | `thread([{"id":1,"parent":0},{"id":2,"parent":1},{"id":3,"parent":2},{"id":4,"parent":0}])` | `2` |

Taking from the front of an array shifts every item left, so for a large level by level walk keep an index into the array and leave the items in place.

### When to use something else

- The comments live in a database and you need one branch: ask the database with a recursive query, not for every row.
- The thread is too long to draw: walk it once into a flat list with a depth on each row, and draw only the rows on screen.
- You often need the path from a comment to the top: keep a map from each id to its parent.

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

### A thread has 50,000 comments and the page freezes while drawing it. What do you do? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The walk is not the problem, the drawing is. I walk once into a flat list in display order with a depth on each entry, and render only the rows near the screen, with indentation from the depth. Collapsing a branch removes a continuous run from the list. If the data itself is too large to send, I load top level comments in pages and replies on request, and tell the reader how many are hidden. I would check that keyboard and screen reader users can still reach and count them.

**Follow-ups**

- Rows have different heights. What changes?
- A link points to a comment that is not loaded yet.

**Red flags**

- Nests one component per reply with no limit.
- Hides rows with CSS and renders them all.

</details>

### Comments are read far more often than written. How do you store the tree in a database? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** With a parent id per row, writes are trivial and a recursive query reads a branch. That is where I start. If reading branches in order becomes the cost, a path column holding the ids from the top, as an array of numbers, sorts into display order with one indexed scan when ids rise with time, at the price of rewriting a whole branch when it moves. A table of every ancestor and descendant pair answers more questions and grows fastest. I would choose from the queries the product runs and whether comments are ever moved, and measure before leaving the simple form.

**Follow-ups**

- How do you page through one very large thread?
- A comment with replies is deleted. What should remain?

**Red flags**

- Runs one query for each comment.
- Picks the most elaborate scheme without asking what is read.

</details>

## Practise

**Exercise.** Write `thread` and run the tests. The last two have 100,000 comments: one all top level, which is slow to filter, and one a single chain, which overflows a recursive answer.

Then write `levels(comments)`: a list for each depth, the top level first, keeping the order in which parents appear.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All seven tests pass in the first box and all four in the second.

The same walk renders nested menus, searches a folder tree and finds everything a deleted item takes with it.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### How deep does the menu go (junior)

A menu item is { name, children }, where children is a list of items and may be empty. Return the number of levels, counting the item given as level 1. Return 0 for null.

<details>
<summary>One solution</summary>

```js
function levels(menu) {
  if (!menu) return 0;
  return 1 + menu.children.reduce((deepest, child) => Math.max(deepest, levels(child)), 0);
}
```

</details>

#### The size of every folder (mid)

A file is { name, size } and a folder is { name, children }. Return an object from the path of each folder to the total size of everything under it. Paths are names joined by "/", starting with the name of the folder given. Names in one folder are all different.

<details>
<summary>One solution</summary>

```js
function sizes(root) {
  const out = {};
  const measure = (node, path) => {
    if (!node.children) return node.size;
    const total = node.children.reduce((sum, child) => sum + measure(child, `${path}/${child.name}`), 0);
    out[path] = total;
    return total;
  };
  measure(root, root.name);
  return out;
}
```

</details>

#### The breadcrumb trail to a page (mid)

A page is { name, children } and every name is different. Return the names from the top page down to the page called wanted, or null when there is none.

<details>
<summary>One solution</summary>

```js
function trail(page, wanted) {
  if (page.name === wanted) return [page.name];
  for (const child of page.children) {
    const rest = trail(child, wanted);
    if (rest) return [page.name, ...rest];
  }
  return null;
}
```

</details>

#### The closest shared manager (senior)

people is a list of { id, boss }, where boss is another id and null for the one person at the top. Return the id of the lowest person who is over both a and b. A person counts as over themselves.

<details>
<summary>One solution</summary>

```js
function shared(people, a, b) {
  const boss = new Map(people.map((person) => [person.id, person.boss]));
  const above = new Set();
  for (let id = a; id !== null; id = boss.get(id)) above.add(id);
  let id = b;
  while (!above.has(id)) id = boss.get(id);
  return id;
}
```

</details>

#### Folder sizes that stay up to date (staff)

Write run(actions) for a file tree that starts as one folder, "root". An action is ["folder", id, parent], ["file", id, parent, size], ["move", id, parent], ["remove", id] or ["size", id]. Ids are never used twice, actions only name things that exist, and root is never moved or removed. Moving a folder into itself or into anything under it does nothing. Return the answer to each size action: the total size of the files at or under that id. A size action must not walk the tree below it.

<details>
<summary>One solution</summary>

```js
function run(actions) {
  const parent = new Map([['root', null]]);
  const total = new Map([['root', 0]]);
  // A change moves every total from here up to the root.
  const add = (from, amount) => {
    for (let id = from; id !== null; id = parent.get(id)) total.set(id, total.get(id) + amount);
  };
  const inside = (id, folder) => {
    for (let at = id; at !== null; at = parent.get(at)) if (at === folder) return true;
    return false;
  };
  const out = [];
  for (const [what, id, to, size] of actions) {
    if (what === 'size') out.push(total.get(id));
    else if (what === 'folder' || what === 'file') {
      parent.set(id, to);
      total.set(id, what === 'file' ? size : 0);
      add(to, total.get(id));
    } else if (what === 'remove') add(parent.get(id), -total.get(id));
    else if (!inside(to, id)) {
      add(parent.get(id), -total.get(id));
      parent.set(id, to);
      add(to, total.get(id));
    }
  }
  return out;
}
```

</details>

</div>
