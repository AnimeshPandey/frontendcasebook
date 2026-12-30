---
title: "A title in the true middle"
description: "Centre a toolbar title on the bar although the buttons on each side are different widths."
level: mid
topic: page
minutes: 15
order: 117
screen: true
answerFile: answer.css
---

## The task

The title is centred in the space left over, so it sits off centre when the two sides differ in width. Centre it on the bar itself. A long title must end in an ellipsis without squeezing the buttons or covering them.

{% practice 'drills/a-title-in-the-true-middle/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

If the two outer tracks are always equal, the middle one is in the middle.

</details>

<details>
<summary>Hint 2</summary>

The middle track must be able to shrink below its content before an ellipsis can appear.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

With <code>1fr</code> on both sides the spare room is shared equally, so the middle track is centred whatever the buttons say. The <code>overflow: hidden</code> that draws the ellipsis also removes the title’s minimum, so a long title can give way. When one side grows past its share the title moves off centre, which is the right trade: buttons must stay usable.

</details>

Related: [flex: min-width: 0 Saves Dashboards](/flex-min-width-zero/).
