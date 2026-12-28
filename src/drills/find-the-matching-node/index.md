---
title: "Find the same node in a copy of a tree"
description: "Record the path from one root to a node and walk it in another tree."
level: mid
topic: page
minutes: 20
order: 48
---

## The task

`rootA` and `rootB` have the same structure. Write `matching(rootA, rootB, node)` that returns the element in `rootB` at the same position as `node` has in `rootA`, or `null` if `node` is not inside `rootA`. `node` may be `rootA` itself.

{% practice 'drills/find-the-matching-node/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Walk from the node up to the root and note each child index.

</details>

<details>
<summary>Hint 2</summary>

Then walk down from the other root through those indexes. `children` skips text nodes.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

This is what a virtual DOM does when it patches by position, and why keys matter when items move. Ask about shadow roots and text nodes. A recursive walk of both trees in step is the other answer and visits more nodes.

</details>
