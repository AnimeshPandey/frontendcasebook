---
title: "Split a list into chunks"
description: "Cut a list into pieces of a given size and decide what bad sizes should do."
level: junior
topic: arrays
minutes: 10
order: 9
---

## The task

Write `chunk(list, size)` that returns the list cut into arrays of `size`, the last one possibly shorter. Throw a `RangeError` if `size` is not a positive whole number. Do not change the input.

{% practice 'drills/chunk-a-list/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Step the start index by `size`.

</details>

<details>
<summary>Hint 2</summary>

`slice` accepts an end past the length.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The interesting part is the size of 0, which loops for ever in the naive version. Naming the bad inputs before writing is a good habit to show. A follow up is chunking a stream of unknown length, where you yield each full chunk and the rest at the end.

</details>
