---
title: "Search tree: everything in a range, without visiting everything"
description: "Every value on the left is smaller and on the right larger, so whole branches can be skipped. Trace a range query, then write it in your browser."
order: 27
checked: 2026-12-30
lesson: search-tree
sources:
  - name: "NIST Dictionary of Algorithms: binary search tree"
    url: https://xlinux.nist.gov/dads/HTML/binarySearchTree.html
  - name: "PostgreSQL: B-tree indexes"
    url: https://www.postgresql.org/docs/current/btree.html
  - name: "PostgreSQL: multicolumn indexes"
    url: https://www.postgresql.org/docs/current/indexes-multicolumn.html
  - name: "PostgreSQL: using EXPLAIN"
    url: https://www.postgresql.org/docs/current/using-explain.html
  - name: "Redis: ZRANK"
    url: https://redis.io/docs/latest/commands/zrank/
  - name: "Redis: sorted sets"
    url: https://redis.io/docs/latest/develop/data-types/sorted-sets/
  - name: "MDN: call stack"
    url: https://developer.mozilla.org/en-US/docs/Glossary/Call_stack
related:
  - dsa/binary-search
  - dsa/trees
  - dsa/trie
---

## In brief

An admin page listed the orders in a price range. The orders were held in a search tree by price. The code walked every node, making a new copy of the list of prices at each one, then filtered and sorted. A range holding three orders took longer than the page could wait. The story is made up.

```js
function between(tree, low, high) {
  const walk = (i, seen) => (i >= tree.length || tree[i] === null
    ? seen
    : walk(2 * i + 2, walk(2 * i + 1, [...seen, tree[i]])));
  return walk(0, []).filter((value) => value >= low && value <= high).sort((a, b) => a - b);
}
```

The tree already knows which side each value is on. The walk ignores that.

## How it works

In a search tree, everything under a node's left child is smaller than the node and everything under its right child is larger. Here the tree sits in an array: the children of place i are at 2i+1 and 2i+2. Walking the left side, then the node, then the right side visits the values in rising order. When a node is at or below the low end of the range, nothing on its left can be in range, so that whole branch is skipped. The high end works the same way.

### Predict

This version stops at any value out of range. The tree [7,3,9,1,5] has 7 on top, and the range is 8 to 10. Does it return `[9]`, `[]` or `[7,9]`?

```js
function between(tree, low, high, i = 0) {
  if (i >= tree.length || tree[i] < low || tree[i] > high) return [];
  return [...between(tree, low, high, 2 * i + 1), tree[i], ...between(tree, low, high, 2 * i + 2)];
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns []. It treats a node out of range as the end of the branch, but its children can be in range. Too small means skip the left side and still go right.

</details>

### Trace it

The tree holds the odd numbers from 1 to 13 with 7 on top, and the range is 4 to 10. At each node visited, does the walk go left, and does it go right?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Node | Goes left? | Goes right? |
|---|---|---|
| 7 | yes | yes |
| 3 | no | yes |
| 5 | yes | yes |
| 11 | yes | no |
| 9 | yes | yes |

</details>

### Read a solution

```js
function between(tree, low, high) {
  const out = [];
  const visit = (i) => {
    // Past the end, or a place with no node.
    if (i >= tree.length || tree[i] === null) return;
    // Smaller values are on the left: only worth it above the low end.
    if (tree[i] > low) visit(2 * i + 1);
    if (tree[i] >= low && tree[i] <= high) out.push(tree[i]);
    // Larger values are on the right.
    if (tree[i] < high) visit(2 * i + 2);
  };
  visit(0);
  return out;
}
```

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
}
if (tree[i] > low) visit(2 * i + 1);
};
const visit = (i) => {
if (tree[i] > low && tree[i] < high) out.push(tree[i]);
if (tree[i] >= low && tree[i] <= high) out.push(tree[i]);
if (tree[i] < high) visit(2 * i + 2);
function between(tree, low, high) {
return out;
visit(0);
if (tree[i] < low) visit(2 * i + 1);
if (i >= tree.length || tree[i] === null) return;
const out = [];
```

</div>

### Why it works

