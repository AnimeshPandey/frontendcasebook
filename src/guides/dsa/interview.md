---
title: "Interview practice: name the pattern yourself"
description: "Twelve timed problems that do not say which pattern they need. Write each in your browser and see the pattern only when you finish."
order: 26
checked: 2026-12-29
lesson: interview
sources:
  - name: "Amazon: preparing for the SDE II interview"
    url: https://www.amazon.jobs/content/en/how-we-hire/sde-ii-interview-prep
  - name: "ERIC: Rohrer and others, interleaved practice improves mathematics learning"
    url: https://eric.ed.gov/?id=ED557355
related:
  - dsa/which-pattern
  - dsa/two-pointers
  - coding/top-k
---

## In brief

A lesson tells you its pattern in the title. An interview does not. These twelve problems arrive with no pattern named, in a mixed order, with a clock running. You write the function, the tests run in your browser, and the pattern appears once every test passes or you give up.

## How it works

Choose a problem, or let the page choose. The clock starts when the problem opens. Before you type:

1. Say the input, the output and the edge cases in your own words.
2. Work one small example by hand.
3. Say the plain solution and what it costs. Then ask what it does more than once.
4. Write the code, and walk your own edge cases through it before you run it.

Real interviews expect real code. Amazon's preparation page says to expect to write correct code, not pseudocode, and that scalable, robust and well tested code is what gets judged. Its online assessment gives two technical questions 90 minutes, so 45 minutes a problem is a fair ceiling to start from.

Mixing the kinds of problem is part of the exercise. In a study of seventh grade mathematics, pupils who practised mixed problems scored higher on tests 1 and 30 days later than pupils who practised one kind at a time. The study was not about programming, so take it as a reason to try, not a promise.

## Where it breaks in production

- **Code before the question is clear.** Ten minutes of the wrong function costs more than one question.
- **A pattern forced on.** The last lesson you read is the one you reach for. Name what the input gives you first: is it in order, does it arrive over time, do items connect?
- **Only the example works.** Try no items, one item, equal values and the far ends before you say you are done.
- **Right and too slow.** Each problem's last test is large. Say the size you are assuming and what your solution costs at that size.
- **Silence.** An interviewer can only help with what they can hear. Say what you are trying.

## Trade-offs

| Way to practise | Good for | Weak at |
|---|---|---|
| One pattern at a time, in the lessons | Learning how a pattern works | Recognising when to use it |
| Mixed and timed, here | Recognising it, and writing it under a clock | Explaining aloud |
| A mock interview with a person | Explaining, and taking a hint | Needs someone's time |

## Interview questions

### You have never seen this problem. How do you start? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I restate it, ask about size, order and repeated values, and work a small example by hand. Then I say the plain solution and its cost. Looking at what the plain solution repeats usually shows what to keep from one step to the next.

**Follow-ups**

- The interviewer gives no sizes. What do you assume?
- You are stuck after five minutes. What do you say?

**Red flags**

- Starts typing at once.
- Names a pattern before understanding the input.

</details>

### Your solution passes but the interviewer says it is too slow. What now? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I find the step that is repeated: a search inside a loop, a sort on every arrival, a sum worked out again. Then I ask what structure would hold the result of that work, and what it costs to keep it up to date.

**Follow-ups**

- What does the faster version cost in memory?
- When would you keep the slow one?

**Red flags**

- Changes syntax without changing how the work grows.

</details>

### There is no test runner. How do you check your code? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I pick a few inputs that break things: nothing, one item, ties, the last position. I run one through the code line by line, writing the values down, and fix what I find before saying it works.

**Follow-ups**

- Which input would you try first, and why?

**Red flags**

- Says it looks right without running an input through it.

</details>

## Practise

**Exercise.** Solve a problem against the clock without opening its lesson first. A few days later, solve it again: a solved problem starts from an empty function.

<div class="lesson-step" data-step="interview"></div>

<div class="lesson-static">

1. `unbalanced`. text holds brackets ( ) [ ] { } among other characters. Return the position of the first closing bracket that does not match the last open one. If every closing bracket matches but some are never closed, return the position of the earliest of those. If all is well, return -1. Brackets can be 100,000 deep.
2. `kthSlowest`. Response times arrive one at a time. After each one, return the k-th largest time seen so far, counting equal times separately, or null while fewer than k have arrived. There can be 200,000 times, with k as large as 50,000.
3. `busy`. Each meeting is [start, end]. Return the times when someone is busy, as [start, end] pairs in rising order, none of them overlapping or touching. There can be 100,000 meetings.
4. `pair`. amounts is a list of payments in rising order. Return the places of two different payments that add up to target, as [i, j] with i < j, or null if no two do. If several pairs fit, return the one that starts earliest. There can be 200,000 payments.
5. `groupsAfter`. Items are numbered 0 to count - 1 and start in groups of their own. Each link [a, b] joins the group of a and the group of b. Return the number of groups there are after each link. There can be 100,000 items, all joined in one long chain.
6. `namesFor`. For each order, return the name of its customer, in the order of the orders, or null when no customer has that id. An order holds customerId and a customer holds id and name. Ids match only when both the type and the value are equal. There can be 100,000 orders and as many customers.
7. `fewestSteps`. grid is a list of strings in which . is open floor and # is a wall. Moving up, down, left or right, return the fewest steps from the top left square to the bottom right one, or -1 if there is no way. The floor can be 40 by 40.
8. `totals`. counts holds one number for each day. Each range is [first, last], positions in counts counted from 0, with both ends included. Return the sum for each range. There can be 200,000 days and as many ranges.
9. `waitForSlower`. For each response time, return how many places further on the first strictly larger one is, or 0 if there is none. There can be 200,000 times.
10. `rowsAt`. A long list has rows of different heights. tops[i] is the pixel where row i starts, rising from 0. For each scroll position, return the index of the row it falls in. The first pixel of a row belongs to it, and a position past the last top is in the last row. There can be 200,000 rows and as many positions.
11. `stages`. Each task has an id and needs, the ids it waits for. Return the stages: lists of task ids that can run once the earlier stages are done, each in the order the tasks are listed. Return null if the tasks can never all be done. One chain can be 50,000 tasks long.
12. `busiest`. times are the seconds at which errors happened, in rising order. Return the largest number of errors in any stretch of span seconds. Two errors exactly span seconds apart are not in the same stretch. There can be 200,000 errors.

<details>
<summary>The pattern behind each, by number</summary>

1. A stack
2. A heap of the k largest
3. Sort by start, then merge intervals
4. Two pointers from both ends
5. Union find
6. Index with a map first
7. Breadth first search on a grid
8. Running totals
9. A monotonic stack
10. Binary search
11. Topological order, in stages
12. A sliding window

</details>

</div>

**Expected result.** Every test passes, including the large one, before the page names the pattern.
