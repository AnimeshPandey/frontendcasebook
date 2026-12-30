---
title: "Card styles that stay in the card"
description: "A card colours its own text, and also recolours whatever someone else puts in its slot."
level: mid
topic: page
minutes: 10
order: 102
screen: true
answerFile: answer.css
---

## The task

The card turns its paragraphs green. It also has a slot where other content goes, and that content turns green too. Make the card style its own paragraphs only. Content in the slot keeps the page colour, and a card placed inside a slot still looks like a card.

{% practice 'drills/card-styles-that-stay-in-the-card/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

<code>.card p</code> matches any depth. Say where the card's own content ends.

</details>

<details>
<summary>Hint 2</summary>

<code>@scope (.card) to (.slot)</code> styles from the card down to the slot and no further.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

<code>@scope</code> takes a root and an optional limit, so the rules stop at the slot and start again at a card inside it. <code>.card .head p</code> also passes here, by naming the card's own structure, which ties the style to the markup. The limit does not stop inheritance: a colour set on the card itself would still be inherited by anything in the slot that sets no colour of its own. <code>@scope</code> has worked in all the major engines only since March 2026 (Firefox 146, Safari 26.4). An older browser skips the whole block.

</details>

Related: [@layer Ends the !important Arms Race](/cascade-layers-important/).
