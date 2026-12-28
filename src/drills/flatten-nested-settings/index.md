---
title: "Flatten nested settings to dot paths"
description: "Turn a nested object into one level of dotted keys and decide what counts as a leaf."
level: mid
topic: recursion
minutes: 15
order: 22
---

## The task

Write `flatten(settings)` that returns a new object with one key per leaf, joined with dots: `{ a: { b: 1 } }` becomes `{ 'a.b': 1 }`. Only plain objects are opened. Arrays, dates, `null` and other values are leaves. An empty object is kept as a leaf.

{% practice 'drills/flatten-nested-settings/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Check the prototype to tell a plain object from a date or an array.

</details>

<details>
<summary>Hint 2</summary>

Pass the prefix down, and write into one result.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

`typeof value === 'object'` alone opens arrays, dates and `null`. A key that already contains a dot makes the result ambiguous, so say so. Building the object from entries also means a key called `__proto__` becomes an ordinary property.

</details>
