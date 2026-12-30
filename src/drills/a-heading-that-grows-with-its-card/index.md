---
title: "A heading that grows with its card"
description: "Size a heading by the width of its card, within limits, and still respect the reader's text size."
level: mid
topic: page
minutes: 15
order: 95
screen: true
answerFile: answer.css
---

## The task

The card appears in a sidebar and across a full page, with one heading size for both. Make the heading follow the width of the card: never under 1.25rem, never over 2.5rem, and at its largest once the card is 800px wide. At every width, a reader who has set larger text must get a larger heading.

{% practice 'drills/a-heading-that-grows-with-its-card/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

<code>clamp(smallest, preferred, largest)</code>. The preferred value can depend on the container.

</details>

<details>
<summary>Hint 2</summary>

<code>cqi</code> is one percent of the container's inline size, once the card is declared a container. Add a <code>rem</code> part to it, or the reader's text size counts only at the limits.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Limits written in <code>rem</code> follow the reader's own setting, but that is not enough. With <code>6cqi</code> alone as the preferred value, a card about 667px wide shows 40px whether the reader's base size is 16px or 32px. The <code>rem</code> term in the middle is what keeps their setting in play across the whole range. Check at 200 percent.

</details>

Related: [Container Queries for Real Components](/container-queries-component/).
