---
title: "A heading that clears the header"
description: "A link jumps to a section and the sticky header covers its title. Make the jump stop below the header."
level: mid
topic: page
minutes: 10
order: 100
screen: true
answerFile: answer.css
---

## The task

The help page has a header that stays at the top. A link to a section scrolls its heading to the top of the box, which is under the header. The checks do that jump for you. Make every section heading land just below it, without adding space to the page.

{% practice 'drills/a-heading-that-clears-the-header/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

The browser scrolls the heading to the top edge of the scrolling box. You can tell it where that edge should be.

</details>

<details>
<summary>Hint 2</summary>

<code>scroll-margin-top</code> goes on the heading. <code>scroll-padding-top</code> goes on the box that scrolls.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Both properties move the place a scroll stops and take no space in the layout. <code>scroll-padding-top</code> on the scroller covers every target in it, including ones you do not style one by one. <code>scroll-margin-top</code> suits one kind of target. On a whole page the scroller is the root element, so the padding goes on <code>html</code>. If the header height can change, keep it in one custom property and use it for the header's height and for the scroll offset. Use only one of the two scroll properties for that offset, because they add up.

</details>

Related: [The Sticky Header That Would Not Stick](/sticky-header-does-not-stick/).
