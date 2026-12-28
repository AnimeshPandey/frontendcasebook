---
title: "Group tasks by person"
description: "Turn a flat list into one group for each person, keeping first appearance order."
level: junior
topic: arrays
minutes: 10
order: 47
---

## The task

Each todo is `{ userId, title, done }`. Write `groupByUser(todos)` returning `[{ userId, titles, open }]`, one for each user in the order they first appear, with titles in their original order and `open` the number not done.

{% practice 'drills/group-todos-by-person/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

A `Map` keeps the order in which keys were first added.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

A plain object used as the map would reorder numeric keys, putting 2 before 7, which this test catches. That is the reason to reach for `Map`. `Object.groupBy` exists in current browsers and returns an object, with the same ordering catch.

</details>
