---
title: "Write useState and useEffect"
description: "Build a tiny hooks runtime and see why call order matters."
level: staff
topic: components
minutes: 45
order: 72
---

## The task

Write `createRuntime()` returning `{ useState, useEffect, mount }`. `mount(component)` calls the component at once. `useState(initial)` returns `[value, set]`; `set` takes a value or a function of the old value, and if the value changes by `Object.is`, the component runs again in a microtask, once for any number of calls. `useEffect(fn, deps)` runs after a render when deps changed, or after every render without deps. A function returned by `fn` is its cleanup; run the old one first. `mount` returns `unmount`, which runs the cleanups.

{% practice 'drills/your-own-use-state/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Keep an array of slots and a position that goes back to 0 before each render.

</details>

<details>
<summary>Hint 2</summary>

Collect the effects during the render and run them after the component returns.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The slot array is the whole secret: a hook inside an `if` shifts every later slot, which is why the rule exists. Note the differences from React: its effects usually run after paint, updates carry priorities and state lives per component instance.

</details>
