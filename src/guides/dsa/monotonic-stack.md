---
title: "Monotonic stack: find the next larger one"
description: "Find when something bigger comes next for every item, in one pass. Predict, trace, put the lines in order, then write it in your browser."
order: 14
checked: 2026-12-30
lesson: monotonic-stack
sources:
  - name: "MDN: Array.prototype.pop"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/pop
  - name: "MDN: long task"
    url: https://developer.mozilla.org/en-US/docs/Glossary/Long_task
related:
  - coding/monotonic-stack
  - dsa/stacks
  - dsa/sliding-window
---

## In brief

A performance panel showed, for each request, how many requests later a slower one arrived. For every row it read forward until it found one. A trace where things kept getting faster made the panel hang.

```js
function waitForSlower(times) {
  return times.map((time, i) => {
    for (let j = i + 1; j < times.length; j += 1) {
      if (times[j] > time) return j - i;
    }
    return 0;
  });
}
```

When no slower request follows, it reads to the end of the list, and it does that again for the next row. On the main thread, anything over 50 ms is a long task the reader can feel.

Turn it round. Instead of each request looking forward, let each new request answer the earlier ones still waiting for something slower.

## How it works

The waiting requests sit on a stack. A newer one is never slower than the one under it, or it would have answered it. So the stack falls from bottom to top, which is why it is called monotonic, and a new time only has to look at the top.

### Predict

This version answers at most one waiting request each time. What does it return for 5, 3, 4, 6: `[3,1,1,0]`, `[0,1,1,0]` or `[1,1,1,0]`?

```js
function waitForSlower(times) {
  const wait = new Array(times.length).fill(0);
  const open = [];
  for (let i = 0; i < times.length; i += 1) {
    if (open.length && times[open[open.length - 1]] < times[i]) {
      const j = open.pop();
      wait[j] = i - j;
    }
    open.push(i);
  }
  return wait;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `[0,1,1,0]`. The 6 is slower than both the 4 and the 5, and only the 4 is answered. It takes a `while`, not an `if`: keep answering as long as the one on top is smaller.

</details>

### Trace it

The times are 50, 30, 40, 20, 60 and 10. After each arrives, how many are still waiting, counting itself, and how many did it answer?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Next time | Still waiting | Answered by this one |
|---|---|---|
| 50 | 1 | 0 |
| 30 | 2 | 0 |
| 40 | 2 | 1 |
| 20 | 3 | 0 |
| 60 | 1 | 3 |
| 10 | 2 | 0 |

</details>

### Read a solution

```js
function waitForSlower(times) {
  const wait = new Array(times.length).fill(0);
  // Places still waiting for a slower time.
  const open = [];
  for (let i = 0; i < times.length; i += 1) {
    // This time answers every faster one on top.
    while (open.length && times[open[open.length - 1]] < times[i]) {
      const j = open.pop();
      wait[j] = i - j;
    }
    // Now it waits for a slower one.
    open.push(i);
  }
  return wait;
}
```

The stack holds places and not times, because the answer is a distance.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
function waitForSlower(times) {
const open = [];
while (open.length && times[open[open.length - 1]] < times[i]) {
wait[j] = i - j;
open.push(i);
return wait;
while (open.length && times[open[open.length - 1]] > times[i]) {
const wait = new Array(times.length).fill(0);
for (let i = 0; i < times.length; i += 1) {
const j = open.pop();
}
}
}
wait[i] = i - j;
```

</div>

### Why it works

The stack holds the requests still waiting for a slower one. Their times never rise from the bottom to the top, because a slower arrival removes the faster ones before it goes on.

So a new time answers the requests at the top that are faster than it. At the first one that is not, it can stop: everything below is at least as slow.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| An equal time counts as slower | `waitForSlower([4,4,5])` | `[2,1,0]` | `[1,1,0]` |
| `if` in place of `while` | `waitForSlower([5,3,4,6])` | `[3,1,1,0]` | `[0,1,1,0]` |
| Stores the position, not the distance | `waitForSlower([5,3,4,6])` | `[3,1,1,0]` | `[3,2,3,0]` |
| Removes the oldest, not the top | `waitForSlower([5,3,4,6])` | `[3,1,1,0]` | `[2,1,1,0]` |

### What it costs

