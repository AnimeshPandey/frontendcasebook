---
title: "Longest sequence two lists share"
description: "Recover the lines two versions have in common, which is the heart of a diff."
level: staff
topic: dynamic programming
minutes: 25
order: 28
---

## The task

Write `shared(a, b)` for two arrays of lines: return the longest list of lines that appears in both in the same order, not necessarily side by side. When there are several, any longest one passes.

{% practice 'drills/longest-shared-sequence/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Fill a table of lengths from the ends of both lists.

</details>

<details>
<summary>Hint 2</summary>

Then walk from the start: take the line when both match, otherwise move along the side with the larger remaining length.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

This is what a line diff is built on: lines not in the shared list were removed or added. Real tools use methods that are faster when files are similar (Myers) and add heuristics for readable output. Say the table costs the product of the two lengths.

</details>