The rule holds for whole branches, not only for a node and its children. So one comparison can rule out a branch of any size. Taking the left side before the node and the right side after it gives rising order with no sort. This assumes no value appears twice.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Goes left when the node is below the range | `between([7,3,11,1,5,9,13], 2, 9)` | `[3,5,7,9]` | `[7]` |
| Leaves out both ends | `between([7,3,11,1,5,9,13], 3, 7)` | `[3,5,7]` | `[5]` |
| Takes the node before its left side | `between([7,3,11,1,5,9,13], 2, 9)` | `[3,5,7,9]` | `[7,3,5,9]` |
| Stops at any node out of range | `between([7,3,11,1,5,9,13], 8, 12)` | `[9,11]` | `[]` |

The third returns the right values in the wrong order, so a test that sorts before comparing will not see it.

### What it costs

The walk goes down to the two ends of the range and visits what lies between: at most about twice the height of the tree, plus the number of values returned. In a balanced tree the height grows with the logarithm of the size.

The counts ask for five values from balanced trees. Each number is how many comparisons read a value.

| Values | Skipping branches | Walk all, filter, sort |
|---|---|---|
| 1,000 | 50 | 1,514 |
| 4,000 | 58 | 7,514 |
| 16,000 | 66 | 31,514 |

## Where it breaks in production

- **An unbalanced tree is a list.** Adding sorted keys to a plain search tree makes one long chain, and every lookup walks it. Libraries and databases keep their trees balanced.
- **Recursion depth.** A chain of very many nodes can overflow the call stack. Walk with a stack of your own if you cannot bound the height.
- **The array layout suits trees filled level by level.** A chain of n nodes needs an array of about 2 to the power n places. It keeps this lesson short. Real trees use nodes that point to each other, or pages.
- **Repeated keys.** Decide which side equal keys go, or keep a count in the node.

## Trade-offs

| Structure | Find one key | Read a range in order | Add a key |
|---|---|---|---|
| Sorted array | log n | Cheap: the values are together | Moves every later value |
| Hash map | Constant on average | Needs every entry and a sort | Constant on average |
| Balanced search tree | log n | log n plus the results | log n |
| B-tree on disk | A few page reads | Follows leaf pages in order | Sometimes splits a page |

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| Only how many are in range | Return the length | `between([7,3,11,1,5,9,13], 4, 10)` | `3` |
| Largest first | Swap the two branches | `between([7,3,11,1,5,9,13], 4, 10)` | `[9,7,5]` |
| The first value at or above a number | Take the first one found | `between([7,3,11,1,5,9,13], 6, 100)` | `7` |

The last one still gathers the whole range. Stop at the first value in real code, and answer `null` when there is none.

### When to use something else

- You only look up exact keys: a hash map.
- The data rarely changes: a sorted array and binary search.
- You cannot control the order keys arrive in: a balanced tree from a library.
- The data lives on disk: a database index.

## Interview questions

### Check that a binary tree is a search tree. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I pass down the lowest and highest value each branch may hold. A node outside its bounds fails. Going left, the node becomes the upper bound; going right, the lower. Checking only that each child is on the correct side of its parent is not enough, because a grandchild can break the rule of a node higher up.

**Follow-ups**

- What about repeated values?
- Do it by walking in order.

**Red flags**

- Compares each node only with its children.
- Uses the smallest and largest numbers as bounds and fails on them.

</details>

### Find the k-th smallest value in a search tree. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I walk in order and stop after k values, which costs the height plus k. If it is asked often, each node also stores the size of its branch. Then I can go straight down, choosing the side by comparing k with the size of the left branch, and keeping the sizes correct on every insert and removal.

**Follow-ups**

- How do the sizes change on removal?
- What if the tree changes while you walk?

**Red flags**

- Collects the whole tree and indexes into it.
- Stores sizes and never updates them.

</details>

### A range query on an indexed column is still slow. Why might that be? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I read the plan before guessing. The range may match much of the table, so the database chooses to scan it. In an index on several columns, a range on an early column limits how well later columns narrow the search. Each match may also need a read from the table after the index. A function wrapped around the column can stop a plain index from being used. Then I change the index or the query and measure again.

**Follow-ups**

- How would you avoid the reads from the table?
- Why might a scan of the whole table be faster?

**Red flags**

- Adds another index without reading the plan.
- Assumes an index is always used.

</details>

