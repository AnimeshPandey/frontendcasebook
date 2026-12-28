---
title: "Memoize a function"
description: "Cache results by arguments, keep this, and be able to say where the simple key goes wrong."
level: mid
topic: functions
minutes: 15
order: 3
---

## The task

Write `memoize(fn, keyOf)` that returns a function calling `fn` only the first time it sees a key. The default key is `JSON.stringify` of the arguments. Keep `this`. If `fn` throws, cache nothing.

{% practice 'drills/memoize-by-arguments/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

A `Map` from key to result. Check with `has`, since a stored result may be `undefined`.

</details>

<details>
<summary>Hint 2</summary>

Use `function` and `apply`, not an arrow, to keep `this`.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The interview is about the key. `JSON.stringify` treats `{a:1,b:2}` and `{b:2,a:1}` as different, turns `NaN` into `null`, and drops functions and `undefined` inside objects. Say so, then offer a key function. Note also that results that depend on `this` share one cache here. An unbounded cache is a leak, so mention a size limit.

</details>
