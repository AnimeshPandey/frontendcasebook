---
title: "Fix a comment that runs what people type"
description: "Replace markup built from strings with elements and text."
level: mid
topic: security
minutes: 15
order: 83
screen: true
---

## The task

`render(root, comment)` shows a comment with `author`, `text` and an optional `website`. It builds markup from those strings, so a comment can run code. Fix it. Show `author` and `text` as written, in the same elements, and make the author a link only when `website` is an `http` or `https` address.

{% practice 'drills/show-a-comment-as-text/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

`textContent` never makes elements. Build the elements yourself and put the strings in as text.

</details>

<details>
<summary>Hint 2</summary>

A link address is code too. Check its protocol before you set `href`.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Escaping by hand has to be right in every place a string lands: text, attribute and address each have their own rules. Building elements avoids the first two, and a protocol check covers the third. `rel="ugc"` tells search engines that a user added the link.

</details>
