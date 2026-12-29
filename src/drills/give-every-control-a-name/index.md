---
title: "Fix a search form nobody can hear"
description: "Give a box and two icon buttons names that a screen reader can say."
level: junior
topic: accessibility
minutes: 10
order: 84
screen: true
---

## The task

`mount(root)` builds a search form. The box has only a placeholder, and both buttons show only a symbol. Give the box the name `Search orders`, the first button `Search`, and the second `Remove filter: Paid`. The symbols stay on screen.

{% practice 'drills/give-every-control-a-name/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

A `label` around the box names it, and the label stays when typing starts.

</details>

<details>
<summary>Hint 2</summary>

For a button, either set `aria-label` or add text that only screen readers get, and hide the symbol from them.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Some browsers fall back to the placeholder as a name, but it vanishes once someone types and is often too faint to read, so it does not replace a label. A name should say what the control does: `Remove filter: Paid` still makes sense in a list of buttons read out of order.

</details>
