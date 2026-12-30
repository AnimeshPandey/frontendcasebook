---
title: "Union find: which things are connected"
description: "Merge groups as links arrive and ask which group anything is in. Predict, trace, put the lines in order, then write it in your browser."
order: 15
checked: 2026-12-30
lesson: union-find
sources:
  - name: "SciPy: DisjointSet"
    url: https://docs.scipy.org/doc/scipy/reference/generated/scipy.cluster.hierarchy.DisjointSet.html
  - name: "MDN: long task"
    url: https://developer.mozilla.org/en-US/docs/Glossary/Long_task
related:
  - coding/union-find
  - coding/graph-search
  - dsa/trees
---

## In brief

A support tool groups accounts that share a device or an address, one link at a time. Each account held a group number, and joining two groups renumbered every member of one. After a large import the job ran for hours. The story is made up.

```js
function groupsAfter(count, links) {
  const group = Array.from({ length: count }, (_, i) => i);
  let groups = count;
  return links.map(([a, b]) => {
    const from = group[a];
    const to = group[b];
    if (from !== to) {
      for (let i = 0; i < count; i += 1) {
        if (group[i] === from) group[i] = to;
      }
      groups -= 1;
    }
    return groups;
  });
}
```

Every join reads all the accounts, so the work grows with accounts times links.

Do not renumber anyone. Give each item a parent, and let each group be a tree. Two items are in one group when walking up from both reaches the same root. Joining two groups is one change: point one root at the other.

## How it works

The structure is also called a disjoint set. Walking up is cheap while the trees are shallow. So each walk shortens the path it takes, here by pointing every other item on the path at its grandparent. SciPy's version does the same, under the name path halving.

### Predict

This version links the two items themselves. There are three items, and the links are 0 with 1, 0 with 2, then 1 with 2. What does it return: `[2,1,1]`, `[2,1,0]` or `[2,2,1]`?

