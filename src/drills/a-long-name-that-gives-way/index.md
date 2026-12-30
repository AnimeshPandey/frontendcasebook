---
title: "A long name that gives way"
description: "Truncate a long name inside a flex row so that the avatar and the button keep their size."
level: junior
topic: page
minutes: 10
order: 91
screen: true
answerFile: answer.css
---

## The task

A member list shows an avatar, a name with a role under it, and a Remove button. One long name pushes the button out of the panel, although the name already has <code>text-overflow: ellipsis</code>. Make the name give way, and keep everything else its size.

{% practice 'drills/a-long-name-that-gives-way/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Which box is refusing to shrink? It is not the one with the ellipsis.

</details>

<details>
<summary>Hint 2</summary>

By default a flex item that does not scroll will not get narrower than its content. <code>min-width</code> controls that.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

A flex item has <code>min-width: auto</code>, which for an item that does not scroll means "no narrower than my content". The ellipsis rule was right and never got the chance to act, because its parent grew instead. Then ask how a sighted user reads the rest of the name: a title attribute does not work by touch or keyboard.

</details>

Related: [flex: min-width: 0 Saves Dashboards](/flex-min-width-zero/).
