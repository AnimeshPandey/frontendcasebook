---
title: "A caption that stays on its card"
description: "Lay a caption over a picture so that a long one makes the card taller instead of spilling out."
level: mid
topic: page
minutes: 15
order: 116
screen: true
answerFile: answer.css
---

## The task

The caption is positioned over the picture. When an editor writes a long one it climbs out of the top of the card and covers the text above. Keep it over the bottom of the picture, and let the card grow when the caption needs more room than the picture has.

{% practice 'drills/a-caption-that-stays-on-its-card/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

An absolutely positioned element takes no room, so the card cannot know how tall it is.

</details>

<details>
<summary>Hint 2</summary>

Two grid items can share one cell. The row is then as tall as the taller of the two.

</details>

<details>
<summary>Hint 3</summary>

If the picture suddenly grows wider than the card, ask what a taller row does to a box with an <code>aspect-ratio</code>.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Both children go in <code>grid-area: 1 / 1</code>. The row takes the height of whichever is taller, which absolute positioning can never do. Later siblings paint on top, so the caption needs no <code>z-index</code>. Keep <code>align-self: start</code> on the picture. Stretched to a taller row, a box with an aspect ratio grows wider to match: here with a paragraph of caption the 260px picture became about 400px wide in Chromium and Firefox.

</details>

Related: [The Line That Fell Off the Card](/the-line-that-fell-off-the-card/).
