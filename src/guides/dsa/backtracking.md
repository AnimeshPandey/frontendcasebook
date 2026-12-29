---
title: "Backtracking: try, undo, try the next"
description: "Search every choice that could still work and drop the rest early. Predict, trace, put the lines in order, then write it in your browser."
order: 16
checked: 2026-12-29
lesson: backtracking
sources:
  - name: "MDN: spread syntax"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Spread_syntax
  - name: "MDN: long task"
    url: https://developer.mozilla.org/en-US/docs/Glossary/Long_task
related:
  - coding/backtracking
  - dsa/trees
  - dsa/dynamic-programming
---

## In brief

A gift card page suggests sets of items that use the balance exactly. It built every possible set and then kept those with the right total. With a dozen items it was instant. With forty, the tab ran out of memory.

```js
function bundles(prices, total) {
  let sets = [[]];
  prices.forEach((price, i) => {
    sets = sets.concat(sets.map((set) => [...set, i]));
  });
  const sum = (set) => set.reduce((all, i) => all + prices[i], 0);
  // Sets with earlier items come first.
  const order = (a, b) => {
    const at = a.findIndex((item, k) => item !== b[k]);
    return a[at] - b[at];
  };
  return sets.filter((set) => sum(set) === total).sort(order);
}
```

Each item doubles the number of sets, so forty items make about a million million of them. On the main thread, anything over 50 ms is a long task.

Build one set at a time. Add an item only if it still fits, go on from there, then take it out and try the next. An item that does not fit takes every set containing it out of the search.

## How it works

The calls form a tree of choices. Going down adds a choice, coming back removes it. One array holds the current choices all the way through, so it must be copied when an answer is saved.

### Predict

This version saves each answer as it finds it. The prices are 2, 3 and 5 and the total is 5. What does it return: `[[0,1],[2]]`, `[[],[]]` or `[[2],[2]]`?

```js
function bundles(prices, total) {
  const found = [];
  const chosen = [];
  const search = (start, left) => {
    if (left === 0) {
      found.push(chosen);
      return;
    }
    for (let i = start; i < prices.length; i += 1) {
      if (prices[i] > left) continue;
      chosen.push(i);
      search(i + 1, left - prices[i]);
      chosen.pop();
    }
  };
  search(0, total);
  return found;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `[[],[]]`. Both entries are the same array, and by the end everything has been taken out of it again. Save a copy.

</details>

### Trace it

The prices are 2, 3 and 5 and the total is 5. After each step of the search, how many items are chosen and how much is still to reach?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Step | Items chosen | Still to reach |
|---|---|---|
| take item 0 | 1 | 3 |
| take item 1 | 2 | 0 |
| put back item 1 | 1 | 3 |
| put back item 0 | 0 | 5 |
| take item 1 | 1 | 2 |
| put back item 1 | 0 | 5 |
| take item 2 | 1 | 0 |
| put back item 2 | 0 | 5 |

</details>

### Read a solution

```js
function bundles(prices, total) {
  const found = [];
  const chosen = [];
  const search = (start, left) => {
    // A full answer. Save a copy of it.
    if (left === 0) {
      found.push([...chosen]);
      return;
    }
    // Only later items, so no set appears twice.
    for (let i = start; i < prices.length; i += 1) {
      if (prices[i] > left) continue;
      chosen.push(i);
      search(i + 1, left - prices[i]);
      // Undo, ready for the next choice.
      chosen.pop();
    }
  };
  search(0, total);
  return found;
}
```

`[...chosen]` copies the array, one level deep, which is enough for a list of numbers.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
search(i + 1, left - prices[i]);
};
}
function bundles(prices, total) {
const search = (start, left) => {
return;
if (prices[i] > left) continue;
chosen.pop();
search(0, total);
search(i, left - prices[i]);
const found = [];
if (left === 0) {
}
chosen.push(i);
}
return found;
for (let i = 0; i < prices.length; i += 1) {
const chosen = [];
found.push([...chosen]);
for (let i = start; i < prices.length; i += 1) {
```

</div>

## Where it breaks in production

- **The answer itself is huge.** Forty cheap items have far too many sets to list. Ask for the first few, or a count, and stop.
- **No time limit.** A search that is quick on your data can take hours on somebody else's. Run it off the main thread and give it a budget.
- **Money as fractions.** `0.1 + 0.2` is not `0.3`. Keep prices in whole pence or cents.
- **Zero prices.** They change the count of answers and can repeat a search for ever in versions that reuse items.

## Trade-offs

| Way | Cost | Use when |
|---|---|---|
| Build every set, then filter | Doubles with each item | A dozen items |
| Backtracking with early drops | Exponential at worst, often far less | You need the sets themselves |
| Dynamic programming | Items times the total | You need only whether or how many ways, with whole numbers |
| A greedy pick | One sort | A good guess is enough |

## Interview questions

### List every subset of a list. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** For each item, either take it or not: recurse on the next position both ways and save a copy at the end. There are two to the n subsets, so no method can be faster than that to list them.

**Follow-ups**

- The list has repeated values. How do you avoid repeated subsets?
- Do it without recursion.

**Red flags**

- Saves the working array without copying it.

</details>

### How do you make this search faster? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Drop choices earlier: skip what cannot fit, sort so I can stop the loop at the first too large, and give up when the items left cannot reach the total. Then check whether the question only needs a count, which dynamic programming answers far faster.

**Follow-ups**

- Why does the order of choices matter?
- What would you measure?

**Red flags**

- Reaches for caching before pruning, with no repeated states.

</details>

### Seat guests so that pairs who argue sit apart. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I ask how large it is and whether a perfect answer exists. Small: place the most constrained guest first, check the rules as I go and undo on a dead end. Large: an approximate method that improves a plan, with the broken rules counted and shown.

**Follow-ups**

- There is no valid seating. What do you return?
- A guest is added at the door. Do you start again?

**Red flags**

- Generates every arrangement before checking any rule.

</details>

## Practise

**Exercise.** Write `bundles` and run the tests. List the indexes in each set from smallest up, and sets that use earlier items first. The last one has 40 items, most of them too dear, so building every set runs out of time.

Then write `brackets(pairs)`: every way to arrange that many pairs of brackets so that they match, with `(` tried first.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all three in the second.

The same search lays out seating under rules, solves puzzles and generates every variant worth testing.
