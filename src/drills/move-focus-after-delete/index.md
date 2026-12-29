---
title: "Keep focus somewhere useful after a delete"
description: "Decide where focus goes when the button someone pressed disappears."
level: mid
topic: accessibility
minutes: 25
order: 85
screen: true
---

## The task

Write `mount(root, names)`. Render a heading `Files`, a list with a `Delete <name>` button for each file, and a status line. Deleting removes the row and says `<name> deleted`. Focus moves to the next row's button, or to the previous one when the last row was deleted, or to the heading when none are left.

{% practice 'drills/move-focus-after-delete/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Find the neighbouring row before you remove this one.

</details>

<details>
<summary>Hint 2</summary>

A heading takes focus from code only when it has `tabindex="-1"`. The status element must be on the page before its text changes.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

When the focused element is removed, focus falls back to the body, and the person can lose their place. Choose the place the person would look next. An undo button in the status line is a good follow-up, and it raises its own question: how long does it stay?

</details>
