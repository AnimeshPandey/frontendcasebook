---
title: "A todo list without a framework"
description: "Add, finish and delete items with a real form, safe text and one listener."
level: mid
topic: page
minutes: 30
order: 53
screen: true
---

## The task

Write `mount(root)`: a form with a text input labelled `New task` and a button `Add`, and a list below. Submitting adds a trimmed, non empty task and clears the input. Each item has a checkbox named after the task and a button named `Delete <task>`. Show text exactly as typed, including `<` characters. After a delete, move focus to another delete button, or to the input if none is left. Use one click or change listener on the list, not one per item. `mount` may run twice on one page, so do not rely on fixed ids.

{% practice 'drills/todo-list-without-a-framework/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Use a `form` and its `submit` event, so Enter works without extra code.

</details>

<details>
<summary>Hint 2</summary>

Set `textContent`, never `innerHTML`, for what the person typed.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Talk about focus: after deleting, the focused button is gone, so decide where focus goes. Saving to `localStorage` needs a try block and a version field. One delegated listener keeps working for items added later.

</details>
