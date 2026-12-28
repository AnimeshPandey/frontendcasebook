---
title: "A search box with suggestions"
description: "Debounce typing, drop stale answers and let the keyboard choose a suggestion."
level: staff
topic: components
minutes: 45
order: 67
screen: true
---

## The task

Write `mount(root, search, delay = 300)`. It renders a `combobox` labelled `Search` and a `listbox`. `delay` ms after the last keystroke, call `search(text)`, which returns a promise of strings, and show them as `option`s. Never show results for text that is no longer in the box. An empty box shows none. Arrow Down and Up move `aria-selected`, wrapping. Enter puts the selected option in the box and closes the list. Escape closes it, and so does leaving the box. Clicking an option picks it. The combobox has `aria-expanded`.

{% practice 'drills/typeahead-that-stays-right/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Keep a request number and ignore any answer that is not the latest.

</details>

<details>
<summary>Hint 2</summary>

Focus stays in the input. Point `aria-activedescendant` at the selected option.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Name the three problems: too many requests, answers out of order, and a list only a mouse can use. Passing an `AbortSignal` to `search` saves work as well as dropping answers. Announce the result count for screen reader users, and handle the failure state visibly.

</details>
