---
title: "Longest run two strings share"
description: "Find the longest stretch of characters that appears unbroken in both strings."
level: mid
topic: dynamic programming
minutes: 20
order: 27
---

## The task

Write `sharedRun(a, b)` that returns the longest substring found in both. If several have that length, return the one that ends first in `a`. Return an empty string if they share nothing. A character is one code point, so never cut an emoji in half.

{% practice 'drills/longest-shared-run/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Let a cell hold the length of the match that ends at `a[i]` and `b[j]`.

</details>

<details>
<summary>Hint 2</summary>

A mismatch resets the length to 0. Remember the best length and where it ended.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Do not confuse substring with subsequence: the reset on mismatch is the whole difference. For very long inputs, ask about suffix structures or binary search on the length with hashing.

</details>
