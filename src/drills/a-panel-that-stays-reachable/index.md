---
title: "A panel that stays reachable"
description: "Centre a panel when it fits and keep its top reachable when it does not."
level: mid
topic: page
minutes: 15
order: 99
screen: true
answerFile: answer.css
---

## The task

The dialog is centred with flexbox and looks right with two lines of text. With a long one, its heading disappears above the box and no amount of scrolling brings it back. Keep short panels in the middle, and make all of a tall one reachable.

{% practice 'drills/a-panel-that-stays-reachable/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

With <code>align-items: center</code>, extra height is shared between above and below, and scrolling cannot go above the start.

</details>

<details>
<summary>Hint 2</summary>

An <code>auto</code> margin takes up free space, and becomes zero when there is none.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Centring by alignment keeps the centre fixed, so a tall item overflows both ways. Auto margins only distribute space that exists. The <code>safe</code> keyword, as in <code>align-items: safe center</code>, asks for the same thing; check support in the browsers you target. A real dialog should be a <code>dialog</code> element, which brings focus handling with it.

</details>

Related: [The Page That Moved Behind the Dialog](/modal-scrolls-page-behind/).
