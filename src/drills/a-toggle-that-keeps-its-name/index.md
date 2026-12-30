---
title: "Make a mute button that says whether it is on"
description: "A button that a keyboard cannot reach and that never says it has two states."
level: junior
topic: accessibility
minutes: 15
order: 107
screen: true
---

## The task

The player has a Mute control made from a <code>div</code>. It cannot be reached with Tab, and nothing tells a screen reader that it is a button or that it has an on and off state. Write <code>mount(root)</code> so that it renders one <code>button</code> called <code>Mute</code>, with <code>aria-pressed</code> set to <code>false</code> at first and <code>true</code> while the sound is off. Its name must not change.

{% practice 'drills/a-toggle-that-keeps-its-name/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

A <code>button</code> element is focusable and works with Enter and Space without extra code.

</details>

<details>
<summary>Hint 2</summary>

<code>aria-pressed</code> holds the state. It is a string, <code>"true"</code> or <code>"false"</code>.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

There are two good patterns. Keep the name and change <code>aria-pressed</code>, as here, or change the name between Mute and Unmute and leave <code>aria-pressed</code> off. Do not do both: a person would hear "Unmute, pressed" and have to guess what is on. The attribute alone changes nothing on screen, so this page styles the pressed state as well.

</details>

Related: [The Show Password Button That Sent the Form](/button-submits-the-form/).
