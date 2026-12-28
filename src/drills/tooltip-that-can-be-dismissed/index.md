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

Write `attach(button, text)`. It adds a tooltip element with role `tooltip` after the button, linked with `aria-describedby`, hidden at first. It shows on focus and on pointer enter, and hides on blur, on pointer leave after 100 ms, and on Escape. Moving the pointer onto the tooltip within that time keeps it open.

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

WCAG 1.4.13 asks that content shown on hover or focus can be dismissed, hovered and stays until then. Touch has no hover, so a tooltip must never hold the only copy of something needed. The popover attribute and anchor positioning can take over placement.

</details>
