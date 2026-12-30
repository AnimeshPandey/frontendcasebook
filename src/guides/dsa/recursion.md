---
title: "Recursion: what the call stack holds, and when to keep your own"
description: "A recursive walk is as deep as its data. Predict the order, trace your own stack, then write the walk in your browser."
order: 32
checked: 2026-12-30
lesson: recursion
sources:
  - name: "MDN: too much recursion"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Errors/Too_much_recursion
  - name: "ECMAScript: tail position calls"
    url: https://tc39.es/ecma262/multipage/ecmascript-language-functions-and-classes.html#sec-tail-position-calls
  - name: "WebKit: proper tail calls"
    url: https://webkit.org/blog/6240/ecmascript-6-proper-tail-calls-in-webkit/
  - name: "V8: modern JavaScript, on proper tail calls"
    url: https://v8.dev/blog/modern-javascript
  - name: "MDN: the argument length limit, under Function.prototype.apply"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/apply
  - name: "V8: how JSON.stringify was made faster"
    url: https://v8.dev/blog/json-stringify
  - name: "PostgreSQL: WITH queries and cycle detection"
    url: https://www.postgresql.org/docs/current/queries-with.html
related:
  - dsa/trees
  - dsa/backtracking
  - dsa/stacks
---

## In brief

A support forum drew each thread with a function that called itself for every reply. Two people answered each other for a few thousand turns, and the page for that thread failed with a stack error for everyone who opened it. The forum and the thread are made up.

Comment `i + 1` answers comment `parents[i]`, and 0 means it starts a thread. The function returns the ids in reading order.

```js
function threadOrder(parents, parent = 0) {
  const order = [];
  parents.forEach((of, i) => {
    if (of === parent) order.push(i + 1, ...threadOrder(parents, i + 1));
  });
  return order;
}
```

It is right for a short thread. Every level of replies is a call that has not returned, and the engine keeps each of them on the call stack, which has a limit. It also reads the whole list of comments once for every comment.

## How it works

A call keeps its variables, and the place to return to, in a frame on the call stack. A recursive function adds a frame for each level it goes down and removes them as the calls return. So the stack it needs is as deep as the data. Ask how deep the data can be, and who decides that. When somebody outside your team decides, keep the list of work yourself, in an array. An array is limited by memory, not by the call stack.

### Predict

This version adds a comment after the call for its replies, not before. Comment 2 answers comment 1, and comment 3 answers comment 2. For `[0,1,2]`, does it return `[1,2,3]`, `[3,2,1]` or `[1]`?

```js
function threadOrder(parents, parent = 0) {
  const order = [];
  parents.forEach((of, i) => {
    if (of === parent) order.push(...threadOrder(parents, i + 1), i + 1);
  });
  return order;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns [3,2,1]. Nothing is added for a comment until the call for its replies has returned, so the deepest reply is added first. Work done before the call runs on the way down, and work done after it runs on the way back up.

</details>

### Trace it

Comments 2 and 3 answer comment 1, and comment 4 answers comment 2. This walk keeps a list of waiting comments with the next one first. For each step, say which comment is taken and what is waiting afterwards.

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Step | Comment taken | Waiting, next first |
|---|---|---|
| 1 | 1 | 2 3 |
| 2 | 2 | 4 3 |
| 3 | 4 | 3 |
| 4 | 3 | nothing |

</details>

### Read a solution

The replies are grouped once. The array `todo` then does the work of the call stack, with the next comment at its end.

```js
function threadOrder(parents) {
  const replies = Array.from({ length: parents.length + 1 }, () => []);
  parents.forEach((parent, i) => replies[parent].push(i + 1));
  const todo = [...replies[0]].reverse();
  const order = [];
  while (todo.length > 0) {
    const id = todo.pop();
    order.push(id);
    const kids = replies[id];
    for (let i = kids.length - 1; i >= 0; i -= 1) todo.push(kids[i]);
  }
  return order;
}
```

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
const id = todo.pop();
const id = todo.shift();
const kids = replies[id];
const order = [];
const replies = Array.from({ length: parents.length + 1 }, () => []);
const todo = [...replies[0]].reverse();
for (const kid of kids) todo.push(kid);
for (let i = kids.length - 1; i >= 0; i -= 1) todo.push(kids[i]);
function threadOrder(parents) {
order.push(id);
parents.forEach((parent, i) => replies[parent].push(i + 1));
return order;
while (todo.length > 0) {
}
}
```

</div>

### Why it works

In the recursive version, the stack remembers for each level which replies are still to be visited. The array holds the same thing, with all levels in one list. The replies of the comment just taken go on top, last one first. So the oldest reply comes out next, and everything under it comes out before its younger sibling. That is the order the recursion gives.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Top comments are not reversed | `threadOrder([0,0,1,2])` | `[1,3,2,4]` | `[2,4,1,3]` |
| Replies are pushed oldest first | `threadOrder([0,1,1])` | `[1,2,3]` | `[1,3,2]` |
| `shift` in place of `pop` | `threadOrder([0,1,1,2])` | `[1,2,4,3]` | `[1,3,2,4]` |
| Starts from comment 1 only | `threadOrder([0,0])` | `[1,2]` | `[1]` |
| `fill([])` shares one list | `threadOrder([0])` | `[1]` | runs until stopped |

