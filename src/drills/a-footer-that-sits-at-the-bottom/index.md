---
title: "A footer that sits at the bottom"
description: "Keep the footer at the bottom of a short page without letting it cover the text of a long one."
level: junior
topic: page
minutes: 10
order: 114
screen: true
answerFile: answer.css
---

## The task

The frame stands for the screen. On the empty basket page the footer sits just under the text, halfway up. Put it at the bottom. The frame can be any height, so size the page from it with a percentage, not from the window. On a long page it must come after the text as usual, never over it.

{% practice 'drills/a-footer-that-sits-at-the-bottom/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

The page needs to be at least as tall as the frame. At least, not exactly.

</details>

<details>
<summary>Hint 2</summary>

Of three rows, only the middle one should take the spare room.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

<code>min-height</code> lets the page grow and <code>height</code> would not. <code>auto 1fr auto</code> gives all the spare room to the content, so the header and footer stay as tall as what they hold. On a real page use <code>min-height: 100dvh</code>.

</details>

Related: [The Line That Fell Off the Card](/the-line-that-fell-off-the-card/).
