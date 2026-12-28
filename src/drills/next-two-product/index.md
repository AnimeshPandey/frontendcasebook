---
title: "Multiply the next two, around the end"
description: "For each item, multiply the two that follow, wrapping round the list."
level: junior
topic: arrays
minutes: 8
order: 42
---

## The task

Write `nextTwo(numbers)` returning a list where position `i` is `numbers[i + 1] * numbers[i + 2]`, with positions wrapping round to the start. For an empty list return an empty list. Short lists wrap more than once.

{% practice 'drills/next-two-product/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

The remainder operator wraps an index.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The exercise is about boundaries, so talk through lengths 0, 1 and 2 before writing. With `%` no special cases are needed.

</details>