### What it costs

Time and memory in proportion to the number of comments, with one function on the call stack however deep the thread is.

Each comment here answers an earlier one at random. The numbers count how often the list of comments was read.

| Comments | Grouping once | Asking for every comment |
|---|---|---|
| 1,000 | 1,000 | 1,001,000 |
| 2,000 | 2,000 | 4,002,000 |
| 4,000 | 4,000 | 16,004,000 |

## Where it breaks in production

- **Text that can be read and cannot be written.** `JSON.parse` in Node 24 read a million levels of brackets when this page was checked, and `JSON.stringify` threw on 10,000. So 20,000 characters from a stranger can parse and then fail where the value is turned back into text. Firefox throws as well. Newer Chrome writes it, because [V8 made its fast path for `JSON.stringify` iterative](https://v8.dev/blog/json-stringify), but still throws when you ask for an indent. Check the depth where the input arrives.

  ```js
  const body = '['.repeat(10_000) + ']'.repeat(10_000); // 20,000 characters
  const value = JSON.parse(body); // reads it
  try { JSON.stringify(value); console.log('written'); } catch (error) { console.log(error.name, error.message); }
  // RangeError Maximum call stack size exceeded
  ```

- **The limit is not a number you can build on.** The error is a `RangeError` in Chrome and Safari and an `InternalError` in Firefox, and how deep you get depends on the engine, the stack size and how much each frame holds.
- **Tail calls are not saved for you.** The standard describes calls in tail position that reuse the frame, and WebKit announced support for them in 2016. V8, which runs Node and Chrome, built them and did not ship them. A tail recursive countdown from a million still overflowed in Node 24.
- **An `await` can hide the depth.** A function that awaits before it calls itself starts each level on a fresh stack. In Node 24 it reached a million levels, holding more than 100 MB of memory by the bottom. Call before the first `await` and the stack overflows as before.
- **A long list passed as arguments.** `list.push(...others)` hands every item to one call, and engines limit how many arguments a call may take. Push in a loop when the list can be long.
- **Data that loops.** Two comments that answer each other are never reached by a walk from the top, so they silently vanish. A walk that starts inside the loop, or follows parents upwards, never ends. Refuse the loop when it is written. A recursive query in PostgreSQL can loop for ever on such data unless the query stops it, for example with `CYCLE`.

## Trade-offs

| Way | What limits the depth | Good for |
|---|---|---|
| Plain recursion | The call stack | Depth you control, such as a balanced tree |
| Your own stack | Memory | Depth somebody else chooses |
| One loop in a helpful order | Memory | Parents that always come before their children |
| A queue, level by level | Memory | Nearest first |
| Recursion with a depth cap | The cap you set | Refusing strange input early |

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| How far to indent each comment | Keep each depth and return pairs | `threadOrder([0,1,1,2])` | `[[1,1],[2,2],[4,3],[3,2]]` |
| Level by level | Do not reverse the top comments, take from the front, add replies oldest first | `threadOrder([0,1,1,2])` | `[1,2,3,4]` |
| Only the thread under comment 2 | Start the list with 2 | `threadOrder([0,1,1,2])` | `[2,4]` |

### When to use something else

- The data halves at each step, as in binary search or a balanced tree: recursion is clear and shallow.
- A parent is always listed before its children: one loop from the end adds everything up.
- The same smaller problem comes back again and again: keep the answers, which is dynamic programming.
- The data is a graph, where two paths meet or a path loops: keep a set of what has been seen.

## Interview questions

### What makes a recursive function fail on real data? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Every call that has not returned holds a frame, and the stack that holds them is limited. So the risk is depth, not size. A tree with a million nodes in ten levels is fine, and a chain of twenty thousand is not. I ask who controls the depth, and when a user does, I keep my own stack or cap the depth and refuse the rest.

**Follow-ups**

- What error would you see, and where?
- Why not raise the stack size?

**Red flags**

- Says recursion is always too slow.
- Tests only with small, balanced data.

</details>

### Turn this recursive walk into a loop without changing the order. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I keep an array of what is left to do. When the work happens before the recursive calls, I pop a node, do the work and push its children last first. When the work needs the children's results, one visit is not enough, so I push the node again with a mark to say its children are done, or I process in an order where children always come first.

**Follow-ups**

- Total the size of every folder.
- What if the data has a loop?

**Red flags**

- Calls `shift` and calls the result a stack.
- Cannot say where the code after the recursive call went.

</details>

### Does writing it tail recursive save you in JavaScript? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Not in general. The standard describes it for strict code and WebKit has it, but V8 does not ship it, so in Node and Chrome a deep tail recursive function still overflows. When the depth is large I write the loop, which a tail call turns into easily.

**Follow-ups**

- What is a trampoline?
- Is `return 1 + walk(next)` a tail call?

**Red flags**

- Says the language guarantees it everywhere.
- Rewrites code into tail form to make Node faster.

</details>

### Users can nest folders as deep as they like. What do you set? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A depth limit at the door, because everything behind it walks the tree: validation, the database query, rendering, and writing the response as JSON. I check it when a folder is moved as well as when it is made, refuse a move that would put a folder inside itself, and give a clear message. Code that must handle old, deeper data walks with its own stack.

**Follow-ups**

- Old data is already deeper than the limit.
- Two people move two folders into each other at once.

**Red flags**

- Fixes only the function that crashed.
- Trusts a check made in the browser.

</details>

## Practise

**Exercise.** Write `threadOrder(parents)`, returning the ids in reading order: each comment, then its replies, oldest first. The last two tests are a thread 30,000 deep and one with 100,000 replies to one comment.

Then write `countReplies(parents)`: for each comment, how many replies are under it at any depth, with no function that calls itself.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** Every test passes in both boxes.

The same two moves, group the children once and keep your own list of work, walk file trees, menus, dependency graphs and any JSON whose depth somebody else chose.

### Further problems

Five more on the same idea, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### Add up numbers in nested lists (junior)

list holds numbers and other lists, nested a few levels deep. Return the sum of every number in it. An empty list sums to 0.

<details>
<summary>One solution</summary>

```js
function sumNested(list) {
  let total = 0;
  for (const item of list) total += Array.isArray(item) ? sumNested(item) : item;
  return total;
}
```

</details>

#### Raise to a huge power in few steps (mid)

Return the remainder when base to the power exponent is divided by mod. exponent can be ten to the fifteenth, so one multiplication for each step is too slow. mod is from 1 to 1,000,003, and base and exponent are whole numbers of 0 or more.

<details>
<summary>One solution</summary>

```js
function powerMod(base, exponent, mod) {
  if (exponent === 0) return 1 % mod;
  const half = powerMod(base, Math.floor(exponent / 2), mod);
  const squared = (half * half) % mod;
  return exponent % 2 === 0 ? squared : (squared * (base % mod)) % mod;
}
```

</details>

#### Find how deep a thread goes (mid)

Comment i + 1 answers comment parents[i], and 0 means it starts a thread. A reply is always newer than the comment it answers. Return how many comments are on the longest chain down from the top. A thread can be 30,000 deep.

<details>
<summary>One solution</summary>

```js
function deepest(parents) {
  const depth = [0];
  let most = 0;
  for (let id = 1; id <= parents.length; id += 1) {
    depth[id] = depth[parents[id - 1]] + 1;
    if (depth[id] > most) most = depth[id];
  }
  return most;
}
```

</details>

#### Total every folder when the list is out of order (senior)

Folder i + 1 sits inside folder parents[i], or at the top when that is 0, and sizes[i] is the size of its own files. A folder may be listed before the folder it sits in. Return the total of each folder, counting everything inside it, or null when folders contain each other.

<details>
<summary>One solution</summary>

```js
function folderTotals(parents, sizes) {
  const waiting = Array(parents.length + 1).fill(0);
  for (const parent of parents) waiting[parent] += 1;
  // Start with the folders that hold no folder, and work upwards.
  const ready = [];
  for (let id = 1; id <= parents.length; id += 1) if (waiting[id] === 0) ready.push(id);
  const total = [0, ...sizes];
  let done = 0;
  while (ready.length > 0) {
    const id = ready.pop();
    done += 1;
    const parent = parents[id - 1];
    total[parent] += total[id];
    waiting[parent] -= 1;
    if (parent !== 0 && waiting[parent] === 0) ready.push(parent);
  }
  return done === parents.length ? total.slice(1) : null;
}
```

</details>

#### Write a thread as JSON, however deep it is (staff)

Comment i + 1 answers comment parents[i], and 0 means it starts a thread. Return the text JSON.stringify would give for the list of top comments, where each comment is an object with id first and then replies, oldest reply first. In some engines JSON.stringify fails on a deep tree, so write the text yourself.

<details>
<summary>One solution</summary>

```js
function threadJson(parents) {
  const replies = Array.from({ length: parents.length + 1 }, () => []);
  parents.forEach((parent, i) => replies[parent].push(i + 1));
  const out = ['['];
  // Each entry is a list of siblings and how far along it we are.
  const open = [{ ids: replies[0], at: 0 }];
  while (open.length > 0) {
    const level = open[open.length - 1];
    if (level.at === level.ids.length) {
      open.pop();
      out.push(open.length > 0 ? ']}' : ']');
      continue;
    }
    const id = level.ids[level.at];
    out.push(`${level.at > 0 ? ',' : ''}{"id":${id},"replies":[`);
    level.at += 1;
    open.push({ ids: replies[id], at: 0 });
  }
  return out.join('');
}
```

</details>

</div>
