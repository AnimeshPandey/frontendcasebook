---
title: "An image gallery you can drive by keyboard"
description: "Show one picture with previous, next and thumbnails, and keep names meaningful."
level: mid
topic: page
minutes: 25
order: 59
screen: true
---

## The task

Write `mount(root, images)` for `{ src, alt }` records: one large `img`, buttons `Previous` and `Next` that wrap round, one button per image whose text is `Show <alt>`, and a status saying `n of m`. The thumbnail of the shown image has `aria-current="true"`. Left and right arrow keys pressed anywhere in the gallery do the same as the buttons.

{% practice 'drills/image-gallery-with-keys/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

One function `show(index)` updates everything.

</details>

<details>
<summary>Hint 2</summary>

Wrap with `(index + count) % count`. Listen for `keydown` on the root.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Give the image its size so the page does not jump, and load the next one early. A carousel that moves by itself needs a pause control. Say where focus stays after a press: here it stays on the button, which lets people press again.

</details>
