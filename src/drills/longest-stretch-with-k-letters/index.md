---
title: "Longest stretch with at most K distinct characters"
description: "Slide a window over text and shrink it only when it holds too many different characters."
level: mid
topic: strings
minutes: 20
order: 30
---

## The task

Write `longest(text, k)`: the longest substring with at most `k` distinct characters. On a tie return the earliest. `k` is 0 or more. A character is one code point.

{% practice 'drills/longest-stretch-with-k-letters/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Move the right edge one step at a time and count characters inside the window.

</details>

<details>
<summary>Hint 2</summary>

While there are more than `k` kinds, move the left edge and remove counts that reach 0.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Each character enters and leaves the window once, so it is linear even with the inner loop. Deleting a count that reaches zero is the usual bug. The same shape answers rate limits per window and longest session with a few event types.

</details>
