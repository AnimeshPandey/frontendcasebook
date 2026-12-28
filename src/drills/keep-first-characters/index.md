---
title: "Remove repeated characters"
description: "Keep the first of each character, including emoji made of two code units."
level: junior
topic: strings
minutes: 8
order: 23
---

## The task

Write `unique(text)` that returns the text with every character kept only the first time it appears. Case matters. Treat each code point as one character, so an emoji such as `😀` stays whole.

{% practice 'drills/keep-first-characters/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

A `Set` keeps insertion order.

</details>

<details>
<summary>Hint 2</summary>

Spreading a string splits it by code point, not by code unit.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The one line answer is fine if you can say why it works. `split('')` cuts emoji in half. Even code points are not what a person sees as one character: a flag or a family emoji is several. `Intl.Segmenter` handles those.

</details>
