---
title: "A comment thread with replies"
description: "Render a tree of comments, add replies where they belong and keep typed text safe."
level: mid
topic: components
minutes: 30
order: 68
screen: true
---

## The task

Write `mount(root, comments)` where a comment is `{ author, text, replies }`. Show them as nested lists. At the top: a textbox `Add a comment` and a button `Comment`. Each comment has a button `Reply to <author>` that opens one form under it with a textbox `Reply to <author>` and a button `Post reply`. New entries have the author `You`, go at the end of their list, and the reply form closes after posting. Blank text is ignored. Do not change the data passed in.

{% practice 'drills/comments-with-replies/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Write one function that renders a comment and calls itself for replies.

</details>

<details>
<summary>Hint 2</summary>

Add only the new item to the page. Redrawing the whole tree loses what is typed elsewhere.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Ask where the data lives. Here the page is the state, which is fine for an exercise. In a real app keep a normalised map of comments by id with child lists, post to the server, show the item at once and roll back on failure.

</details>
