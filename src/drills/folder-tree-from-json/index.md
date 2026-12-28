---
title: "Show a folder tree from nested data"
description: "Render nested folders that open and close, with buttons that say whether they are open."
level: mid
topic: page
minutes: 25
order: 56
screen: true
---

## The task

An entry is `{ name }` for a file, or `{ name, children: [] }` for a folder. Write `mount(root, entries)`: nested lists, folders before files at each level, each group sorted by name. A folder is a button with its name and `aria-expanded`, closed at first. Its contents are hidden until opened. A file is plain text.

{% practice 'drills/folder-tree-from-json/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

`hidden` on the nested list removes it from view and from the accessibility tree.

</details>

<details>
<summary>Hint 2</summary>

Sort a copy, comparing folder or file first, then `localeCompare`.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Buttons with `aria-expanded` inside lists are simple and work with Tab. A full tree role adds arrow key behaviour that you must then build completely; say that trade before choosing it. For thousands of entries, render children when first opened.

</details>
