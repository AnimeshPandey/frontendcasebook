---
title: "Union find: which things are connected"
description: "Merge groups as links arrive and ask which group anything is in. Predict, trace, put the lines in order, then write it in your browser."
order: 15
checked: 2026-12-29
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

A support tool groups accounts that share a device or an address, one link at a time. Each account held a group number, and joining two groups renumbered every member of one. After a large import the job ran for hours.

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

The structure is also called a disjoint set. Walking up is cheap while the trees are shallow. So each walk shortens the path it takes, here by pointing every item it passes at its grandparent. SciPy's version does the same, under the name path halving.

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
