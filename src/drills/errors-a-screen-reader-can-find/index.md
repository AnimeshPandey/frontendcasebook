---
title: "Tie each form error to its field"
description: "Error messages that are read with the field they belong to."
level: mid
topic: accessibility
minutes: 25
order: 110
screen: true
---

## The task

The sign up form shows its errors as text beside each field. On a screen reader, moving to a wrong field reads nothing about what is wrong. Fix <code>mount(root)</code>. After a submit, each wrong field has <code>aria-invalid="true"</code> and an <code>aria-describedby</code> that points at its own message, focus goes to the first wrong field, and a fixed field loses the mark and the message. Keep the two messages: an email needs an <code>@</code> and a password needs 8 characters. The page calls <code>mount</code> more than once, so ids must be unique.

{% practice 'drills/errors-a-screen-reader-can-find/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

<code>aria-describedby</code> takes the id of the element that holds the message.

</details>

<details>
<summary>Hint 2</summary>

<code>aria-invalid="true"</code> says the value is wrong. Take it away once the value is right.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

A message next to a field is only next to it on screen. The attribute makes the link that software can follow. Moving focus to the first wrong field usually lets a screen reader read its label, its state and its message together. For a long form, a summary at the top that links to each field helps too.

</details>

Related: [aria-live for Form Errors](/aria-live-polite-errors/).
