---
title: "Record every method call on an object"
description: "Wrap an object so that method calls are noted, without breaking the object."
level: mid
topic: functions
minutes: 15
order: 35
---

## The task

Write `listenTo(target)` returning `{ watched, calls }`. `watched` behaves like `target`, and each method called through it appends `{ name, args }` to `calls`, then returns what the method returns. Reading a plain property records nothing, and setting one through `watched` sets it on `target`. The target is not frozen. It must work for class instances that use private fields, and must not change `target`.

{% practice 'drills/record-method-calls/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

A `Proxy` with a `get` trap sees every property read.

</details>

<details>
<summary>Hint 2</summary>

Private fields belong to the real object, so call the method with `target` as `this`.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Name what the wrapper changes: each read gives a new function, so `watched.run !== watched.run`, and constructors wrapped this way cannot be used with `new`. Calls the object makes on itself are not seen, since `this` is the real object. That trade is the price of private fields.

</details>
