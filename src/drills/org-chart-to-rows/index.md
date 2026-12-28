---
title: "Org chart to rows with a manager path"
description: "Flatten a nested team into table rows that each carry the chain of managers above the person."
level: mid
topic: recursion
minutes: 15
order: 2
---

## The task

A person has `name`, `salary` and `reports`. Write `toRows(boss)` that returns one row for each person, boss first and depth first: `{ name, salary, managers }`, where `managers` lists names from the top down. Then write `teamCost(boss, name)`: the salary of that person plus everyone under them, or 0 if nobody has the name.

{% practice 'drills/org-chart-to-rows/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Pass the path down as you go, and make a new array for each level.

</details>

<details>
<summary>Hint 2</summary>

Team cost is easy once rows carry managers: a person is in the team if the name is theirs or among their managers.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Building rows first and then filtering is the clear answer and costs more work than needed. If asked about a large organisation, walk the tree once, and return each subtree's total from the recursive call. Ask what happens when two people share a name: identifiers, not names, should decide membership.

</details>
