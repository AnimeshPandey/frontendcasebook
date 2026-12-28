---
title: "Tic tac toe on a board of any size"
description: "Build the board, take turns, and detect a win without scanning the whole board."
level: staff
topic: page
minutes: 35
order: 54
screen: true
---

## The task

Write `mount(root, size)`: a `size` by `size` board of buttons and a status with role `status`. Buttons are named `Row r column c, empty` (counting from 1), and after a move `empty` becomes `X` or `O`. X starts. The status says `X to move`, `O to move`, `X wins`, `O wins` or `Draw`. A win is a full row, column or diagonal. Taken squares and finished games ignore clicks.

{% practice 'drills/tic-tac-toe-any-size/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Keep a running total for each row, column and diagonal: plus one for X, minus one for O.

</details>

<details>
<summary>Hint 2</summary>

A total of `size` or `-size` is a win, so each move is checked in constant time.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Scanning every line after each move is fine for 3 by 3 and wasteful for a large board. Arrow key movement between squares is the accessibility follow up, with one tab stop for the grid. If the rule were five in a row on a big board, the totals no longer work and you scan outward from the last move.

</details>
