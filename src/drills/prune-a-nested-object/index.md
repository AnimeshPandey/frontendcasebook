---
title: "Keep only the values that pass, all the way down"
description: "Filter a nested structure and remove the branches that end up empty."
level: mid
topic: recursion
minutes: 20
order: 37
---

## The task

Write `prune(data, keep)`. `data` is made of plain objects, arrays and simple values. Keep a simple value when `keep(value, key)` is truthy; for array items the key is the index. A nested object or array that ends up empty is removed. The top level is returned even if empty. Array items close up. Do not change the input.

{% practice 'drills/prune-a-nested-object/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Recurse first, then decide whether the child is empty.

</details>

<details>
<summary>Hint 2</summary>

Build arrays with `push` and objects key by key.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Ask what should happen to empty containers that were empty before filtering, to dates and to cycles. Here empty ones are removed because they end up empty, which is a choice to state. A cycle would recurse until the stack runs out.

</details>
