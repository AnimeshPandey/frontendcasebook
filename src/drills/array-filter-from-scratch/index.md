---
title: "Write Array filter"
description: "Build filter yourself and keep the callback contract of the built in."
level: junior
topic: arrays
minutes: 10
order: 8
---

## The task

Write `filter(array, keep, thisArg)` that returns the values for which `keep.call(thisArg, value, index, array)` is truthy. Skip holes, and like the built in do not visit items the callback adds. Do not use `array.filter`.

{% practice 'drills/array-filter-from-scratch/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Push the value, not the result of the test.

</details>

<details>
<summary>Hint 2</summary>

Read the value once, before calling the callback, in case the callback changes the array.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The built in fixes the length before it starts, so values pushed by the callback are not visited. That is why the sample reads `length` once. It is a small point that shows you have thought about what the callback can do.

</details>
