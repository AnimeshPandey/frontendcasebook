---
title: "Let the caller decide what is drawn"
description: "Share toggle behaviour and leave the markup to a function the caller passes in."
level: mid
topic: components
minutes: 20
order: 70
screen: true
---

## The task

Write `toggle(root, render, initial = false)`. It calls `render({ on, flip })`, which returns a DOM node, and puts that node in `root`. Calling `flip()` changes `on` and draws again. If the focused element had an `id`, focus the element with that `id` in the new node. Return `{ isOn }`.

{% practice 'drills/let-the-caller-draw/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

One `draw` function, called at the start and after each flip.

</details>

<details>
<summary>Hint 2</summary>

Read `document.activeElement.id` before replacing the children.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

This is the render prop idea without a framework: behaviour in one place, looks in another. The focus check shows why frameworks compare trees and do not replace them. A headless component library is this pattern at a larger scale.

</details>