### Design a leaderboard that shows a player's rank and the players around them. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I need order by score and a way to count who is ahead. A sorted set, such as the one in Redis, finds a rank in logarithmic time and reads neighbours from there. A sorted set holds one score for each member and orders equal scores by name, so a tie rule such as who got there first has to be agreed with the product and packed into the score or the name. The scores stay in a database, so the set can be rebuilt. With several shards, a rank is the sum of players ahead on each shard, so I would keep one board per season or region and show exact ranks only where they matter.

**Follow-ups**

- A hundred million players. What do you shard by?
- How fresh must the rank be?

**Red flags**

- Counts rows with a higher score on every page view.
- Keeps the only copy of the scores in memory.

</details>

## Practise

**Exercise.** Write `between(tree, low, high)`. The last test has 100,000 values and a range holding three.

Then write `isSearchTree(tree)`. A tree can pass a check of each node against its children and still be wrong.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** Every test passes in both boxes.

The same skipping answers the next value above a number, the smallest few, and a lookup by date range. Database indexes are trees built on the same idea.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### The smallest value (junior)

A search tree is stored in an array: the children of position i are at 2i+1 and 2i+2, and null marks a missing node. Return the smallest value, or null for an empty tree. Visit as few nodes as you can.

<details>
<summary>One solution</summary>

```js
function smallest(tree) {
  let i = 0;
  if (tree[i] === undefined || tree[i] === null) return null;
  while (tree[2 * i + 1] !== undefined && tree[2 * i + 1] !== null) i = 2 * i + 1;
  return tree[i];
}
```

</details>

#### The nearest at or below (mid)

Return the largest value in the search tree that is not above x, or null when every value is above it. The tree is an array as before. Follow one path down.

<details>
<summary>One solution</summary>

```js
function floor(tree, x) {
  let best = null;
  let i = 0;
  while (tree[i] !== undefined && tree[i] !== null) {
    if (tree[i] === x) return x;
    if (tree[i] < x) {
      best = tree[i]; // A candidate. Anything better is to the right.
      i = 2 * i + 2;
    } else i = 2 * i + 1;
  }
  return best;
}
```

</details>

#### The k-th in order (mid)

Return the k-th smallest value in the search tree, counting from 1, or null when the tree has fewer than k values. Stop as soon as you have it.

<details>
<summary>One solution</summary>

```js
function kthSmallest(tree, k) {
  const path = [];
  let i = 0;
  const has = (at) => tree[at] !== undefined && tree[at] !== null;
  for (;;) {
    for (; has(i); i = 2 * i + 1) path.push(i);
    if (!path.length) return null;
    const at = path.pop();
    k -= 1;
    if (k === 0) return tree[at];
    i = 2 * at + 2;
  }
}
```

</details>

#### Where two paths part (senior)

a and b are two different values that are both in the search tree. Return the value of the lowest node that has both under it, where a node counts as being under itself. Follow one path from the top.

<details>
<summary>One solution</summary>

```js
function lowestShared(tree, a, b) {
  const low = Math.min(a, b);
  const high = Math.max(a, b);
  let i = 0;
  for (;;) {
    if (high < tree[i]) i = 2 * i + 1;
    else if (low > tree[i]) i = 2 * i + 2;
    // The two are on different sides, or one of them is this node.
    else return tree[i];
  }
}
```

</details>

#### A leaderboard that answers fast (staff)

actions is a list of ["add", score] and ["above", score]. For each "above", return how many scores added so far are strictly higher. Scores are whole numbers from 0 to 1,000,000, the same score can be added often, and there can be 200,000 actions. A plain search tree turns into a list when scores keep climbing, so use a tree that cannot.

<details>
<summary>One solution</summary>

```js
function ranks(actions) {
  // A Fenwick tree over the possible scores: its shape never depends on the order they arrive.
  const size = 1_000_001;
  const tree = new Int32Array(size + 1);
  let total = 0;
  const out = [];
  for (const [kind, score] of actions) {
    if (kind === 'add') {
      for (let i = score + 1; i <= size; i += i & -i) tree[i] += 1;
      total += 1;
    } else {
      let atMost = 0;
      for (let i = score + 1; i > 0; i -= i & -i) atMost += tree[i];
      out.push(total - atMost);
    }
  }
  return out;
}
```

</details>

</div>
