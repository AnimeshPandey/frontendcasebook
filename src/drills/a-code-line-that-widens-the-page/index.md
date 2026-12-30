---
title: "A code line that widens the page"
description: "Keep a two column layout inside its space when one column holds a very long line of code."
level: junior
topic: page
minutes: 10
order: 113
screen: true
answerFile: answer.css
---

## The task

The install page has a navigation column and a content column. One long command makes the content column, and the page, wider than the screen. Keep the layout inside its space. The command must stay on one line and scroll inside its box.

{% practice 'drills/a-code-line-that-widens-the-page/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

The <code>pre</code> already scrolls. It never gets the chance, because its column grows first.

</details>

<details>
<summary>Hint 2</summary>

<code>1fr</code> means <code>minmax(auto, 1fr)</code>. The <code>auto</code> minimum is as wide as the longest thing that cannot break.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Writing <code>minmax(0, 1fr)</code> takes the floor away from the track. <code>min-width: 0</code> on the item does the same job from the other side. Until something removes that minimum, <code>overflow: auto</code> on the code never applies, because nothing is too narrow for it.

</details>

Related: [CSS Grid fr Unit Traps](/grid-auto-fr-trap/).