Each request is pushed once and popped at most once, so the whole run is one pass, although there is a loop inside a loop. The stack holds at most n positions.

The counts come from requests that only get faster, so nothing is ever answered. Each number is how many times a time was read.

| Requests | Stack of the waiting | Read forward from each |
|---|---|---|
| 1,000 | 1,998 | 999,000 |
| 2,000 | 3,998 | 3,998,000 |
| 4,000 | 7,998 | 15,996,000 |

## Where it breaks in production

- **Equal values.** Whether an equal one counts as larger is a choice. `<` and `<=` give different answers, so test a run of equal values.
- **A stream with no end.** Answers for waiting items arrive later or never. Decide what to show meanwhile, and how long to keep them.
- **Only the latest window.** "The largest of the last hundred" also drops items from the front, which needs a queue with two ends.
- **Holding places into a changing list.** If rows are removed, saved places point at the wrong ones.

## Trade-offs

| Way | Cost | Use when |
|---|---|---|
| Read forward from each item | Grows with the square at worst | Short lists |
| Monotonic stack | One pass | The next or previous larger or smaller item |
| Monotonic deque | One pass | The largest or smallest in a moving window |
| A tree over the ranges | Slower per question, more memory | Values change between questions |

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| How long until a faster one | Turn the comparison round | `waitForSlower([5,3,4,6])` | `[1,0,0,0]` |
| The slower time itself | Store the time in place of the distance | `waitForSlower([5,3,4,6])` | `[6,4,6,0]` |
| How long since a slower one | Walk from the end, and store `j - i` | `waitForSlower([9,3,4])` | `[0,1,2]` |

### When to use something else

- The question is about any range, not the next one: a sparse table or a segment tree.
- You need the largest in a moving window: a deque, which also drops from the front as items age.
- You only need the single largest so far: one variable.

## Interview questions

### For each day, how long until a warmer one? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I keep a stack of days still waiting. Each new temperature pops every colder day on top and records the gap, then goes on the stack. Each day is pushed and popped at most once, so it is one pass overall despite the inner loop.

**Follow-ups**

- Why is the inner loop not quadratic?
- What is left on the stack at the end?

**Red flags**

- Says nested loops mean quadratic without counting.

</details>

### Find the largest rectangle under a bar chart. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** For each bar I need how far it can stretch each way before a shorter one. A rising stack finds both as I scan: when a bar is popped, the new top is its left limit and the current bar its right. A final bar of height zero empties the stack.

**Follow-ups**

- How do equal heights behave?
- How would you do it for a grid of cells?

**Red flags**

- Tries every pair of bars.

</details>

### Keep the maximum of the last k values of a stream. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A deque of places with falling values. A new value removes smaller ones from the back, then joins. The front leaves when it is older than the window. The front is the maximum, and each value enters and leaves once.

**Follow-ups**

- How do you build a deque in JavaScript without `shift`?
- What if the window is by time and not by count?

**Red flags**

- Sorts the window on every value.

</details>

### How do you recognise that a problem wants a monotonic stack? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It asks, for each item, about the nearest item before or after it that is larger or smaller. The brute force walks outwards from each item, and many of those walks cover the same ground. If an item can be discarded for good once a better one arrives, a stack of the survivors does it in one pass. I check which comparison and which direction with a three item example before writing the loop.

**Follow-ups**

- What does the stack look like on input that is already sorted?
- When do you need the positions and not the values?

**Red flags**

- Recites the template without saying what the stack holds.
- Claims it is quadratic because of the inner loop.

</details>

### A live chart must show, for each point, how long it was until that value was exceeded. Points keep arriving. Design it. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I keep the stack as the set of points not yet exceeded. Each new point resolves some of them, and I emit those answers as they close, so for points that arrive in order the chart updates old points and never recomputes. Memory is the unresolved points, which on a falling series is all of them, so I would agree a horizon after which a point is marked as not exceeded within the horizon. A late point can change answers already given: I would keep the raw points and checkpoints of the stack, and replay from the checkpoint before it. The chart has to show open and final answers differently.

**Follow-ups**

- How large do you let the stack grow before the horizon applies?
- Two series are merged from two sources with different delays.

**Red flags**

- Recomputes the whole series on every point.
- Ignores that the unresolved set can grow without limit.

</details>

## Practise

