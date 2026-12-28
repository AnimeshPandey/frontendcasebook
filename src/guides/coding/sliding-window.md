---
title: "Coding round: the sliding window"
description: "Longest or shortest stretch that satisfies a rule, in one pass, and how to check your answer against the slow version."
order: 11
checked: 2026-12-28
sources:
  - name: "MDN: Map"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map
  - name: "Python: collections"
    url: https://docs.python.org/3/library/collections.html
related:
  - coding/top-k
  - coding/intervals
  - system-design/rate-limiter
  - coding/lru-cache
  - backend/logs-metrics-traces
---

## In brief

Use a window when the question asks about a run of neighbouring items, such as the longest stretch with at most two users. Grow the right edge one item at a time, shrink the left edge when the rule breaks, and keep a summary of what is inside.

## How it works

Keep a `Map` from item to count. Adding an item raises its count. Removing lowers it, and the key is deleted at zero so that `size` stays the number of different items. Each item enters once and leaves at most once, so the work grows with the length of the input, assuming map operations that are fast on average.

Write the slow version too: every start, every end. Compare the two on many small random inputs. It takes a minute and finds off by one errors that your examples miss.

Save this as `window.mjs`.

```js
// Longest stretch of requests with at most `limit` different users.
function longest(users, limit) {
  const count = new Map();
  let start = 0;
  let best = 0;
  users.forEach((user, end) => {
    count.set(user, (count.get(user) ?? 0) + 1);
    while (count.size > limit) {
      const left = users[start++];
      count.set(left, count.get(left) - 1);
      if (count.get(left) === 0) count.delete(left);
    }
    best = Math.max(best, end - start + 1);
  });
  return best;
}

const slow = (users, limit) => {
  let best = 0;
  for (let i = 0; i < users.length; i++)
    for (let j = i; j < users.length; j++)
      if (new Set(users.slice(i, j + 1)).size <= limit) best = Math.max(best, j - i + 1);
  return best;
};

console.log(longest([...'aabacbebebe'], 2), longest([...'aaaa'], 1), longest([], 3), longest([...'abc'], 0));

let seed = 7;
const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
let checked = 0;
for (let run = 0; run < 2000; run++) {
  const users = Array.from({ length: random(12) }, () => 'abcd'[random(4)]);
  const limit = random(4);
  if (longest(users, limit) !== slow(users, limit)) throw new Error(`differs on ${users} ${limit}`);
  checked++;
}
console.log('matches the slow version on', checked, 'random inputs');
```

It prints:

```text
6 4 0 0
matches the slow version on 2000 random inputs
```



## Where it breaks in production

- **Keys left at zero.** `size` counts users who are no longer inside.
- **A window when items can be negative.** For sums with negative numbers, growing can lower the sum, so shrinking has no clear rule.
- **Using an array as a queue.** Removing from the front moves the rest. Keep a start index instead. Python's `deque` exists for this.
- **Time windows.** Real events arrive late or out of order. Decide what a late event does.
- **Unbounded keys.** One window over millions of different users still needs memory for each.

## Trade-offs

| Method | Time | Use when |
| --- | --- | --- |
| Sliding window | One pass | The rule only gets worse as the window grows |
| Prefix sums and a map | One pass | An exact target sum, negative values allowed |
| Check every stretch | Quadratic or worse | Tiny inputs and as a test oracle |

State the property that makes the window valid before you code it.

## Interview questions

### Why is the loop inside the loop still linear (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The left edge only moves forward, so across the whole run it advances at most once per item. The total work is at most about twice the length.

**Follow-ups**

- Show it on an example.

**Red flags**

- Saying two loops means quadratic.

</details>

### Now the items arrive as an endless stream. What changes (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Keep the window and the counts, emit results as you go and discard what left. For time based windows, evict by timestamp and decide how to treat late arrivals.

**Follow-ups**

- How much memory does it need?

**Red flags**

- Storing the whole stream.

</details>

### When does a sliding window give a wrong answer (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When extending the window can turn an invalid stretch valid again, such as sums with negative numbers or a rule about an exact value. Then use prefix sums for exact sums, a different structure or dynamic programming, and say why.

**Follow-ups**

- Give a failing input.

**Red flags**

- Applying the template to every array question.

</details>

## Practise

**Exercise.** In `longest`, change `while` to `if` and run it. Explain the result before you read on.

**Expected result.** Nothing changes, including the 2,000 comparisons. An invalid window only slides, so its length never beats the best. But you can no longer assume the window is valid after each step.
