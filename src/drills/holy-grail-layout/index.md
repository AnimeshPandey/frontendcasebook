---
title: "The holy grail layout"
description: "Header, footer and three columns that stack in a narrow space, with grid and no floats."
level: mid
topic: page
minutes: 25
order: 65
screen: true
answerFile: answer.css
---

## The task

The page has `.page`, inside a `.frame` you may also style, holding `header`, `nav`, `main`, `aside` and `footer`. Write the CSS. Header and footer span the full width. In between, `nav` and `aside` are 150px wide and `main` takes the rest, with no gaps. The footer sits at the bottom even when content is short (`.page` is at least 400px tall). When `.page` is narrower than 500px, everything stacks in one column in source order. Respond to the width of `.page`, not of the window.

{% practice 'drills/holy-grail-layout/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Grid template areas read like a picture of the layout.

</details>

<details>
<summary>Hint 2</summary>

Make a wrapper a container with `container-type: inline-size`, then use `@container`. An element cannot query itself.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Keep the source order the same as the visual order, so that reading and tab order match. `minmax(0, 1fr)` stops long content from forcing the middle column wider. Subgrid and container units are worth naming if the columns must line up with other rows.

</details>
