---
title: "A table you can search and sort"
description: "Filter rows as someone types and sort by a column header, with the state announced."
level: mid
topic: page
minutes: 35
order: 57
screen: true
---

## The task

Write `mount(root, people)` for `{ name, age }` records: a search box labelled `Search by name`, and a table with column headers `Name` and `Age`, each holding a button. Typing filters rows by name, ignoring case, and names also sort ignoring case. A header button sorts by that column, ascending first, then descending on the next press. The sorted `th` has `aria-sort`. A status says `n of m people`. Sorting and filtering work together. Do not change `people`.

{% practice 'drills/search-and-sort-a-table/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Keep the state (query, column, direction) and draw the body from it.

</details>

<details>
<summary>Hint 2</summary>

Numbers must be compared as numbers, names with `localeCompare`.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

State first, then draw: mixing filtered DOM rows with a sorted copy is where bugs come from. For large data ask whether the server should filter and sort, and add a debounce and cancellation if so.

</details>
