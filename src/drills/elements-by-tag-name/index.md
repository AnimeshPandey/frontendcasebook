---
title: "Write getElementsByTagName"
description: "Match tags without case surprises, support the star and include shadow content only if asked."
level: mid
topic: page
minutes: 15
order: 50
---

## The task

Write `byTag(root, tag)` returning an array of the descendants of `root`, in document order, whose tag is `tag`, ignoring case. `'*'` matches all. Do not use `getElementsByTagName` or `querySelectorAll`. Do it without recursion, so that a very deep tree works.

{% practice 'drills/elements-by-tag-name/files', 'solve' %}

## Help

<details>
<summary>Hint 1</summary>

`localName` is lower case for HTML elements.

</details>

<details>
<summary>Hint 2</summary>

Keep a stack and push children from last to first.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

`tagName` is upper case in HTML documents and keeps its case in SVG, so comparing it directly is the usual bug. A stack in place of recursion is the answer to the depth question.

</details>
