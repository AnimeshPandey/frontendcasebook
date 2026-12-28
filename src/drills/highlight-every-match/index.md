---
title: "Highlight every match on a page"
description: "Mark search matches inside text without breaking elements, listeners or earlier marks."
level: staff
topic: page
minutes: 35
order: 58
screen: true
---

## The task

Write `highlight(root, query)`: wrap every occurrence of `query` in the text under `root` in a `mark` element, ignoring case, and return how many. Do not touch markup: elements, attributes and listeners must survive. Skip `script`, `style`, `textarea` and anything inside SVG. A new call first removes the old marks. An empty query only removes them. A match split across two elements need not be found.

{% practice 'drills/highlight-every-match/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Never edit `innerHTML`. Work on text nodes, which a `TreeWalker` lists.

</details>

<details>
<summary>Hint 2</summary>

Collect the text nodes first, then replace them. `normalize()` joins the pieces again after unwrapping.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Replacing `innerHTML` destroys listeners, can match inside tags and turns text into markup. The CSS Custom Highlight API can colour ranges without changing the DOM at all, which is worth naming. Matches across elements need one long string and a map back to nodes.

</details>
