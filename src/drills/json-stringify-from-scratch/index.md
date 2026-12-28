---
title: "Write JSON.stringify"
description: "Serialize values with the awkward rules: what vanishes, what becomes null and what throws."
level: staff
topic: recursion
minutes: 30
order: 44
---

## The task

Write `stringify(value)` that matches `JSON.stringify(value)` with one argument, for strings, numbers, booleans, `null`, arrays, objects and `toJSON`. You may use `JSON.stringify` on a single string to quote it. Mind `undefined`, functions, symbols, `NaN`, `BigInt` and cycles.

{% practice 'drills/json-stringify-from-scratch/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Call `toJSON` first, then look at the type.

</details>

<details>
<summary>Hint 2</summary>

In an array a missing value becomes `null`; in an object the key is left out. Track the objects on the current path to find cycles.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The interesting cases are the ones people lose data to: `undefined` keys vanish, `NaN` turns into `null`, a `Map` becomes `{}`. A cycle check that never removes from the set wrongly rejects an object used twice.

</details>
