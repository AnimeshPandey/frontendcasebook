---
title: "Keep a hidden screen with Activity, and stop what still runs"
description: "React's Activity keeps a hidden tab's state and DOM. See what goes on running and submitting while it is hidden, and how to stop each."
order: 94
checked: 2026-12-30
sources:
  - name: "React, Activity"
    url: https://react.dev/reference/react/Activity
  - name: "React, React 19.2 release"
    url: https://react.dev/blog/2025/10/01/react-19-2
  - name: "HTML, the fieldset element"
    url: https://html.spec.whatwg.org/multipage/form-elements.html#the-fieldset-element
cases: [the-draft-lost-on-a-tab-switch, input-loses-focus-every-key]
related: [frontend/server-state-and-client-state]
---

## In brief

`{shown && <Panel />}` throws the panel away when it is hidden, with whatever the person typed. `<Activity mode={shown ? 'visible' : 'hidden'}>` keeps its state and its DOM, hides it with `display: none` and cleans up its Effects. Because the DOM stays, the DOM's own behaviour stays too: a video plays on, and fields still belong to their form.

Activity is in React 19.2 and later.

## How it works

The same panel was hidden both ways in a production build of React 19.3.1, in Chromium and Firefox, on 30 December 2026. It holds a text field, an empty required field, a playing video and one Effect. Both browsers gave the same result.

| While hidden | `shown && <Panel />` | `<Activity mode="hidden">` |
|---|---|---|
| Elements | removed | kept, `display: none` |
| Typed text when shown again | gone | still there |
| Effect cleanup | runs | runs, and the Effect runs again on show |
| New props | no render | renders |
| Video that was playing | stops | keeps playing |
| Fields in the surrounding form | not part of it | validated and submitted |

The last two rows are the surprises. An empty required field in a hidden panel blocked the whole form, and nobody could see which field was wrong. With the field filled, the hidden values were sent with everything else.

### Stop the video in a layout Effect

```jsx
const video = useRef(null);
useLayoutEffect(() => {
  const node = video.current;
  return () => node.pause();
}, []);
```

React runs this cleanup when the panel is hidden. The docs choose `useLayoutEffect` because the work belongs to the moment the panel stops being visible. This covers a panel that was visible first. One that starts hidden has run no Effects, so do not put `autoPlay` there: start playback from an Effect.

### Take hidden fields out of the form

```jsx
<fieldset disabled={!shown}>
  <Activity mode={shown ? 'visible' : 'hidden'}>
    <Panel />
  </Activity>
</fieldset>
```

A disabled `fieldset` disables the fields inside it, and disabled fields are neither validated nor submitted. In CSS, remove the fieldset's border and spacing if the design has none, and set `min-width: 0`, or long content can stretch it past its container. A submit button inside a disabled fieldset that comes first in the form is still the form's default button, so pressing Enter in a visible field then does nothing. Do this only when hidden really means "leave it out". For a form split into steps, you want every step sent, and then your own validation has to open the step with the error.

## Where it breaks in production

- **Sound from nowhere.** Audio, video and embedded frames carry on. Check every media element under an Activity. A frame has no `pause()`, so message its player or render the frame only while it is shown.
- **A submit button that does nothing.** The browser cannot focus a hidden invalid field to show its message.
- **Code that assumed mount and unmount.** An Effect now runs again each time the panel is shown. Anything it starts must survive being started twice.
- **Queries that find two.** A test or a script that looks for a button by its text can find the hidden one first.

## Trade-offs

Keeping a screen costs memory and rendering work for something nobody is looking at. It is worth it where losing state hurts, such as a half written reply or a long list's position. For a screen that is cheap to rebuild and has no input, unmounting is simpler. Neither Activity nor state kept higher up survives a reload. The URL or storage does.

## Interview questions

### A reply draft disappears when the user switches tabs and back. Why? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The tab is rendered with a condition, so hiding it unmounts it and its state goes. Keep the state in a parent, or keep the tab mounted with Activity.

**Follow-ups**

- Which survives a page reload?
- What does changing a `key` do to state?

**Red flags**

- Reaching for a global store without saying why the state was lost.

</details>

### You wrap tabs in Activity and QA reports sound after switching away. What happened? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The tab is hidden, not removed, so its media element still exists and plays. Pause it in the cleanup of a layout Effect, which React runs on hide.

**Follow-ups**

- What else keeps going because the DOM is kept?
- Why not rely on an ordinary Effect?

**Red flags**

- Saying a hidden component is unmounted.

</details>

### Would you keep every route of an app alive this way? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** No. Each kept route holds its DOM and data and renders when props or context change. Keep the few where losing state costs the person something, cap how many, and measure memory on a slow phone. Put what must survive a reload in the URL or storage.

**Follow-ups**

- How would you pick the cap?
- What breaks in end to end tests?

**Red flags**

- Treating kept screens as free.

</details>

## Practise

**Exercise.** Wrap one tab that has a form field and a video in Activity. Hide it while the video plays, then submit the form around it.

**Expected result.** You hear the video until you pause it in a layout Effect, and the hidden field appears in the submitted data until a disabled fieldset removes it.
