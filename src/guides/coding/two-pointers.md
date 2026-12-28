---
title: "Two pointers"
description: "Walk a sorted list from both ends or with a slow and fast index, know why it is safe to discard an end, and sort numbers correctly."
order: 20
checked: 2026-12-28
sources:
  - name: "MDN: Array.prototype.sort"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort
  - name: "Python: sorting how to"
    url: https://docs.python.org/3/howto/sorting.html
related:
  - coding/sliding-window
  - coding/binary-search-on-the-answer
  - coding/intervals
---

## In brief

Two indexes move through a list so that each step rules something out. It turns many nested loops into one pass, usually after sorting.

## How it works

- **Opposite ends** on sorted data, for pairs with a sum. If the sum is too small, only raising the low end can help.
- **Say why it is safe.** When the sum is too small, the low value cannot pair with anything, since even the largest was not enough.
- **Slow and fast** for removing duplicates or filtering in place.
- **One in each list** for merging two sorted lists.
- **Sort with a comparator.** By default JavaScript compares elements as strings, so 10 comes before 2.
- **`sort` changes the array.** Copy first if the caller still needs it.

Save this as `pointers.mjs`.

```js
// Two pointers on sorted data: move the end that can still help.
function pairWithSum(sorted, target) {
  let low = 0;
  let high = sorted.length - 1;
  while (low < high) {
    const sum = sorted[low] + sorted[high];
    if (sum === target) return [sorted[low], sorted[high]];
    if (sum < target) low++;
    else high--;
  }
  return null;
}
const byValue = (list) => [...list].sort((a, b) => a - b);

console.log('default sort:', [5, 1, 10, 2].sort().join(' '));
console.log('by value:    ', byValue([5, 1, 10, 2]).join(' '));
console.log('pair for 12: ', pairWithSum(byValue([5, 1, 10, 2]), 12));

let seed = 21;
const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
for (let run = 0; run < 2000; run++) {
  const list = Array.from({ length: random(8) }, () => random(30) - 5);
  const target = random(40) - 5;
  const exists = list.some((a, i) => list.some((b, j) => i < j && a + b === target));
  if (Boolean(pairWithSum(byValue(list), target)) !== exists) throw new Error(`wrong for ${list} and ${target}`);
}
console.log('matched every pair checked 2000 times');
```

It prints:

```text
default sort: 1 10 2 5
by value:     1 2 5 10
pair for 12:  [ 2, 10 ]
matched every pair checked 2000 times
```



## Where it breaks in production

- **The default sort** on numbers.
- **`low <= high`** pairing an item with itself.
- **Unsorted input,** where discarding an end is unjustified.
- **Duplicates** producing the same pair many times.
- **Sorting away the original positions** when the question asks for indexes.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Sort then two pointers | Little extra memory | Sorting time, order lost |
| Hash set | One pass, unsorted input | Extra memory |
| Nested loop | Obvious | Quadratic |

## Interview questions

### Find two numbers that add to a target. (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask whether the list is sorted and whether indexes are needed. A hash map is one pass on unsorted data. Two pointers use less memory on sorted data.

**Follow-ups**

- What about all pairs?
- Three numbers?

**Red flags**

- Nested loops with no comment
- Default sort on numbers

</details>

### Why is it correct to move only one pointer? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** With a sum below the target, the current low value plus the largest remaining is still too small, so it can be in no answer. The mirror argument holds for the high end.

**Follow-ups**

- What if values repeat?
- Does it work with negatives?

**Red flags**

- Saying it just works
- No argument

</details>

### Remove duplicates from a sorted array in place. (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Keep a slow index for the last kept value and a fast one that scans. Write when the value differs, and return the new length.

**Follow-ups**

- What if two copies are allowed?
- Is it stable?

**Red flags**

- Splicing inside the loop
- Allocating a second array when asked not to

</details>

## Practise

**Exercise.** In `pointers.mjs`, change `byValue` to use `.sort()` with no comparator.

**Expected result.** The "by value" line shows `1 10 2 5` and the random check stops the script with a wrong answer.
