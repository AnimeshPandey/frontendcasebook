---
title: "A picture that holds its place"
description: "Give a product picture a fixed shape that is reserved before it loads and cropped, never stretched."
level: junior
topic: page
minutes: 10
order: 98
screen: true
answerFile: answer.css
---

## The task

Product photos come in every shape, and each listing card has a different height. Show every picture 16 by 9 across the full width of its card, cropping what does not fit, with the caption directly under it.

{% practice 'drills/a-picture-that-holds-its-place/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

<code>aspect-ratio</code> sets the shape once the width is known. Without <code>object-fit</code> the picture is squashed into it.

</details>

<details>
<summary>Hint 2</summary>

An image is inline by default, and inline boxes leave room under them for letters that hang below the line.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

In real markup also give the <code>img</code> its <code>width</code> and <code>height</code> attributes: the browser uses them to reserve space before the file arrives, so the text below does not jump. Cropping can cut off what matters, so ask who chooses the focal point, and set <code>object-position</code> from it.

</details>

Related: [aspect-ratio for Media Layout](/aspect-ratio-media/).
