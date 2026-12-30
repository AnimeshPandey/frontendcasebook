---
title: "Build a show and hide section that says which it is"
description: "Two sections that open and close, each telling a screen reader its state."
level: junior
topic: accessibility
minutes: 20
order: 108
screen: true
---

## The task

A help page has sections that open when you click their heading. A keyboard cannot reach them and a screen reader cannot tell open from closed. Write <code>mount(root, title, text)</code>, which adds one section: a heading that holds a button, and a panel that starts closed. The button shows and hides the panel, carries <code>aria-expanded</code>, and names the panel with <code>aria-controls</code>. The page calls <code>mount</code> more than once, so each panel needs its own id.

{% practice 'drills/a-disclosure-that-says-its-state/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Put the button inside the heading, so the heading stays a heading.

</details>

<details>
<summary>Hint 2</summary>

<code>aria-expanded</code> goes on the button. <code>aria-controls</code> takes the id of the panel.

</details>

<details>
<summary>Hint 3</summary>

The <code>hidden</code> attribute hides the panel from sight and from screen readers together.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

HTML has <code>details</code> and <code>summary</code>, which open and close without any script, and that is often the first thing to reach for. This exercise builds it by hand so that you know what the states mean when you need your own. Ids must be unique in the page, which is why a component that appears twice needs a counter or a generated id.

</details>

Related: [Progressive Disclosure vs Hamburger Hell](/progressive-disclosure-overload/).