```js
function groupsAfter(count, links) {
  const parent = Array.from({ length: count }, (_, i) => i);
  const find = (x) => {
    while (parent[x] !== x) x = parent[x];
    return x;
  };
  let groups = count;
  return links.map(([a, b]) => {
    if (find(a) !== find(b)) {
      parent[a] = b;
      groups -= 1;
    }
    return groups;
  });
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `[2,1,0]`. Pointing 0 at 2 drops its link to 1, so the third link seems new and the count reaches no groups at all. Join the root of one group to the root of the other.

</details>

### Trace it

There are five items, 0 to 4. The links are 0 with 1, 2 with 3, 1 with 3, 0 with 2 and 3 with 4, and the root of the first is pointed at the root of the second. After each link, how many groups are left and what is the root of that link's first item?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Next link | Groups left | Root of the link's first item |
|---|---|---|
| 0 with 1 | 4 | 1 |
| 2 with 3 | 3 | 3 |
| 1 with 3 | 2 | 3 |
| 0 with 2 | 2 | 3 |
| 3 with 4 | 1 | 4 |

</details>

### Read a solution

```js
function groupsAfter(count, links) {
  // Each item points at itself, so it is a root.
  const parent = Array.from({ length: count }, (_, i) => i);
  const find = (x) => {
    while (parent[x] !== x) {
      // Skip a level, which shortens later walks.
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  let groups = count;
  return links.map(([a, b]) => {
    const rootA = find(a);
    const rootB = find(b);
    // Only different roots are two groups.
    if (rootA !== rootB) {
      parent[rootA] = rootB;
      groups -= 1;
    }
    return groups;
  });
}
```

Some versions also hang the smaller tree under the larger, which keeps trees shallow even before any walk.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
let groups = count;
}
while (parent[x] !== x) {
function groupsAfter(count, links) {
}
}
if (rootA !== rootB) {
return links.map(([a, b]) => {
return x;
parent[x] = parent[parent[x]];
const parent = Array.from({ length: count }, (_, i) => i);
parent[a] = rootB;
return groups;
parent[rootA] = rootB;
const rootA = find(a);
};
x = parent[x];
const find = (x) => {
if (a !== b) {
});
groups -= 1;
const rootB = find(b);
```

</div>

### Why it works

Each group is a tree, and its root names it. Two items are together when their roots match. Joining points one root at the other, which makes one group fewer.

While walking up, every other item on the way is pointed at its grandparent, so later walks are shorter.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Joins items already in one group | `groupsAfter(2, [[0,1],[1,0]])` | `[1,1]` | `[1,0]` |
| Joins the two items, not their roots | `groupsAfter(4, [[0,1],[0,2],[1,2]])` | `[3,2,2]` | `[3,2,1]` |
| Compares parents, not roots | `groupsAfter(4, [[0,3],[0,2],[3,1],[0,3]])` | `[3,2,1,1]` | `[3,2,1,0]` |
| Takes one step and stops, root or not | `groupsAfter(5, [[0,1],[1,2],[2,3],[3,4],[0,4]])` | `[4,3,2,1,1]` | `[4,3,2,1,0]` |

### What it costs

With paths shortened on the way, a link costs very little on average. The memory is one number for each item.

The counts join item 0 to each other item in turn, so each join walks up from item 0. Each number is how many times the table of groups was read.

| Items | Union find | Relabel on every join |
|---|---|---|
| 1,000 | 5,990 | 1,000,998 |
| 2,000 | 11,990 | 4,001,998 |
| 4,000 | 23,990 | 16,003,998 |

## Where it breaks in production

- **Undoing a link.** The structure cannot split a group. If links can be removed, keep the links and rebuild, or use another method.
- **One bad link.** A shared office address can join thousands of strangers. Decide which kinds of link are strong enough before merging.
- **Ids that are not numbers.** Keep a map from id to place, or use a map for the parents.
- **More than one process.** It lives in one memory. Groups stored in a database need their own way to merge safely.

## Trade-offs

| Way | Cost of a link | Cost of a question | Use when |
|---|---|---|---|
| Renumber a group | Grows with the items | One look | Very few links |
| Search the graph each time | One addition | Grows with the graph | Links change both ways and questions are rare |
| Union find, with path shortening and union by size | Close to constant | Close to constant | Links are only added |

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| Were the two already connected | Answer that for each link | `groupsAfter(3, [[0,1],[1,2],[0,2]])` | `[false,false,true]` |
| The size of the group after each link | Keep a size for each root | `groupsAfter(4, [[0,1],[2,3],[1,2]])` | `[2,2,4]` |
| Which link first connects everything | Stop when one group is left, and give that link's position, counted from 0 | `groupsAfter(3, [[0,1],[0,2],[1,2]])` | `1` |

With two or more items, the last gives `-1` when the links never connect them all.

### When to use something else

- Links are also removed: keep the links and search them, or rebuild the group.
- You need the path between two items: breadth first search.
- All links are known at the start and you ask once: a plain graph search does the job.

## Interview questions

### How many separate networks are there? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** With all the links at hand, a search from each unvisited node counts them in one pass. If links keep arriving and I must answer between them, union find: start with one group per node and subtract one when a link joins two roots.

**Follow-ups**

- When would you choose the search?
- How do you know a link was redundant?

**Red flags**

- Compares the two nodes and not their roots.

</details>

### Merge duplicate customer records. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Records that share a strong identifier are linked, and union find gives the clusters. Then comes the harder part: which values win, keeping a trail so a merge can be reversed, and a review queue for large or odd clusters.

**Follow-ups**

- Two clusters share only a phone number. Merge them?
- How do you undo a wrong merge?

**Red flags**

- Merges on a name alone.
- Deletes the originals.

</details>

### Why shorten paths? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Without it, joins in an unlucky order build a long chain, and each question walks it, so the whole run grows with the square. Halving the path as it is walked, or hanging the smaller tree under the larger, keeps walks short.

**Follow-ups**

- Give an order of links that builds a chain.
- What does hanging by size need to store?

**Red flags**

- Says it is always constant with no condition.

</details>

### Links can now be removed as well as added. What do you do? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Union find keeps no record of why two items share a group, so it cannot split one. I keep the links themselves as the truth. If removals are rare, I rebuild only the group that held the removed link: take its items and its remaining links and join them again. If removals are common, I search the graph when asked, or recompute on a schedule and say how old the answer is. If all the changes are known in advance there are cleverer offline methods, but I would not start there.

**Follow-ups**

- How do you find the items of one group quickly?
- What do readers see while a group is being rebuilt?

**Red flags**

- Resets the parent of one end of the removed link and calls it done.
- Says union find handles removal.

</details>

### Accounts that share a device or a card are grouped to catch fraud, and some groups grow huge. What goes wrong? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** One shared value, such as an office address or a library computer, can join thousands of unrelated accounts, and the grouping never says why. I keep every link with its reason and time, ignore values shared by more accounts than a person plausibly would, and give weak reasons less weight than strong ones. When a link proves wrong, I rebuild that group without it. Membership alone should not punish anyone: it raises a score or a review, and the account holder can be told why and can appeal.

**Follow-ups**

- How would you choose the limit for a shared value?
- How do you explain to a customer why they were flagged?

**Red flags**

- Blocks every account in a group automatically.
- Stores only the group number.

</details>

## Practise

**Exercise.** Write `groupsAfter` and run the tests. The last two build a chain of 100,000 items, so walking it without shortening it runs out of time.

Then write `extraLinks(count, links)`: the links that connected nothing new, in the order given.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All seven tests pass in the first box and all five in the second.

**A second problem.** Come back on another day and solve this before you reread anything above. The job is new and the pattern is not.

<div class="lesson-step" data-step="again"></div>

<div class="lesson-static">

`people(signups)`. signups is a list of sign ups, and each one is a list of email addresses. Two sign ups that share an address belong to the same person, and so on through others. For each sign up, return the position, counted from 0, of the earliest sign up of the same person. There can be 100,000 sign ups, all one person through a long chain.

</div>

The same structure groups duplicate records, finds loops while building a network and merges shapes that touch.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### The largest group of machines (junior)

There are n machines numbered 0 to n - 1, and links is a list of [a, b] pairs that are connected. Machines joined directly or through others are one group. Return the size of the largest group, or 0 when there are no machines.

<details>
<summary>One solution</summary>

```js
function largest(n, links) {
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  for (const [a, b] of links) parent[find(a)] = find(b);
  const size = new Array(n).fill(0);
  let best = 0;
  for (let i = 0; i < n; i += 1) best = Math.max(best, ++size[find(i)]);
  return best;
}
```

</details>

#### Can these rules all be true? (mid)

rules is a list such as ["a==b", "b!=c"]. Each names two single lower case letters, joined by "==" or "!=". Return true when every letter can be given a number so that all the rules hold.

<details>
<summary>One solution</summary>

```js
function possible(rules) {
  const parent = {};
  const find = (x) => {
    parent[x] ??= x;
    return parent[x] === x ? x : (parent[x] = find(parent[x]));
  };
  // Join everything that must be equal first, then look for a "!=" inside one group.
  for (const rule of rules) if (rule[1] === '=') parent[find(rule[0])] = find(rule[3]);
  return rules.every((rule) => rule[1] === '=' || find(rule[0]) !== find(rule[3]));
}
```

</details>

#### Count islands as land appears (mid)

A map of rows by cols squares starts as water. Each entry of added is [row, column] and turns that square into land. Land squares touching up, down, left or right form one island. Return the number of islands after each entry. A square may be listed again, which changes nothing.

<details>
<summary>One solution</summary>

```js
function islands(rows, cols, added) {
  const parent = new Map();
  const find = (x) => {
    while (parent.get(x) !== x) {
      parent.set(x, parent.get(parent.get(x)));
      x = parent.get(x);
    }
    return x;
  };
  let count = 0;
  return added.map(([row, column]) => {
    const at = row * cols + column;
    if (!parent.has(at)) {
      parent.set(at, at);
      count += 1;
      for (const [r, c] of [[row + 1, column], [row - 1, column], [row, column + 1], [row, column - 1]]) {
        const next = r * cols + c;
        if (r < 0 || c < 0 || r >= rows || c >= cols || !parent.has(next)) continue;
        const [a, b] = [find(at), find(next)];
        if (a !== b) {
          parent.set(a, b);
          count -= 1;
        }
      }
    }
    return count;
  });
}
```

</details>

#### Convert through what you know (senior)

rates is a list of [a, b, r], meaning one a is worth r of b, and r is positive. The rates never contradict each other. For each query [from, to] return what one from is worth in to, or -1 when the rates do not connect them or either name is unknown. Every expected answer is exact in JavaScript.

<details>
<summary>One solution</summary>

```js
function convert(rates, queries) {
  // For each name: its parent, and what one of it is worth in the parent.
  const up = new Map();
  const find = (x) => {
    if (!up.has(x)) up.set(x, [x, 1]);
    const path = [];
    for (let at = x; up.get(at)[0] !== at; at = up.get(at)[0]) path.push(at);
    if (!path.length) return [x, 1];
    const root = up.get(path[path.length - 1])[0];
    // From the root outwards, point each name straight at it. A chain may be long, so this is a loop.
    let worth = 1;
    for (let i = path.length - 1; i >= 0; i -= 1) {
      worth *= up.get(path[i])[1];
      up.set(path[i], [root, worth]);
    }
    return [root, worth];
  };
  for (const [a, b, r] of rates) {
    const [rootA, aInRoot] = find(a);
    const [rootB, bInRoot] = find(b);
    if (rootA !== rootB) up.set(rootA, [rootB, (r * bInRoot) / aInRoot]);
  }
  return queries.map(([from, to]) => {
    if (!up.has(from) || !up.has(to)) return -1;
    const [rootFrom, fromInRoot] = find(from);
    const [rootTo, toInRoot] = find(to);
    return rootFrom === rootTo ? fromInRoot / toInRoot : -1;
  });
}
```

</details>

#### Connected using only quick links (staff)

There are n nodes numbered 0 to n - 1, and links is a list of [a, b, ms], each usable in both directions. For each query [from, to, limit] say whether there is a way from one to the other using only links with ms below limit. There may be 100,000 links and 100,000 queries, so do not search the network once per query.

<details>
<summary>One solution</summary>

```js
function reachable(n, links, queries) {
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const byTime = [...links].sort((a, b) => a[2] - b[2]);
  // Answer the strictest queries first, adding links as the limit rises.
  const order = queries.map((_, i) => i).sort((i, j) => queries[i][2] - queries[j][2]);
  const out = new Array(queries.length);
  let next = 0;
  for (const i of order) {
    const [from, to, limit] = queries[i];
    for (; next < byTime.length && byTime[next][2] < limit; next += 1) parent[find(byTime[next][0])] = find(byTime[next][1]);
    out[i] = find(from) === find(to);
  }
  return out;
}
```

</details>

</div>
