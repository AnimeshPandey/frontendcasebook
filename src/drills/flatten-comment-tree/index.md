---
title: "Flatten a comment tree"
description: "Turn nested replies into a flat list that keeps reading order and depth, without recursion limits biting."
level: mid
topic: recursion
minutes: 15
order: 1
---

## The task

A comment has `id`, `text` and `replies`, a list of comments. Write `flatten(comments)` that returns `{ id, text, depth }` for every comment, in reading order: a comment, then its replies, then the next comment. Top level is depth 0. A thread can be 50,000 replies deep. Do not change the input.

{% practice 'drills/flatten-comment-tree/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Reading order is depth first. Recursion says it directly.

</details>

<details>
<summary>Hint 2</summary>

For very deep threads, keep your own stack and push replies in reverse, so the first reply comes off first.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Say the order before you code: depth first, replies before the next sibling. The recursive version is short and fine for shallow threads. It fails here because each nested call uses stack space, and a long enough chain runs out. Keeping your own stack removes that limit. Time and space grow with the number of comments.

</details>
