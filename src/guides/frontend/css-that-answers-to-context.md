---
title: "CSS that answers to its surroundings"
description: "Container queries for the space a part gets, :has for what it contains, and @scope for where its styles stop, with the trap in each."
order: 102
checked: 2026-12-30
sources:
  - name: "MDN, container-type"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/container-type
  - name: "MDN, :has()"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/:has
  - name: "MDN, @scope"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/@scope
related: [frontend/cascade-specificity-and-layers, frontend/grid-layouts-that-break, frontend/deciding-browser-support]
---

## In brief

A media query asks about the window. A part of a page usually cares about something closer: how wide its own slot is, whether it holds an image, where its content ends. CSS can now ask all three.

## How it works

### Ask the container, not the window

```html
<style>
  .slot { container-type: inline-size; }
  .card { display: block; }
  @container (min-width: 400px) {
    .card { display: flex; }
  }
</style>
<div class="slot" style="width: 300px"><div class="card" id="narrow">a</div></div>
<div class="slot" style="width: 500px"><div class="card" id="wide">b</div></div>
<script type="module">
  console.log(getComputedStyle(narrow).display, getComputedStyle(wide).display);
</script>
```

It prints `block flex`. A container query styles what is inside the container, never the container it measures.

### A container stops measuring its content

`container-type: inline-size` lets the browser size the box without looking at its children. Where the box would have taken its width from them, it collapses.

```html
<style>
  .row { display: flex; }
  .item { container-type: inline-size; padding: 0; }
</style>
<div class="row"><div class="item" id="item">A label that had a width a moment ago</div></div>
<script type="module">
  console.log(item.getBoundingClientRect().width);
</script>
```

It prints `0`. Give the container a width: a flex basis, a grid track, or an explicit size.

### Ask what is inside

```html
<style>
  .card { border-left: 0 solid; }
  .card:has(> img) { border-left-width: 4px; }
</style>
<div class="card" id="plain"><p>text</p></div>
<div class="card" id="pictured"><img alt="" src="data:,"><p>text</p></div>
<script type="module">
  console.log(getComputedStyle(plain).borderLeftWidth, getComputedStyle(pictured).borderLeftWidth);
</script>
```

It prints `0px 4px`. `:has()` also reacts to state, such as `form:has(:invalid)`. One `:has()` cannot sit inside another. A browser that does not know a selector drops the whole rule, so do not put a new selector in a list with old ones that must keep working.

### Say where styles stop

```html
<style>
  @scope (.note) to (.quoted) {
    em { color: rgb(0, 128, 0); }
  }
</style>
<div class="note"><em id="own">mine</em><div class="quoted"><em id="theirs">theirs</em></div></div>
<script type="module">
  console.log(getComputedStyle(own).color, getComputedStyle(theirs).color);
</script>
```

It prints `rgb(0, 128, 0) rgb(0, 0, 0)`. `@scope` reached all the major engines in March 2026, so older browsers skip the whole block.

## Where it breaks in production

- `container-type` is added to a shrink to fit box, which becomes zero wide.
- A query expects to restyle the container it measures, and nothing happens.
- A broad `:has()` on `body` makes the browser recheck it after many DOM changes.
- A new selector shares a rule with old ones, and older browsers lose the styles they had.
- A limit in `@scope` is expected to stop inherited colour. It only stops selectors.

## Trade-offs

- Container queries make a part reusable and need a wrapper that has its own size.
- `:has()` removes script that toggled classes. Anchor it close to what changes: `.card:has(> img)`, not `body:has(img)`.
- `@scope` or a class naming rule: the first is enforced by the browser, the second works everywhere.

## Interview questions

### A card must lay out differently in the sidebar and in the main column. How? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Make each slot an inline size container and use a container query on the card. The card then depends on its space, not the window.

**Follow-ups**

- What has to be true of the container's width?
- What would you do before container queries?

**Red flags**

- Media queries with numbers guessed from the sidebar width.

</details>

### You added container-type and an element disappeared. Why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Containment means its width no longer comes from its content. In a place where it shrinks to fit, that leaves zero. Give it a width.

**Follow-ups**

- Why does the browser need this rule?
- What is the difference between size and inline-size?

**Red flags**

- Adding overflow hidden until it looks right.

</details>

### When is :has the wrong tool? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** When the state is already known to the code and a class says it more cheaply, or when the anchor is so broad that every DOM change forces rechecking. Also where an older browser must still work.

**Follow-ups**

- How would you measure the cost?
- How do you write a fallback?

**Red flags**

- Claiming it is always slow.

</details>

## Practise

**Exercise.** Three items share a row. Predict their widths after `container-type` is added. Save as `row.html`, open it and read the console.

```html
<style>
  body { margin: 0; }
  .row { display: flex; width: 600px; }
  .row > div { container-type: inline-size; }
</style>
<div class="row"><div>Orders</div><div>Returns</div><div>Credit</div></div>
<script type="module">
  console.log([...document.querySelectorAll('.row > div')].map((el) => el.getBoundingClientRect().width).join(' '));
</script>
```

**Expected result.** It prints `0 0 0`. Add `flex: 1` to the items and it prints `200 200 200`.
