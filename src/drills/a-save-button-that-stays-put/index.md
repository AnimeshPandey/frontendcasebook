---
title: "Save once, say what happened, and keep focus"
description: "A Save button that ignores a second press without throwing focus away."
level: senior
topic: accessibility
minutes: 25
order: 112
screen: true
---

## The task

A Save button disables itself while saving. Focus drops away, nothing is announced, and after a failed save it stays dead. Fix <code>mount(root, save)</code>, where <code>save()</code> returns a promise. Run one save at a time. While it runs, keep the button focusable and mark it with <code>aria-disabled="true"</code>, and take the mark off afterwards. Report <code>Saving</code>, then <code>Saved</code> or <code>Not saved. Try again.</code> in an element with <code>role="status"</code> that is there from the start.

{% practice 'drills/a-save-button-that-stays-put/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

<code>aria-disabled="true"</code> announces the state but does not stop clicks. Your code has to.

</details>

<details>
<summary>Hint 2</summary>

The status element must be on the page before its text changes.

</details>

<details>
<summary>Hint 3</summary>

<code>finally</code> runs after success and after failure.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The <code>disabled</code> attribute takes the control out of reach, which can move a keyboard or screen reader user somewhere unexpected. With <code>aria-disabled</code> the button stays, so the guard in your code is what prevents the second save, and your styles have to show the state. A guard in the page does not replace one on the server.

</details>

Related: [The Button Still Sending](/back-button-shows-sending/).
