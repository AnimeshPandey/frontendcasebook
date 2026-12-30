---
title: "Ask before deleting"
description: "A confirm dialog that holds the page back and starts on the safe answer."
level: mid
topic: accessibility
minutes: 20
order: 109
screen: true
---

## The task

The account page asks before deleting, with a <code>div</code> that appears. A keyboard user can still reach everything behind it, and nothing says it is a dialog. Write <code>mount(root, onDelete)</code>: a <code>Delete account</code> button, and a modal <code>dialog</code> named <code>Delete account?</code> with <code>Delete</code> and <code>Cancel</code>. Put <code>autofocus</code> on Cancel. Delete closes the dialog and calls <code>onDelete</code> once. Cancel only closes it.

{% practice 'drills/a-dialog-that-asks-before-deleting/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

The <code>dialog</code> element has two methods that open it, <code>show</code> and <code>showModal</code>. Only one of them is modal.

</details>

<details>
<summary>Hint 2</summary>

<code>autofocus</code> on a control inside the dialog says where focus starts.

</details>

<details>
<summary>Hint 3</summary>

Name the dialog with <code>aria-labelledby</code> and the id of its heading.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

<code>showModal()</code> makes the rest of the page inert and closes on Escape, and when it closes it gives focus back to what had it before. These checks cannot test Escape or the return of focus, so try both in the preview with your keyboard. Focus starts on Cancel so that Enter pressed by habit deletes nothing.

</details>

Related: [Focus Traps That Don't Trap Keyboard Users](/focus-trap-modal/).
