---
title: "Design a component API: who owns the state and what callers can replace"
description: "Decide which state the caller controls, what they can replace and what the component keeps for itself, before many screens depend on the answer."
order: 74
checked: 2026-12-30
sources:
  - name: "React: sharing state between components"
    url: https://react.dev/learn/sharing-state-between-components
  - name: "React: the input element"
    url: https://react.dev/reference/react-dom/components/input
  - name: "React: useId"
    url: https://react.dev/reference/react/useId
  - name: "React 19, ref as a prop"
    url: https://react.dev/blog/2024/12/05/react-19
  - name: "Radix Primitives: composition"
    url: https://www.radix-ui.com/primitives/docs/guides/composition
cases: [controlled-uncontrolled-inputs, ref-imperative-escape, lifted-state-prop-drill, component-storybook-docs, design-system-major-version, the-photo-component-that-hid-every-picture]
book: [68-component-api-design]
related: [frontend/design-a-tabs-component, frontend/design-a-combobox, frontend/why-a-component-rendered]
---

## In brief

A shared component's props are a promise to every screen that uses it. Decide three things early: who owns each piece of state, what a caller may replace, and what the component guarantees whatever they pass.

## How it works

### Controlled and uncontrolled

A controlled component takes the value from its caller and reports requests to change it. An uncontrolled one keeps the value itself and reports what happened. Many components offer both, with `value` for the first and `defaultValue` for the second, as React's own inputs do.

The mode should not change while the component is mounted. React says so for inputs. A home made component can switch without any warning, which is worse.

### What a caller can replace

Props for every variation grow without end: `showIcon`, `iconRight`, `hideFooter`. Children and named parts scale better, because the caller writes the markup and the component supplies behaviour. Some libraries let a caller swap the element itself, as Radix does with `asChild`. The replacement must then pass every prop it receives, the `ref` included, down to its DOM node, or focus, keyboard handling and ARIA attributes are silently lost.

### What the component keeps

Some things should not be a caller's job: the ids that join a label to its field (`useId`), the keyboard pattern, and focus. From React 19 a function component receives `ref` as an ordinary prop, so callers can reach the element without a wrapper.

## Where it breaks in production

- A saved value arrives after the first render. A component that fixed its mode then, or copied `defaultValue` once, never shows it.
- A caller passes `value` without `onChange` and the field appears frozen.
- A replaced trigger drops the props it was given and stops working from the keyboard.
- Two booleans are both true and no layout was designed for that.
- A default changes in a patch release and dozens of screens change with it.

## Trade-offs

- Controlled state is predictable and easy to sync. Every caller then writes the same wiring.
- Composition handles cases you did not foresee. It also lets callers build combinations you cannot test.
- A narrow API is easy to change later. A wide one is hard to take back.

## Interview questions

### What is the difference between a controlled and an uncontrolled component? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** In a controlled component the caller holds the value and passes it in, so it changes only when the caller changes it. An uncontrolled component holds its own value, starting from a default, and tells the caller when it changes.

**Follow-ups**

- Which would you use for a search box that filters a list on the same page?
- What does `defaultValue` do after the first render?

**Red flags**

- Says controlled means it has an `onChange`.
- Keeps a copy of the prop in state and calls that controlled.

</details>

### A select works in the component explorer but ignores the saved value in the app. Why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** In the app the saved value arrives after the first render, and in the explorer it was there from the start. Either the component copies `defaultValue` once, so the later value is never read, or it decided on the first render that `undefined` means uncontrolled. React's own inputs do apply a late `value`, and warn about the switch. Pass an empty value while loading and keep it controlled, or do not mount the field until the data is there.

**Follow-ups**

- Would changing the `key` help?
- How would a test catch this?

**Red flags**

- Adds an effect that copies the prop into state.
- Blames the server.

</details>

### Design a menu component for a design system used by several teams. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Offer parts (trigger, list, item) and keep the behaviour inside: the keyboard pattern, focus on open and return on close, ids and dismissal. Make open state controllable and optional. Say what a custom trigger must pass down. Write the guarantees as tests, so a change that breaks one fails before release.

**Follow-ups**

- A team needs a menu item that is a link. How?
- What do you refuse to support?

**Red flags**

- Starts from styling props.
- Has no answer for keyboard users.

</details>

### Forty teams use a prop you now want to remove. How do you do it? (staff)

<details>
<summary>Answer</summary>

**Strong answer.** Find the call sites first. Ship the new API beside the old one, warn in development with the replacement named, and provide a codemod for the mechanical cases. Give a date, track the count of old usages, and remove it only in a major version once the count is what you can finish by hand.

**Follow-ups**

- A team will not upgrade. What then?
- How do you avoid doing this again?

**Red flags**

- Removes it in a minor release.
- Announces it in chat and waits.

</details>

## Practise

**Exercise.** Predict the four lines, above all the last one. Save as `controllable.mjs` and run `node controllable.mjs`.

```js
// The controlled or uncontrolled choice, with no framework.
function createControllable({ value, defaultValue, onChange }) {
  const controlled = value !== undefined; // decided once
  let own = defaultValue;
  let given = value;
  return {
    get: () => (controlled ? given : own),
    set(next) {
      if (!controlled) own = next;
      onChange?.(next);
    },
    // What happens when the parent renders again with a new prop.
    rerender(prop) {
      if (controlled) given = prop;
    },
  };
}

const asked = [];
const free = createControllable({ defaultValue: false, onChange: (v) => asked.push(v) });
free.set(true);
console.log('1.', free.get(), asked);

const held = createControllable({ value: false, onChange: (v) => asked.push(v) });
held.set(true);
console.log('2.', held.get(), 'asked for', asked.at(-1));
held.rerender(true);
console.log('3.', held.get());

// The parent's data has not arrived yet, so value is undefined on the first render.
const early = createControllable({ value: undefined, defaultValue: false });
early.set(true);
early.rerender(false);
console.log('4.', early.get());
```

**Expected result.** `1. true [ true ]`: the uncontrolled one changed itself and reported it. `2. false asked for true`: the controlled one only asked. `3. true` once the caller passed the new value. `4. true`: the caller's `false` was ignored, because `value` was `undefined` on the first render and the mode was fixed there.
