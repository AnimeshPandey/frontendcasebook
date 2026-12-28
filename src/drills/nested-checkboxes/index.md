---
title: "Checkboxes with parents and children"
description: "Keep a tree of checkboxes consistent, including the half checked state."
level: mid
topic: page
minutes: 30
order: 52
screen: true
---

## The task

Write `mount(root, items)` where an item is `{ label, children }`. Render a nested list of labelled, native checkbox inputs. Checking or clearing a box does the same to everything under it. A parent is checked when all its children are, unchecked when none are, and indeterminate otherwise. This holds at every depth.

{% practice 'drills/nested-checkboxes/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

A `label` wrapping the input gives it an accessible name.

</details>

<details>
<summary>Hint 2</summary>

After a change, update the box and its descendants, then walk up the ancestors and recompute each from its direct children.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

`indeterminate` is a property only; there is no attribute for it, and it does not change what a form submits. In a framework, keep the checked leaves as the only state and derive every parent, which removes a whole class of bugs.

</details>
