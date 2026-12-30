---
title: "Sort a table and say which way"
description: "Column headers that sort by a button and tell a screen reader the order."
level: mid
topic: accessibility
minutes: 25
order: 111
screen: true
---

## The task

A product table sorts when you click a header. It cannot be done from a keyboard, nothing says which column is sorted, and 100 comes before 9. Fix <code>mount(root, rows)</code>, where each row is a name and a price as a number. Put a button in each header, called <code>Name</code> and <code>Price</code>. Pressing one sorts ascending, pressing it again sorts descending, and only the sorted <code>th</code> carries <code>aria-sort</code>.

{% practice 'drills/a-header-that-says-how-it-sorts/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

A header cell is not a control. Put a button in it.

</details>

<details>
<summary>Hint 2</summary>

<code>aria-sort</code> goes on the <code>th</code>, on one column at a time.

</details>

<details>
<summary>Hint 3</summary>

Compare numbers by subtracting them.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The button gives focus and keyboard use for free, and the cell keeps its job as a header. <code>aria-sort</code> tells software which column is sorted. Some screen readers say nothing at the moment you press the button, so try yours and consider a short status message. The page draws a small triangle too, so the order shows without relying on colour.

</details>

Related: [The Price List Where 100 Comes Before 25](/numbers-sorted-as-text/).
