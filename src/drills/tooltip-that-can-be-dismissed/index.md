---
title: "A tooltip that keyboard users get too"
description: "Show a tooltip on hover and focus, describe the control and close it with Escape."
level: mid
topic: page
minutes: 25
order: 60
screen: true
---

## The task

Write `attach(button, text)`. It wraps the button in a `span` and adds a tooltip element with role `tooltip` after it inside the wrapper, listed in the button `aria-describedby` without removing what is there. Show and hide it with the `hidden` attribute; it starts hidden. It shows on focus and when the pointer enters the wrapper. It hides on blur, on Escape, and 100 ms after the pointer leaves the wrapper unless the button still has focus. Coming back within that time keeps it open.

{% practice 'drills/tooltip-that-can-be-dismissed/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Wrap the button and tooltip in one element and listen for pointer events on it.

</details>

<details>
<summary>Hint 2</summary>

Keep the hide timer id and clear it on enter.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

WCAG 1.4.13 asks that content shown on hover or focus can be dismissed and hovered, and stays until hover or focus leaves, it is dismissed, or it stops being true. Touch has no hover, so a tooltip must never hold the only copy of something needed. The popover attribute and anchor positioning can take over placement.

</details>
