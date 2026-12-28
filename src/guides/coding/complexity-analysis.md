---
title: "Explaining complexity"
description: "Say how cost grows: count the work, amortised appends, hidden loops in library calls, memory and what interviewers want to hear."
order: 21
checked: 2026-12-28
sources:
  - name: "NIST: big O notation"
    url: https://xlinux.nist.gov/dads/HTML/bigOnotation.html
  - name: "Python wiki: time complexity"
    url: https://wiki.python.org/moin/TimeComplexity
related:
  - coding/binary-search-on-the-answer
  - coding/top-k
  - coding/python-for-typescript-engineers
---

## In brief

Big O says how the work grows as the input grows. It ignores constants, so it predicts behaviour at scale and says little about small inputs. Interviewers want to hear you derive it, not recite it.

## How it works

- **Name the input sizes,** often more than one: rows and columns, users and items.
- **Count the dominant work.** Doubling n doubles a single loop and roughly quadruples a loop over pairs.
- **Halving** gives logarithmic work.
- **Look inside calls.** `includes`, `indexOf`, `shift` and spreading are loops.
- **Amortised cost.** Appending to a growing list sometimes copies everything, yet doubling keeps the total below twice the number of appends.
- **Space too,** including the call stack.
- **State the case:** worst, average or amortised.

Save this as `growth.mjs`.

```js
// Count the work instead of timing it.
const count = {
  once: (n) => { let c = 0; for (let i = 0; i < n; i++) c++; return c; },
  pairs: (n) => { let c = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) c++; return c; },
  halving: (n) => { let c = 0; for (let x = n; x > 1; x = Math.floor(x / 2)) c++; return c; },
};
for (const n of [1000, 2000]) {
  console.log(`n=${n}: once ${count.once(n)}, every pair ${count.pairs(n)}, halving ${count.halving(n)}`);
}

// Items copied while appending to a list that moves to a bigger block when full.
function copies(appends, grow) {
  let capacity = 1;
  let copied = 0;
  for (let size = 0; size < appends; size++) {
    if (size === capacity) {
      copied += size;
      capacity = grow(capacity);
    }
  }
  return copied;
}
console.log('100000 appends, doubling:    ', copies(100_000, (c) => c * 2), 'copies');
console.log('100000 appends, 100 more room:', copies(100_000, (c) => c + 100), 'copies');
```

It prints:

```text
n=1000: once 1000, every pair 499500, halving 9
n=2000: once 2000, every pair 1999000, halving 10
100000 appends, doubling:     131071 copies
100000 appends, 100 more room: 49951000 copies
```



## Where it breaks in production

- **A hidden quadratic** from `includes` inside a loop, fine in tests and slow in production.
- **Growing by a fixed step** turns appends quadratic.
- **Ignoring the size of items,** such as comparing long strings.
- **Constants that matter** at real sizes.
- **Average case assumed** for hostile input.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Lower complexity | Survives growth | Often more code and memory |
| Simple quadratic | Clear, fine for tiny input | Fails quietly as data grows |
| Precompute | Cheap reads | Build time and staleness |

## Interview questions

### What is the complexity of your solution? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Say the variables, walk through the loops and library calls, and give time and space. Mention sorting if you sort.

**Follow-ups**

- Can it be better?
- What dominates?

**Red flags**

- Guessing
- Forgetting a hidden loop

</details>

### Why is appending to an array constant time if it sometimes copies? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Because capacity grows by a factor, copies happen rarely and add up to less than a constant times the number of appends. A single append can still be slow.

**Follow-ups**

- What if it grew by 100 each time?
- When does the single slow one matter?

**Red flags**

- Saying it never copies
- Confusing amortised with average input

</details>

### Code is fast in tests and slow in production. Where do you look? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Input sizes first: a loop with a linear call inside, a query per row, or a sort repeated in a loop. Measure with production sized data and profile before changing.

**Follow-ups**

- How do you find a query per row?
- What would you add to the tests?

**Red flags**

- Buying bigger servers first
- Optimising without measuring

</details>

## Practise

**Exercise.** In `growth.mjs`, change `(c) => c * 2)` to `(c) => Math.ceil(c * 1.5))`.

**Expected result.** The 131071 copies become 276492: more copying, and still nowhere near 49951000. How much room is left spare depends on where the last resize lands.
