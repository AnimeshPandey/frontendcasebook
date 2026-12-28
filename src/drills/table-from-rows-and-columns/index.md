---
title: "Build a table from a size"
description: "Create a numbered table in one direction or zigzag, with real headers and one DOM insert."
level: junior
topic: page
minutes: 15
order: 55
screen: true
---

## The task

Write `mount(root, rows, columns, zigzag)`: a `table` with a `caption` of `rows x columns table` (for example `2 x 3 table`), holding the numbers 1 to `rows * columns`. Numbers run left to right. With `zigzag`, every second row runs right to left. Calling `mount` again replaces the table. Build the table before putting it in the page.

{% practice 'drills/table-from-rows-and-columns/files', 'solve' %}

## Help

<details>
<summary>Hint 1</summary>

The number in row `r`, column `c` can be computed. No counter is needed.

</details>

<details>
<summary>Hint 2</summary>

Append the finished table once.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Ask what happens with 0 or a million cells. For large tables, discuss virtualising rows, and what that does to search in page and screen reader row counts. A caption names the table without extra ARIA.

</details>
