---
title: "Which pattern? A mixed drill"
description: "Ten problems from real work. For each, say which pattern fits, or none. Practise telling sliding window, two pointers and prefix sums apart."
order: 4
checked: 2026-12-29
lesson: which-pattern
sources:
  - name: "Brunmair and Richter 2019: a meta-analysis of interleaved learning (abstract)"
    url: https://pubmed.ncbi.nlm.nih.gov/31556629/
  - name: "MDN: Set"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set
related:
  - dsa/sliding-window
  - dsa/two-pointers
  - dsa/prefix-sums
---

## In brief

After three lessons in a row you know which pattern to use, because it is the one on the page. At work and in an interview no page tells you. This drill mixes the three and adds problems that are none of them.

A 2019 meta-analysis found that mixing kinds of problem helped people learn to tell them apart, by a small amount for maths tasks and by more where the kinds look alike. Its abstract reports nothing on programming problems, so treat this as a reasonable bet.

## How it works

Ask these in order, before writing anything.

| Ask | If yes | The catch |
|---|---|---|
| Do you need a stretch in a row, where growing it only pushes one way? | Sliding window | Negative values break it |
| Do you need the total of many ranges that do not change, or to count stretches by their sum? | Prefix sums | Editing an old value is expensive |
| Is the data sorted, and do you need a pair, or to compare two lists? | Two pointers | Pair sums and merges need sorted data |
| None of these | Think of a set, a map, a heap or a sort | |

The words "longest", "total" and "pair" are hints and not proof. The reason a pattern works is what to check: what lets you throw something away and never look at it again.

## Where it breaks in production

- **The rule changes later.** Refunds arrive and counts can now be negative, so the window that was right last month is wrong.
- **The data is not what the name says.** A list called sorted by date may be sorted by when rows arrived.
- **The answer is already somewhere else.** A database index or a window function may do the work where the data is.
- **The list is small and always will be.** The plain nested loop is easier to read. Say so, with the size.

## Trade-offs

Naming a pattern early is quick and can blind you to the constraint that rules it out. Listing the constraints first costs a minute and tends to find it. In an interview, say the constraint that made you choose: it is what the interviewer is listening for.

| Pattern | Needs | Extra memory |
|---|---|---|
| Sliding window | A rule that growing the stretch pushes only one way | A few numbers, or the window |
| Two pointers | Sorted order, or one list read in order | A few numbers |
| Prefix sums | Values that can be subtracted and mostly stay put | One number per value |

## Interview questions

### How do you choose between a sliding window and prefix sums? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I ask whether making the stretch longer can ever repair it. If it cannot, because values are never negative, a window works with almost no memory. If it can, or if I need many arbitrary ranges, I keep running totals.

**Follow-ups**

- Which would you use to count stretches that add to a target?
- What if the values are all positive but arrive forever?

**Red flags**

- Chooses by the words in the question and never asks about negative values.

</details>

### A problem has a sorted list. Does that mean two pointers? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** No. One value in a sorted list is a binary search. Two pointers fit when each comparison lets me discard one end for good, as with a pair that has a target sum, or when I walk two sorted lists together.

**Follow-ups**

- When is a map better even though the list is sorted?
- How do you know the list is really sorted?

**Red flags**

- Cannot say what a comparison rules out.

</details>

### You recognise the pattern in ten seconds. What do you do next? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Check the conditions aloud before writing: the sign of the values, the order of the input, its size, whether it changes and what the edges of a range mean. Then say the cost of the plain version and whether the size makes the difference matter.

**Follow-ups**

- The interviewer changes one condition. What breaks?
- When would you ship the plain version?

**Red flags**

- Starts typing a remembered solution without checking any condition.

</details>

## Practise

**Exercise.** For each problem, choose sliding window, two pointers, prefix sums or something else, and say to yourself why before you check.

<div class="lesson-step" data-step="drill"></div>

<div class="lesson-static">

1. A list of prices in rising order. Find two products that together cost exactly the value of a gift card.

<details>
<summary>Answer 1</summary>

Two pointers. The list is sorted and you need a pair. A sum that is too small lets you drop the cheaper item, and one that is too large the dearer.

</details>

2. A chart where the reader picks two days and sees the signups between them. Past days never change, and the picking never stops.

<details>
<summary>Answer 2</summary>

Prefix sums. Many ranges over fixed data. Add up once, then each range is one subtraction.

</details>

3. The longest stretch of a user session with at most two errors in it.

<details>
<summary>Answer 3</summary>

Sliding window. A stretch in a row, and a rule that only gets harder to keep as the stretch grows. Shrink from the left until it holds again.

</details>

4. A log of request ids in no order. Has any id been used twice?

<details>
<summary>Answer 4</summary>

Something else. Nothing here is a stretch or a range, and the list is not sorted. Keep a set of the ids seen.

</details>

5. Warehouse stock, in whole units, moves up and down each day. How many stretches of days changed it by exactly zero?

<details>
<summary>Answer 5</summary>

Prefix sums. The values can be negative, so a window has no direction to move. A stretch adds to zero when the running total is the same at both ends, so count the totals seen in a map.

</details>

6. Two lists of user ids, both sorted: members yesterday and members today. Who left?

<details>
<summary>Answer 6</summary>

Two pointers. One index in each sorted list. An id that is smaller in yesterday’s list has gone, and so has anything left there after today’s list ends.

</details>

7. A heat map. As the mouse drags out a rectangle, show the total of the cells inside, on every movement. The cells do not change while you drag.

<details>
<summary>Answer 7</summary>

Prefix sums. The same idea in two directions: keep the total of each rectangle from the corner, and one answer takes four of them.

</details>

8. Video arrives in pieces, each with a duration. Find the fewest pieces in a row that hold at least ten seconds.

<details>
<summary>Answer 8</summary>

Sliding window. Durations are never negative, so adding a piece never lowers the total. Grow until there is enough, then shrink while there still is.

</details>

9. A million log lines. Show the ten slowest endpoints.

<details>
<summary>Answer 9</summary>

Something else. You want the largest few, not a stretch or a pair. Group the lines by endpoint in a map, pick a measure such as the 95th percentile, then keep a heap of ten.

</details>

10. A sorted array of timestamps with repeats. Remove the repeats without a second array.

<details>
<summary>Answer 10</summary>

Two pointers. A slow index marks where to write and a fast one reads ahead. Sorted order puts repeats side by side.

</details>

</div>

**Expected result.** Eight or more right at the first try, with a reason you could say aloud. Go back to the lesson for any pattern you missed, and take the drill again another day.
