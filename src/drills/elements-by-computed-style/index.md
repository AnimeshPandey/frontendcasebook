---
title: "Find elements by their computed style"
description: "Read what the browser actually applies, from any stylesheet, and compare it correctly."
level: mid
topic: page
minutes: 15
order: 51
---

## The task

Write `byStyle(root, property, value)` returning the descendants of `root`, in document order, whose computed `property` equals `value`. `property` is written as in CSS, such as `display` or `text-align`. Pass values as the browser reports them.

{% practice 'drills/elements-by-computed-style/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

`element.style` only sees inline styles.

</details>

<details>
<summary>Hint 2</summary>

`getComputedStyle(el).getPropertyValue(name)` takes the CSS name.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Computed values are normalised: a colour written as `red` comes back as `rgb(255, 0, 0)`, so comparing with the source text fails. `getComputedStyle` can force style recalculation, so reading it for thousands of elements in a loop that also writes styles is slow.

</details>
