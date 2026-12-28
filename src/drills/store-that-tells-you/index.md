---
title: "A key value store that announces changes"
description: "Set, get and delete values, and tell subscribers only about real changes."
level: mid
topic: functions
minutes: 15
order: 41
---

## The task

Write `createStore()` with `set(key, value)`, `get(key)`, `delete(key)` and `subscribe(key, listener)`, which returns an unsubscribe function. A listener gets `(value, previous)` when that key changes, by `Object.is`. Deleting an existing key announces `undefined`. A listener added or removed during a notification does not affect that notification.

{% practice 'drills/store-that-tells-you/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

A `Map` for values and a `Map` of `Set`s for listeners.

</details>

<details>
<summary>Hint 2</summary>

Copy the set before calling, so changes during the loop do not count.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

This is the core of most state libraries. Mention a listener that throws, which here stops the rest, and a listener that calls `set`, which makes a nested notification whose order surprises people. Some stores batch updates for that reason.

</details>