**Exercise.** Write `waitForSlower` and run the tests. The last one has 200,000 requests getting faster, so reading forward from each runs out of time.

Then write `spans(values)`: for each one, how many in a row, ending with it, are no larger than it.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all four in the second.

**A second problem.** Come back on another day and solve this before you reread anything above. The job is new and the pattern is not.

<div class="lesson-step" data-step="again"></div>

<div class="lesson-static">

`largestBlock(heights)`. heights are the heights of bars that stand side by side, each 1 wide. Return the area of the largest rectangle that fits inside the bars. There can be 200,000 bars.

</div>

The same stack finds the next larger value, how long a peak has stood and the widest bar under a chart.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### The records still standing (junior)

values lists readings in the order taken. Return the positions of the readings that are larger than every reading after them, in rising order of position.

<details>
<summary>One solution</summary>

```js
function standing(values) {
  const stack = [];
  values.forEach((value, i) => {
    // A reading as large ends every record it reaches.
    while (stack.length && values[stack[stack.length - 1]] <= value) stack.pop();
    stack.push(i);
  });
  return stack;
}
```

</details>

#### Remove digits to leave the smallest number (mid)

code is a string of digits. Remove exactly k of them, keeping the others in order, so that the number left is as small as possible. Return it as a string without leading zeros, or "0" when nothing but zeros or nothing at all is left. k is at most the length, and the code may have 100,000 digits.

<details>
<summary>One solution</summary>

```js
function smallest(code, k) {
  const kept = [];
  let left = k;
  for (const digit of code) {
    // A larger digit in front of a smaller one is the best thing to remove.
    while (left && kept.length && kept[kept.length - 1] > digit) {
      kept.pop();
      left -= 1;
    }
    kept.push(digit);
  }
  kept.length -= left;
  return kept.join('').replace(/^0+/, '') || '0';
}
```

</details>

#### The next larger value around a ring (mid)

values is arranged in a ring, so after the last comes the first. For each position return the next value larger than it going round, or null when there is none.

<details>
<summary>One solution</summary>

```js
function nextAround(values) {
  const out = values.map(() => null);
  const waiting = [];
  // Two laps let every position see every other one.
  for (let step = 0; step < values.length * 2; step += 1) {
    const i = step % values.length;
    while (waiting.length && values[waiting[waiting.length - 1]] < values[i]) out[waiting.pop()] = values[i];
    if (step < values.length) waiting.push(i);
  }
  return out;
}
```

</details>

#### Add up the lowest value of every stretch (senior)

Take every run of neighbouring values, of every length, and add up the smallest value in each. Return that total. values holds at most 100,000 whole numbers from 0 to 1,000, so do not look at the runs one by one.

<details>
<summary>One solution</summary>

```js
function sumOfLows(values) {
  // ending[i] is the total for all stretches that end at i.
  const ending = [];
  const stack = [];
  let total = 0;
  for (let i = 0; i < values.length; i += 1) {
    while (stack.length && values[stack[stack.length - 1]] >= values[i]) stack.pop();
    const lower = stack.length ? stack[stack.length - 1] : -1;
    ending[i] = values[i] * (i - lower) + (lower >= 0 ? ending[lower] : 0);
    total += ending[i];
    stack.push(i);
  }
  return total;
}
```

</details>

#### The largest free rectangle on a dashboard (staff)

rows is a list of strings of equal length, one per grid row, where "." is free and "#" is taken. Return the number of squares in the largest rectangle that is free all over. The grid may be 500 by 500.

<details>
<summary>One solution</summary>

```js
function largestFree(rows) {
  const width = rows[0]?.length ?? 0;
  // For each column, how many free squares run upwards from the current row.
  const heights = new Array(width).fill(0);
  let best = 0;
  for (const row of rows) {
    for (let x = 0; x < width; x += 1) heights[x] = row[x] === '.' ? heights[x] + 1 : 0;
    const stack = [];
    for (let x = 0; x <= width; x += 1) {
      const height = x === width ? 0 : heights[x];
      while (stack.length && heights[stack[stack.length - 1]] >= height) {
        const top = heights[stack.pop()];
        const left = stack.length ? stack[stack.length - 1] + 1 : 0;
        best = Math.max(best, top * (x - left));
      }
      stack.push(x);
    }
  }
  return best;
}
```

</details>

</div>
