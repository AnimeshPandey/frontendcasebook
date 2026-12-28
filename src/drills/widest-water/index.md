---
title: "The two walls that hold most water"
description: "Use two pointers to find the largest area between two heights, and argue why it is safe."
level: mid
topic: arrays
minutes: 15
order: 20
---

## The task

`heights[i]` is the height of a wall at position `i`. Write `mostWater(heights)`: the largest `min(heights[i], heights[j]) * (j - i)`, or 0 if there are fewer than two walls. Do it in linear time.

{% practice 'drills/widest-water/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Start with the widest pair.

</details>

<details>
<summary>Hint 2</summary>

Move the shorter wall inward. Moving the taller one can never help.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The proof is the interview. With the shorter wall fixed, every narrower pair using it has less width and no more height, so none can beat the one you just measured. Throwing that wall away loses nothing.

</details>
