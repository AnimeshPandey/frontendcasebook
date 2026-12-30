---
title: "Dynamic programming: solve each small case once"
description: "Count the fewest changes between two words with a table. Predict, trace, put the lines in order, then write it in your browser."
order: 13
checked: 2026-12-30
lesson: dynamic-programming
sources:
  - name: "PostgreSQL: fuzzystrmatch, the Levenshtein function"
    url: https://www.postgresql.org/docs/current/fuzzystrmatch.html
  - name: "MDN: long task"
    url: https://developer.mozilla.org/en-US/docs/Glossary/Long_task
  - name: "MDN: String, UTF-16 code units"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String
  - name: "MDN: Intl.Segmenter"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter
  - name: "PostgreSQL: pg_trgm"
    url: https://www.postgresql.org/docs/current/pgtrgm.html
  - name: "MDN: String.normalize"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/normalize
related:
  - coding/dynamic-programming
  - system-design/typeahead-search
  - backend/search
---

## In brief

A search box suggests the closest known word when nothing matches. It tried every way of adding, removing and changing letters. Short words answered at once. A long product name froze the page. The story is made up.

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

### Why it works

Each cell holds the fewest changes that turn the first letters of one word into the first letters of the other. The last step changes one letter into another (or keeps it, if they match), deletes one or inserts one.

Each of those starts from a smaller case that is already filled in. Only the row above and the row being filled are needed, so the whole table is never kept.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| The first column stays at 0 | `distance("abcd", "bcd")` | `1` | `0` |
| The first row is all zeros | `distance("", "abc")` | `3` | `0` |
| A matching letter still costs 1 | `distance("node", "node")` | `0` | `4` |
| The row above is never replaced | `distance("kitten", "sitting")` | `3` | `7` |

### What it costs

There is one cell for each pair of positions, so the time is the product of the two lengths, and the memory is two rows.

The counts use two random words of the same length. Each number is how many times a smallest choice was taken.

| Letters in each | Table | Try every choice |
|---|---|---|
| 6 | 36 | 4,249 |
| 8 | 64 | 25,346 |
| 10 | 100 | 167,184 |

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

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| Changing a letter costs two | Add 2 for a different letter | `distance("kitten", "sitting")` | `5` |
| The closest match inside a longer text | Start anywhere free and take the smallest of the last row | `distance("node", "the nod of")` | `1` |
| Nothing past two changes | Answer `null` when over 2 | `distance("kitten", "sitting")` | `null` |

The last change only hides the number. To save the work, fill just the cells within two of the diagonal and stop when a whole row is over.

### When to use something else

- Many words to search for each query: narrow them with an index first.
- You only ask whether two words are within one change: one pass comparing them is enough.
- Whole files: use a diff library.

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

### Two documents of 100,000 characters each must be compared by edit distance. What happens, and what do you do? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The table has ten billion cells. Two rows of memory are fine, but the time is far too long for a request. If I only care about small differences, I fill a band around the diagonal: with a limit of 100 that is about 20 million cells, and anything outside the band is already over the limit. For documents I compare lines first, then characters inside the lines that differ. I also ask whether an exact distance is needed: to find near copies, comparing hashes of short overlapping pieces is much cheaper.

**Follow-ups**

- How do you know the true distance is over the limit?
- What can comparing by lines get wrong?

**Red flags**

- Builds the whole table in memory.
- Says it is fine because the table is not kept.

</details>

### People search names with accents and emoji in many languages. What does your distance get wrong? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A JavaScript string is indexed in UTF-16 code units, so one emoji can count as two or more. The same accented letter can be stored as one character or as a letter and a mark, which then differ. I normalise both sides, then compare by the characters people see, using a segmenter. Upper and lower case rules depend on the language, and two swapped letters count as two changes. I would agree which of these matter with real data, then write them as tests.

**Follow-ups**

- What does normalising do to the stored names?
- How would you count a swap as one change?

**Red flags**

- Assumes one index is one character.
- Lowercases everything without saying which language.

</details>

## Practise

**Exercise.** Write `distance` and run the tests. The last two have words of 1,000 letters, so trying every choice runs out of time.

Then write `fewestCoins(coins, amount)`: the fewest coins that add up to the amount, or `-1` if none do.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All seven tests pass in the first box and all five in the second.

The same table drives spelling suggestions, text diffs and matching typed names against records.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### The ways to fill a wait (junior)

A retry waits in steps of 1 second or 2 seconds. Return how many different sequences of steps add up to exactly seconds. There is one way to wait 0 seconds: no steps. The answer must come back quickly, even for 50 seconds.

<details>
<summary>One solution</summary>

```js
function waysToWait(seconds) {
  let before = 0;
  let ways = 1;
  for (let second = 1; second <= seconds; second += 1) [before, ways] = [ways, ways + before];
  return ways;
}
```

</details>

#### The most from slots that do not touch (mid)

slots lists what each advertising slot along a page would earn, none below zero. Two neighbouring slots cannot both be filled. Return the most the page can earn.

<details>
<summary>One solution</summary>

```js
function mostEarned(slots) {
  let skipped = 0;
  let best = 0;
  for (const value of slots) [skipped, best] = [best, Math.max(best, skipped + value)];
  return best;
}
```

</details>

#### The cheapest way across the floor (mid)

grid is a list of rows of costs, none below zero, all the same length. Starting at the top left and moving only right or down, return the smallest total of the squares passed through, both ends included.

<details>
<summary>One solution</summary>

```js
function cheapest(grid) {
  const best = [];
  grid.forEach((row, y) => row.forEach((cost, x) => {
    const above = y > 0 ? best[x] : Infinity;
    const left = x > 0 ? best[x - 1] : Infinity;
    best[x] = cost + (y === 0 && x === 0 ? 0 : Math.min(above, left));
  }));
  return best.at(-1);
}
```

</details>

#### Split a tag into words (senior)

People type tags without spaces. Return the smallest number of listed words that spell tag exactly when written one after another. A word may be used more than once. Return -1 when it cannot be done, and 0 for an empty tag.

<details>
<summary>One solution</summary>

```js
function fewestWords(tag, words) {
  const fewest = [0];
  for (let end = 1; end <= tag.length; end += 1) {
    fewest[end] = Infinity;
    for (const word of words) {
      if (word && tag.endsWith(word, end)) fewest[end] = Math.min(fewest[end], fewest[end - word.length] + 1);
    }
  }
  return fewest[tag.length] === Infinity ? -1 : fewest[tag.length];
}
```

</details>

#### The jobs that pay the most (staff)

jobs is a list of [start, end, pay] with each end after its start. You can do one at a time, and one may start at the moment another ends. Return the largest total pay. There may be thousands of jobs, so do not try every combination.

<details>
<summary>One solution</summary>

```js
function bestPay(jobs) {
  const byEnd = [...jobs].sort((a, b) => a[1] - b[1]);
  const best = [0];
  byEnd.forEach(([start, , pay], i) => {
    let low = 0;
    let high = i;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (byEnd[middle][1] <= start) low = middle + 1;
      else high = middle;
    }
    best.push(Math.max(best[i], best[low] + pay));
  });
  return best.at(-1);
}
```

</details>

</div>
