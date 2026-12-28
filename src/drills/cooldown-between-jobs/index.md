---
title: "Run jobs with a cooldown"
description: "Count the time slots needed when the same kind of job must wait before it runs again."
level: staff
topic: intervals
minutes: 25
order: 21
---

## The task

`jobs` is a list of kinds, such as `['mail', 'mail', 'resize']`. Each job takes one slot, and jobs may run in any order. Two jobs of the same kind need at least `gap` slots between them. Write `slots(jobs, gap)`: the fewest slots needed, counting idle ones.

{% practice 'drills/cooldown-between-jobs/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

The most frequent kind sets the shape.

</details>

<details>
<summary>Hint 2</summary>

With `m` copies of the most frequent kind, there are `m - 1` blocks of length `gap + 1`, then a last one holding every kind that also has `m` copies.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

You can also simulate with a priority queue, which gives the order as well as the count and is what a real worker would need. The formula is short, so explain where each part comes from. Ask whether jobs take different times, because then the formula no longer holds.

</details>
