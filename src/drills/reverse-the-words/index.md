---
title: "Reverse the words in a sentence"
description: "Reverse word order, keep punctuation with its word and tidy the extra spaces."
level: junior
topic: strings
minutes: 8
order: 24
---

## The task

Write `reverseWords(text)` that returns the words in reverse order, separated by single spaces, with no space at either end. A word is any run of characters that are not white space.

{% practice 'drills/reverse-the-words/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Trim before splitting, or you get empty words.

</details>

<details>
<summary>Hint 2</summary>

Split on a run of white space, not on one space.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The follow up is usually to do it without `reverse` and `split`, scanning from the end and collecting words. Ask whether spacing must be preserved, which changes the answer. Some languages do not put spaces between words, and then `Intl.Segmenter` is the tool.

</details>
