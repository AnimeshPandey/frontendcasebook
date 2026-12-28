---
title: "Write Array map"
description: "Build map yourself, including the details interviewers probe: index, the array argument and holes."
level: junior
topic: arrays
minutes: 10
order: 5
---

## The task

Write `map(array, fn, thisArg)` that returns a new array of `fn.call(thisArg, value, index, array)`. Like the built in, do not call `fn` for holes and keep them as holes, and do not visit items the callback adds. Do not use `array.map`.

{% practice 'drills/array-map-from-scratch/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

`new Array(n)` starts with holes.

</details>

<details>
<summary>Hint 2</summary>

`i in array` is false for a hole.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Most candidates get the loop and miss the holes. You do not need to memorise the specification, but saying that the built in visits only existing indexes shows care. Ask whether they want it on the prototype, and say why you would not add to a shared prototype in real code.

</details>
