---
title: "Write getElementsByClassName"
description: "Walk the tree yourself and match every class name asked for."
level: mid
topic: page
minutes: 15
order: 49
---

## The task

Write `byClass(root, names)` that returns an array of the descendants of `root`, in document order, that have every class in the space separated string `names`. `root` itself is not included. An empty string matches nothing. Do not use `getElementsByClassName` or `querySelectorAll`.

{% practice 'drills/elements-by-class-name/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

A depth first walk over `children` gives document order.

</details>

<details>
<summary>Hint 2</summary>

`classList.contains` handles the extra spaces in the attribute for you.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The built in returns a live collection that changes as the page does; an array is a snapshot. Say which you return. Splitting on single spaces produces empty names, and no element contains the empty class.

</details>
