---
title: "Union find"
description: "Merge groups and ask whether two items are connected: parent arrays, union by size, path shortening, cycle detection and when a search is enough."
order: 18
checked: 2026-12-28
sources:
  - name: "NIST: disjoint set"
    url: https://xlinux.nist.gov/dads/HTML/disjointset.html
  - name: "NIST: Kruskal's algorithm"
    url: https://xlinux.nist.gov/dads/HTML/kruskalsalgo.html
related:
  - coding/graph-search
  - coding/dependency-order
  - coding/intervals
---

## In brief

Some questions only ever merge groups: cables joining machines, accounts that turn out to share an email, pixels forming regions. Union find answers "same group?" without searching the graph again.

## How it works

- **One parent per item.** An item that is its own parent names its group.
- **Find** walks up to that name. Pointing each node at its grandparent on the way keeps paths short.
- **Union** joins two names, hanging the smaller group under the larger.
- **The return value matters.** If both already share a name, this edge closes a loop.
- **Count groups** by starting at n and subtracting one for each real merge.
- **Uses:** number of connected groups, cycle detection in an undirected graph, and building a minimum spanning tree, as Kruskal's algorithm does.
- **Cost:** with both tricks, operations are close to constant amortised time.

Save this as `unions.mjs`.

```js
// Union find: keep groups that only ever merge, and answer "same group?" quickly.
function createSets(n) {
  const parent = Array.from({ length: n }, (_, i) => i);
  const size = new Array(n).fill(1);
  let groups = n;
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]]; // shorten the path as you walk it
      x = parent[x];
    }
    return x;
  };
  const union = (a, b) => {
    let x = find(a);
    let y = find(b);
    if (x === y) return false;
    if (size[x] < size[y]) [x, y] = [y, x];
    parent[y] = x; // hang the smaller group under the larger
    size[x] += size[y];
    groups--;
    return true;
  };
  return { find, union, groups: () => groups };
}

const cables = createSets(4);
for (const [a, b] of [[0, 1], [2, 3], [1, 2], [0, 3]]) {
  console.log(`cable ${a}-${b}: ${cables.union(a, b) ? 'joins two groups' : 'makes a loop'}, ${cables.groups()} left`);
}

// Check against a plain search over the same edges.
let seed = 9;
const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
for (let run = 0; run < 500; run++) {
  const n = 1 + random(12);
  const edges = Array.from({ length: random(14) }, () => [random(n), random(n)]);
  const sets = createSets(n);
  edges.forEach(([a, b]) => sets.union(a, b));
  const seen = new Set();
  let groups = 0;
  for (let start = 0; start < n; start++) {
    if (seen.has(start)) continue;
    groups++;
    const todo = [start];
    seen.add(start);
    while (todo.length) {
      const at = todo.pop();
      for (const [a, b] of edges) {
        for (const [from, to] of [[a, b], [b, a]]) if (from === at && !seen.has(to)) { seen.add(to); todo.push(to); }
      }
    }
  }
  if (sets.groups() !== groups) throw new Error(`wrong count on run ${run}`);
}
console.log('group counts matched a plain search 500 times');
```

It prints:

```text
cable 0-1: joins two groups, 3 left
cable 2-3: joins two groups, 2 left
cable 1-2: joins two groups, 1 left
cable 0-3: makes a loop, 1 left
group counts matched a plain search 500 times
```



## Where it breaks in production

- **Merging items instead of their roots.**
- **Skipping the same group check** breaks the size and count.
- **Needing to split a group.** Union find cannot undo a merge.
- **Directed graphs.** It ignores direction, so it cannot find a dependency cycle.
- **Arbitrary ids.** Map them to numbers first, or use a map for parents.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Union find | Fast merging and checking | No splits, no paths |
| Depth first search | Gives the actual path | Repeats work for each question |
| Stored group id on each row | Trivial to query | Rewrites a whole group on merge |

## Interview questions

### Count the separate networks given a list of cables. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Make one set per machine, union each cable, and return the number of groups. Say why it beats searching again after every new cable.

**Follow-ups**

- Which cables are redundant?
- What if cables are removed?

**Red flags**

- A search for every pair
- Forgetting isolated machines

</details>

### Merge user accounts that share an email. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Union accounts through a map from email to the first account that had it, then group by root. Point out that a wrong or shared mailbox chains unrelated people, and keep a record to undo by rebuilding.

**Follow-ups**

- How do you undo a bad merge?
- What about a shared address?

**Red flags**

- Merging data destructively
- Nested loops over all accounts

</details>

### Why shorten paths and join by size? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Without them the trees can become long chains, so each find walks every item. Either one helps, and together the cost is close to constant amortised time.

**Follow-ups**

- Show the bad case.
- Does order of unions matter?

**Red flags**

- Not knowing the chain case
- Claiming exact constant time

</details>

## Practise

**Exercise.** In `unions.mjs`, delete the line `if (x === y) return false;`.

**Expected result.** The fourth cable reports that it joins two groups and leaves 0, and the check against a plain search stops the script.
