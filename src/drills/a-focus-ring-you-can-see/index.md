---
title: "A focus ring you can see"
description: "The links in a rounded card have a focus outline that nobody can see, because the card cuts it off."
level: mid
topic: page
minutes: 10
order: 101
screen: true
answerFile: answer.css
---

## The task

Tab through the card's links (Option and Tab in Safari). The CSS draws an outline and you see little or none of it, because the card hides everything outside its edge. Keep the rounded corners and make the whole ring visible on each link.

{% practice 'drills/a-focus-ring-you-can-see/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

The outline is drawn outside the link, and each link already touches the edge of the card.

</details>

<details>
<summary>Hint 2</summary>

<code>outline-offset</code> can be negative. Then look closely at the card's corners.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

An outline takes no space, so nothing makes room for it, and <code>overflow: hidden</code> on a parent cuts it like any other paint. A negative offset draws the ring inside the link. The card's curve still clips the corners of an inset ring, so give the first and last links the same curve, 11px here. Removing the overflow and rounding those links works too. Test focus styles by tabbing, on the first and last item, since the edges are where rings get cut.

</details>

Related: [The Focus Ring You Removed](/focus-visible-not-outline-none/).
