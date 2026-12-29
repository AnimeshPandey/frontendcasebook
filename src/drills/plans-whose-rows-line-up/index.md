---
title: "Plans whose rows line up"
description: "Three pricing cards whose titles, text and buttons line up across cards, whatever each one says."
level: mid
topic: page
minutes: 20
order: 92
screen: true
answerFile: answer.css
---

## The task

The middle plan has a longer title, so its description and button sit lower than the others. Make the titles, the descriptions and the buttons each line up across the three cards. Do not set any heights: the words will change.

{% practice 'drills/plans-whose-rows-line-up/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Pushing the button down with <code>margin-top: auto</code> lines up the buttons and nothing else.

</details>

<details>
<summary>Hint 2</summary>

Each card can take three rows of the outer grid and share their heights: <code>grid-template-rows: subgrid</code>.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

With subgrid the rows belong to the outer grid, so the tallest title sets the height of every title row. The card needs <code>grid-row: span 3</code> to have three rows to borrow. Add a fourth plan and it starts a second line, which gets three rows of its own.

</details>

Related: [Subgrid for Design System Rows](/subgrid-alignment/).
