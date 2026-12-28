---
title: "Tabs that work by keyboard"
description: "Turn plain buttons and sections into an accessible tab set with one tab stop."
level: mid
topic: components
minutes: 30
order: 71
screen: true
---

## The task

The root holds buttons with `data-tab="id"` and sections with `data-panel="id"`. Write `mount(root)`: add the roles `tablist` (on the parent of the buttons), `tab` and `tabpanel`, link them with `aria-controls` and `aria-labelledby`, and show only the selected panel, the first to begin with. Arrow Left and Right move and select, wrapping. Home and End go to the ends. Only the selected tab has `tabindex` 0.

{% practice 'drills/tabs-that-work-by-keyboard/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

One `select(index, focus)` function sets every attribute.

</details>

<details>
<summary>Hint 2</summary>

Listen for keys on the tab list.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Selecting on arrow is right when panels are cheap. If showing a panel loads data, move focus only and select on Enter or Space, and say why. Compare with plain links, which are the better answer when each panel deserves its own address.

</details>
