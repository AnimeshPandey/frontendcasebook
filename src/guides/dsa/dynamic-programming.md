---
title: "Dynamic programming: solve each small case once"
description: "Count the fewest changes between two words with a table. Predict, trace, put the lines in order, then write it in your browser."
order: 13
checked: 2026-12-29
lesson: dynamic-programming
sources:
  - name: "PostgreSQL: fuzzystrmatch, the Levenshtein function"
    url: https://www.postgresql.org/docs/current/fuzzystrmatch.html
  - name: "MDN: long task"
    url: https://developer.mozilla.org/en-US/docs/Glossary/Long_task
related:
  - coding/dynamic-programming
  - system-design/typeahead-search
  - backend/search
---

## In brief

A search box suggests the closest known word when nothing matches. It tried every way of adding, removing and changing letters. Short words answered at once. A long product name froze the page.

```js
function distance(a, b) {
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  if (a[0] === b[0]) return distance(a.slice(1), b.slice(1));
  return 1 + Math.min(distance(a.slice(1), b), distance(a, b.slice(1)), distance(a.slice(1), b.slice(1)));
}
```

Each mismatch opens three more searches, and they reach the same pairs of endings again and again. On the main thread, anything over 50 ms is a long task the reader can feel.

There are few different questions here: how far is each start of one word from each start of the other. Answer each once, in a table, using the answers already there. That is dynamic programming.

## How it works

The number is called the Levenshtein distance, and PostgreSQL has a function for it. Cell (i, j) holds the distance between the first i letters of one word and the first j of the other. It comes from three neighbours: above plus one removes a letter, left plus one adds one, and the diagonal keeps a matching letter or changes it.

### Predict

This version compares the letters in the same places. What does it return for `'abcd'` and `'bcd'`: `1`, `3` or `4`?

```js
function distance(a, b) {
  let changes = Math.abs(a.length - b.length);
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    if (a[i] !== b[i]) changes += 1;
  }
  return changes;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `4`. Removing the first letter shifts all the others, so every place differs. The right answer is 1. You cannot know which letters line up without trying, which is what the table does.

</details>

### Trace it

The first word is `sun` and the second is `snow`. The row for no letters is 0, 1, 2, 3, 4. Fill one row for each letter of `sun`. What are its last cell and its smallest cell?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Letter | Last cell of the row | Smallest cell in the row |
|---|---|---|
| s | 3 | 0 |
| u | 3 | 1 |
| n | 3 | 1 |

The rows are `1 0 1 2 3`, then `2 1 1 2 3`, then `3 2 1 2 3`. The answer is the last 3.

</details>

### Read a solution

```js
function distance(a, b) {
  // No letters yet: add each letter of the second word.
  let above = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    // Removing every letter so far.
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      // Keep a matching letter for free, or change it.
      const change = above[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
      row[j] = Math.min(change, above[j] + 1, row[j - 1] + 1);
    }
    // This row is all the next one needs.
    above = row;
  }
  return above[b.length];
}
```

Each row needs only the one above it, so the memory is the length of the second word and not the whole table.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
function distance(a, b) {
for (let i = 1; i <= a.length; i += 1) {
for (let j = 1; j <= b.length; j += 1) {
row[j] = Math.min(change, above[j] + 1, row[j - 1] + 1);
above = row;
return above[b.length];
let above = Array.from({ length: b.length + 1 }, () => 0);
let above = Array.from({ length: b.length + 1 }, (_, j) => j);
const row = [i];
const change = above[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
}
}
}
const change = above[j - 1] + 1;
```

</div>

## Where it breaks in production

- **Comparing with every known word.** One pair is cheap. A hundred thousand pairs on each key press are not. Narrow the list first, by length or a shared prefix.
- **Letters that are not one unit.** Some characters take two positions in a JavaScript string, and an accent can be a mark of its own. Normalise, and count characters the way your users would.
- **Swapped letters.** "teh" is two changes here, though it is one slip. A variant counts a swap as one.
- **Every change costing the same.** A neighbouring key is a likelier mistake than a far one.

## Trade-offs

| Way | Cost | Use when |
|---|---|---|
| Try every choice | Grows exponentially | Never beyond a few letters |
| Remember answers as you recurse | One per pair of positions | Only some pairs are needed |
| Fill the table row by row | One per pair of positions | The usual choice |
| Stop once past a limit | Less for far words | You only care about close matches |
| An index in the database or search engine | Set up in advance | Many words to search |

## Interview questions

### What makes a problem suit dynamic programming? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The answer is built from answers to smaller cases of the same question, and those cases repeat. I name the state, the rule that joins states, the starting cases and the order to fill them. If cases never repeat, it is only divide and conquer.

**Follow-ups**

- Memoise or fill a table: which and why?
- How do you cut the memory?

**Red flags**

- Recites names of problems with no state or rule.

</details>

### Give the fewest coins for an amount. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The best for an amount is one more than the best for the amount less one coin, over all coins. I fill from zero upwards. Taking the largest coin first fails for coins 1, 3 and 4 and an amount of 6.

**Follow-ups**

- Return the coins, not the count.
- Count the number of ways instead.

**Red flags**

- Assumes the greedy choice is right without testing a case.

</details>

### Suggest corrections as the user types. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I would not compare with the whole dictionary. I index words by pieces or in a tree, fetch candidates, then rank them by distance and how often they are used. I cap the distance, run it off the main thread or on the server, and cancel stale requests.

**Follow-ups**

- How do you measure whether suggestions help?
- What differs for names and addresses?

**Red flags**

- Runs the full table against every word on each key press.

</details>

## Practise

**Exercise.** Write `distance` and run the tests. The last two have words of 1,000 letters, so trying every choice runs out of time.

Then write `fewestCoins(coins, amount)`: the fewest coins that add up to the amount, or `-1` if none do.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All seven tests pass in the first box and all five in the second.

The same table drives spelling suggestions, text diffs and matching typed names against records.
