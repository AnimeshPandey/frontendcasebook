---
title: "React: why did this component render"
description: "State above, a new prop value or a context change. What memo really stops, what keys reset, and where the React Compiler fits."
order: 46
checked: 2026-12-29
sources:
  - name: "React, Render and commit"
    url: https://react.dev/learn/render-and-commit
  - name: "React, memo"
    url: https://react.dev/reference/react/memo
  - name: "React, Preserving and resetting state"
    url: https://react.dev/learn/preserving-and-resetting-state
  - name: "React Compiler"
    url: https://react.dev/learn/react-compiler/introduction
  - name: "React, useDeferredValue"
    url: https://react.dev/reference/react/useDeferredValue
cases: [context-rerender-storm, memo-when-it-lies, key-prop-identity, lifting-state-too-high]
book: [29-react-reconciliation-model, 30-react-keys-lists-effects]
related: [frontend/server-rendering-and-hydration, frontend/performance-round]
---

## In brief

A render is React calling your component to ask what the screen should be. It is not a DOM update. React changes only the DOM that differs. So first ask why the component ran, then whether that run was expensive.

## How it works

### The three causes

A component renders when its own state changes, when its parent renders, or when a context it reads changes. A parent rendering is enough, even if no prop changed. The main exception is elements handed in from above, such as `children`: when React gets the very same element as last time, it can skip it.

### What memo stops

`memo` skips the render when every prop is the same by `Object.is`. An object, array or function created during the parent's render is new each time. `memo` does not stop a render caused by state or by context. React describes it as an optimisation, not a guarantee.

### Position and key

React keeps state for the same component type at the same position. Change the `key` and it is a new component with fresh state.

### The compiler

React Compiler adds memoisation at build time, so much hand written `useMemo`, `useCallback` and `memo` is not needed. It relies on your components following the rules of React.

## Where it breaks in production

- A draft typed to one person appears in the box for the next, because the component stayed in place.
- Every row of a table renders on each keystroke, because the search text lives at the top.
- A context value built inline re-renders every consumer whenever its provider renders.
- `memo` is added and nothing changes, because one prop is an inline object.
- A component is declared inside another, so it is a new type each render and loses its state.

## Trade-offs

- Moving state down is usually simpler and faster than adding memo.
- Splitting a context reduces renders and adds providers to maintain.
- Measure with the React profiler before optimising. A cheap component rendering twice rarely matters.

## Interview questions

### Does a component re-render when its props do not change? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Yes, if its parent renders. Props staying equal only matters when the component is memoised.

**Follow-ups**

- Does the DOM change then?
- What does `children` passed from above do?

**Red flags**

- Saying React only renders when props change.

</details>

### You wrapped a list item in memo and it still renders. Name the causes. (mid)

<details>
<summary>Answer</summary>

**Strong answer.** A prop is a new object or function each time, the item reads a context that changed, it has its own state update, or its key changed so it is remounting.

**Follow-ups**

- How do you tell which?
- What does the compiler change here?

**Red flags**

- Wrapping more things in memo without looking.

</details>

### A dashboard feels slow when typing in a filter. How do you approach it? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Record it in the profiler, find what renders and how long it takes. Move the input state down, keep the heavy view memoised and give it a deferred copy of the value, virtualise long lists, and check again.

**Follow-ups**

- What does `useDeferredValue` change for the person typing?
- How would you keep it fast as the team adds widgets?

**Red flags**

- Starting with a state library change.

</details>

## Practise

**Exercise.** Predict the four counts for each change, then run it. It needs `npm i react react-dom jsdom` in a folder whose `package.json` has `"type": "module"`. Save as `renders.mjs` and run `node renders.mjs`.

```js
import { JSDOM } from 'jsdom';
const dom = new JSDOM('<div id="root"></div>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { createElement: h, createContext, useContext, useState, memo, act } = await import('react');
const { createRoot } = await import('react-dom/client');

const count = {};
const tick = (name) => (count[name] = (count[name] ?? 0) + 1);
const Theme = createContext('light');

const Plain = () => (tick('plain'), null);
const Memo = memo(() => (tick('memo'), null));
const MemoWithObject = memo(() => (tick('memoWithObject'), null));
const Reads = memo(() => (tick('memoReadsContext'), h('p', null, useContext(Theme))));

let bump, flip;
function App() {
  const [n, setN] = useState(0);
  const [theme, setTheme] = useState('light');
  bump = () => setN(n + 1);
  flip = () => setTheme('dark');
  return h(Theme.Provider, { value: theme },
    h(Plain), h(Memo), h(MemoWithObject, { style: { gap: 4 } }), h(Reads));
}

const root = createRoot(document.getElementById('root'));
await act(() => root.render(h(App)));
for (const [label, change] of [['unrelated state', () => bump()], ['context value', () => flip()]]) {
  for (const name in count) count[name] = 0;
  await act(change);
  console.log(label, JSON.stringify(count));
}
await act(() => root.unmount());
```

**Expected result.** For unrelated state: `plain` 1, `memo` 0, `memoWithObject` 1, `memoReadsContext` 0. For the context change, `memoReadsContext` is 1 as well.

Then the key. Save this as `keys.mjs` and run `node keys.mjs`.

```js
import { JSDOM } from 'jsdom';
const dom = new JSDOM('<div id="root"></div>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { createElement: h, useState, act } = await import('react');
const { createRoot } = await import('react-dom/client');

let type;
function Draft({ to }) {
  const [text, setText] = useState('');
  type = setText;
  return h('p', null, `to ${to}: ${text}`);
}

const box = document.getElementById('root');
const root = createRoot(box);
for (const keyed of [false, true]) {
  const show = (to) => root.render(h(Draft, { to, key: keyed ? to : 'same' }));
  await act(() => show('ada'));
  await act(() => type('see you at 5'));
  await act(() => show('grace'));
  console.log(keyed ? 'key by person:' : 'no key change:', box.textContent);
}
await act(() => root.unmount());
```

It prints `no key change: to grace: see you at 5`, then `key by person: to grace:` with an empty draft.
