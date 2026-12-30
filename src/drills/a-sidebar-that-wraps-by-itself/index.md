---
title: "A sidebar that wraps by itself"
description: "A sidebar and content that sit side by side until the content would get too narrow, with no media query."
level: mid
topic: page
minutes: 20
order: 96
screen: true
answerFile: answer.css
---

## The task

A 200px filter column sits beside the results. In a narrow panel the results are squeezed to a few words per line. Keep the two side by side while the results can have at least 60% of the width, and stack them, both full width, when they cannot. The window width does not help: this block is used in panels.

{% practice 'drills/a-sidebar-that-wraps-by-itself/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Flex items can wrap. When does an item move to the next line?

</details>

<details>
<summary>Hint 2</summary>

Give the content a minimum of 60% and a very large grow factor, so it takes almost all the spare room when they share a line.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

This is the sidebar layout from Every Layout. The large grow factor makes the content absorb the free space, so the sidebar stays near its basis; once basis, gap and the 60% minimum no longer fit, the content wraps and both grow to the full line. A container query does the same with a number you choose.

</details>

Related: [Container Queries for Real Components](/container-queries-component/).
