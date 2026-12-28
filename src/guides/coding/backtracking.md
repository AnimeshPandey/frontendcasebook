---
title: "Backtracking: choose, explore, undo"
description: "Search every combination with a clear template, prune branches early, undo state correctly and say how large the search can get."
order: 15
checked: 2026-12-28
sources:
  - name: "NIST: backtracking"
    url: https://xlinux.nist.gov/dads/HTML/backtrack.html
  - name: "NIST: depth first search"
    url: https://xlinux.nist.gov/dads/HTML/depthfirst.html
related:
  - coding/dynamic-programming
  - coding/graph-search
  - coding/dependency-order
---

## In brief

Backtracking tries a choice, goes as far as it can, then takes the choice back and tries the next. It is a depth first walk of the tree of partial answers. It suits "list every arrangement that satisfies these rules".

## How it works

- **Say what one level decides.** Here each level picks the column for one row.
- **Choose, explore, undo.** Add the choice, recurse, remove it. The state after the call must equal the state before it.
- **Prune early.** Reject a partial answer as soon as no completion can work. It removes the whole branch below it.
- **Keep checks cheap.** Sets of used columns and diagonals make each test a lookup.
- **Copy when you save.** Store a copy of the current answer, since the working list keeps changing.
- **Stop early** if one answer is enough.
- **State the size.** Subsets of n items number 2 to the power n, and orderings n factorial.

Save this as `queens.mjs`.

```js
// Place n queens so that none attacks another. Count the squares tried, with and without pruning.
function solve(n, prune) {
  const columns = []; // columns[row] is where the queen in that row stands
  let tried = 0;
  let found = 0;
  const clash = (rowA, colA, rowB, colB) => colA === colB || Math.abs(colA - colB) === Math.abs(rowA - rowB);
  const fits = (row, col) => columns.every((c, r) => !clash(row, col, r, c));
  const allFit = () => columns.every((c, r) => columns.every((d, s) => r === s || !clash(r, c, s, d)));

  function place(row) {
    if (row === n) {
      if (prune || allFit()) found++;
      return;
    }
    for (let col = 0; col < n; col++) {
      tried++;
      if (prune && !fits(row, col)) continue;
      columns.push(col); // choose
      place(row + 1); //    explore
      columns.pop(); //     undo
    }
  }
  place(0);
  return { found, tried };
}

for (const n of [4, 5, 6]) {
  const pruned = solve(n, true);
  const all = solve(n, false);
  if (pruned.found !== all.found) throw new Error('pruning lost a solution');
  console.log(`n=${n}: ${pruned.found} solutions, ${pruned.tried} squares tried with pruning, ${all.tried} without`);
}
const eight = solve(8, true);
console.log(`n=8: ${eight.found} solutions, ${eight.tried} squares tried with pruning`);
```

It prints:

```text
n=4: 2 solutions, 60 squares tried with pruning, 340 without
n=5: 10 solutions, 220 squares tried with pruning, 3905 without
n=6: 4 solutions, 894 squares tried with pruning, 55986 without
n=8: 92 solutions, 15720 squares tried with pruning
```



## Where it breaks in production

- **A missing undo.** Old choices stay and later branches see them.
- **Saving the working list itself.** Every saved answer ends up as the same empty list.
- **Duplicate inputs.** The same answer appears twice unless you sort and skip equal neighbours at one level.
- **Pruning that is too eager.** It drops real answers, so compare with the unpruned version on small sizes.
- **Exponential input from users.** A search that is instant at 8 never ends at 40. Set a limit and a time budget.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Check at the end | Obviously correct | Explores every branch |
| Prune while building | Far fewer squares tried | The rule must be right for partial answers |
| Cache repeated states | Turns a search into dynamic programming | Only when the past can be summarised |
| Heuristic choice order | Finds one answer sooner | Harder to reason about |

## Interview questions

### Generate all subsets of a list. Talk me through it. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** At each index decide to take the item or not, recurse on the next index, and undo. At the end copy the current list. There are 2 to the power n subsets, so the output alone sets the running time.

**Follow-ups**

- What if the list has duplicates?
- Can you do it without recursion?

**Red flags**

- Saving a reference to the working list
- No mention of the output size

</details>

### Your search is correct and too slow. What do you try? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Prune with rules that hold for partial answers, choose the most constrained decision first, replace scans with sets, and look for repeated states to cache. Measure nodes visited, so you know a change helped.

**Follow-ups**

- How do you know a pruning rule is safe?
- When do you give up on exactness?

**Red flags**

- Only micro optimising the inner loop
- No measurement

</details>

### Why does the order of choose and undo matter? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The caller relies on the shared state being as it left it. If a choice is not removed, sibling branches are judged against a queen that is not there, so answers go missing.

**Follow-ups**

- What if you pass a new list to each call instead?
- What does that cost?

**Red flags**

- Resetting the whole state at random points
- Not knowing the state is shared

</details>

## Practise

**Exercise.** In `queens.mjs`, delete the line `columns.pop(); //     undo`.

**Expected result.** The size 4 line reports 0 solutions after 16 squares, and the script stops with "pruning lost a solution".
