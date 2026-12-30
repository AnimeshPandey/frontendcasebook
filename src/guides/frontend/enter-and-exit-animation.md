---
title: "Animating things that appear and disappear"
description: "Why a transition does not run from display none, what @starting-style and allow-discrete add, and where view transitions fit."
order: 103
checked: 2026-12-30
sources:
  - name: "MDN, @starting-style"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/@starting-style
  - name: "MDN, transition-behavior"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/transition-behavior
  - name: "MDN, overlay"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/overlay
  - name: "MDN, startViewTransition"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Document/startViewTransition
related: [frontend/fast-navigation-without-stale-pages, frontend/focus-and-keyboard, frontend/the-event-loop-and-rendering]
---

## In brief

A transition needs a value to start from. An element that was just created, or was `display: none`, has none, so it appears at once. Leaving is the mirror problem: the box is gone before anything can move.

## How it works

### Give it somewhere to start

```html
<style>
  #box { opacity: 1; transition: opacity 1s; }
  @starting-style { #box { opacity: 0; } }
</style>
<div id="box">hello</div>
<script type="module">
  await new Promise((r) => setTimeout(r, 100));
  const value = Number(getComputedStyle(box).opacity);
  console.log(value > 0 && value < 1);
</script>
```

It prints `true`: a tenth of a second in, the box is still fading. `@starting-style` applies to the first style update of an element, including when it comes out of `display: none`.

### Leaving needs display to wait

```html
<style>
  #box { opacity: 1; transition: opacity 1s, display 1s allow-discrete; }
  #box.gone { opacity: 0; display: none; }
</style>
<div id="box">hello</div>
<script type="module">
  box.getBoundingClientRect();
  box.classList.add('gone');
  await new Promise((r) => setTimeout(r, 100));
  console.log(getComputedStyle(box).display);
  await Promise.all(box.getAnimations().map((a) => a.finished));
  console.log(getComputedStyle(box).display);
</script>
```

In Chromium 159 it prints `block`, then `none`. Firefox 159 printed `none` twice: it did not hold `display`, so the element leaves at once there. That is safe as an enhancement, and not enough where the exit must be seen. `allow-discrete` lets a property with no in-between values take part in a transition. Most such properties switch halfway. `display` is special: when arriving it switches at the start, and when leaving at the end. For a dialog or popover, which live in the top layer, MDN lists `overlay` in the transition too, and marks it as not available everywhere.

### Ask the animations, not a timer

`element.getAnimations()` returns what is running, and each has a `finished` promise. A `setTimeout` with the same number as the CSS drifts the day someone edits one of them.

### A view transition compares before and after

```html
<p id="state">Saving</p>
<script type="module">
  const update = () => { state.textContent = 'Saved'; };
  if (document.startViewTransition) {
    await document.startViewTransition(update).updateCallbackDone;
  } else {
    update();
  }
  console.log(state.textContent);
</script>
```

The browser takes a picture, runs your update and animates between the two. It prints `Saved` either way, because the code works without the API. It has been in all the major engines since October 2025.

## Where it breaks in production

- A menu fades in on one path and snaps on another, because only one of them had an earlier style.
- An exit is cut off because the element was removed from the DOM at once.
- A closing dialog drops behind the page because nothing held it in the top layer.
- A hidden but still animating panel keeps catching clicks.
- Motion runs for people who asked for less of it.

## Trade-offs

- CSS transitions are interruptible and cheap, and cover opacity and transform well.
- The Web Animations API gives control from code, at the cost of code to maintain.
- View transitions suit a change of layout or page. The old view is a still picture, so anything moving in it freezes. The new view is live.
- Under `prefers-reduced-motion`, keep the state change and drop the movement.

## Interview questions

### Why does my fade in not run for a newly added element? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** There is no previous value to move from. Use @starting-style, or a keyframe animation that states its first frame.

**Follow-ups**

- What did people do before?
- Why did reading offsetHeight seem to help?

**Red flags**

- Adding a timeout with no reason given.

</details>

### How do you animate an item out of a list before removing it? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Change its state, wait for its animations to finish, then remove it. Handle a second click and a user who prefers reduced motion.

**Follow-ups**

- What happens to focus?
- What if the animation is cancelled?

**Red flags**

- Removing after a fixed delay copied from the CSS.

</details>

### When would you reach for a view transition? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** When the start and end layouts differ and writing the movement by hand is costly, such as reordering or changing page. As an enhancement, with the plain update as the fallback.

**Follow-ups**

- What does it cost on a large page?
- How do you name elements that should move?

**Red flags**

- Making the update depend on the API existing.

</details>

## Practise

**Exercise.** A toast is removed with a fade. Predict both lines. Save as `toast.html`, open it and read the console.

```html
<style>
  #toast { opacity: 1; transition: opacity 0.3s; }
  #toast.leaving { opacity: 0; }
</style>
<div id="toast">Saved</div>
<script type="module">
  const note = document.querySelector('#toast');
  note.getBoundingClientRect();
  note.classList.add('leaving');
  console.log(note.getAnimations().length);
  note.remove();
  console.log(document.body.contains(note));
</script>
```

**Expected result.** It prints `1`, then `false`: the fade had started and the element was taken away at once. Before removing, add `await Promise.all(note.getAnimations().map((a) => a.finished));` and the fade is seen.
