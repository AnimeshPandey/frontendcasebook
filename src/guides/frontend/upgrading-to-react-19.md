---
title: "Move from React 18 to 19: what breaks, run on both"
description: "Each React 19 breaking change run on 18.3.1 and 19.3.1, with what the code did, what to write instead and which failures make no noise."
order: 93
checked: 2026-12-30
sources:
  - name: "React, React 19 upgrade guide"
    url: https://react.dev/blog/2024/04/25/react-19-upgrade-guide
  - name: "React, createRoot"
    url: https://react.dev/reference/react-dom/client/createRoot
  - name: "React, act"
    url: https://react.dev/reference/react/act
cases: [error-boundary-recovery, ref-imperative-escape]
related: [frontend/dependencies-you-did-not-write]
---

## In brief

Some removed APIs fail at once and are easy to find. The expensive ones are quiet: a default that stops applying, a context that reads `undefined`, an error that no longer reaches the code that called render. Move to 18.3 first, which warns about much of this, run the codemods, then search for the quiet ones by hand.

## How it works

One script ran the same calls on React 18.3.1 and 19.3.1 in Node with jsdom, in development and production builds, on 30 December 2026.

| What the code does | 18.3.1 | 19.3.1 | Write instead |
|---|---|---|---|
| `defaultProps` on a function, element made by JSX | applies | ignored | a default parameter |
| `propTypes`, wrong type, development | warns | silent | types, or your own check |
| `ref="input"` | works | error | `useRef` or a ref callback |
| `contextTypes` and `getChildContext` | child reads `bar` | child reads `undefined` | `createContext` |
| `ReactDOM.render`, `hydrate` | functions | `undefined` | `createRoot`, `hydrateRoot` |
| `unmountComponentAtNode` | a function | `undefined` | `root.unmount()` |
| `findDOMNode`, `createFactory` | functions | `undefined` | a ref, and JSX |
| `Simulate`, `renderIntoDocument` from `react-dom/test-utils` | exist | `undefined` | Testing Library |
| `act` from `react-dom/test-utils` | warns in development, throws in production | warns in development, throws in production | `act` from `react`, in development builds |
| `element.ref` | the ref | the ref, warns in development | `element.props.ref` |
| `inert=""` | inert | not inert, warns in development | `inert={true}` |
| `flag={true} n={false}` on a custom element | `flag="true" n="false"` | `flag=""`, no `n` | read presence, or pass strings |
| `href="javascript:..."` | kept | replaced by code that throws on click | a button with `onClick` |

The `inert` row deserves a search of its own. On 18, `inert=""` was the way to switch it on, because `inert={true}` rendered nothing. On 19 it is the other way round, so a background that was blocked behind a dialog can be clicked and focused again.

### `defaultProps` depends on how the element was made

```js
const React = require('react');
const { jsx } = require('react/jsx-runtime');
const { renderToStaticMarkup } = require('react-dom/server');

function Heading({ text }) {
  return React.createElement('h1', null, text);
}
Heading.defaultProps = { text: 'Hello' };

console.log(renderToStaticMarkup(React.createElement(Heading)));
console.log(renderToStaticMarkup(jsx(Heading, {})));
```

On 18.3.1 both lines print `<h1>Hello</h1>`. On 19.3.1 the first still does, and the second prints `<h1></h1>`. `jsx` is what the current JSX transform calls. So a test written with `createElement` can pass while the same component, used in JSX, renders nothing. Search for `defaultProps` and do not trust a green test here.

### A ref callback may now return a cleanup

```js
ref: (node) => {
  calls.push(node ? node.tagName : 'null');
  return () => calls.push('cleanup');
}
```

After a mount and an unmount, `calls` holds `INPUT, null` on 18.3.1 and `INPUT, cleanup` on 19.3.1. A callback that returns nothing is still called with `null` on both. Code that returned a function by accident now has it run.

The types follow. With `@types/react` 19, this stops compiling, because the arrow returns the node:

```tsx
<input ref={(el) => (node = el)} />
```

Braces fix it: `ref={(el) => { node = el; }}`. A second change also stops compiling: `useRef<HTMLInputElement>()` now needs an argument, such as `useRef<HTMLInputElement>(null)`.

### Errors during render are not thrown back

A component that throws, with no error boundary, was rendered inside `flushSync` in a `try` block. On 18.3.1 the `catch` ran. On 19.3.1 it did not, and the error went to `window.reportError` once. `reportError` still fires the global `error` event, so a tracker that listens there still hears it. A boundary's caught errors go to `console.error`. Setting `onUncaughtError` replaces the default, so your function must deliver the error itself.

```js
const root = createRoot(container, {
  onUncaughtError: (error, info) => report(error, info.componentStack),
  onCaughtError: (error, info) => report(error, info.componentStack),
});
```

`report` stands for your error tracker. Set both, then throw on purpose in a test build and see the report arrive.

## Where it breaks in production

- **A dependency, not your code.** A library that uses a removed API fails inside `node_modules`, and one that reads `element.ref` logs a warning from there. Upgrade and test those first.
- **The old JSX transform.** React 19 asks for the current one, and warns when code was built with the old one.
- **Error tracking that goes quiet.** A tracker that relied on a `try` around render no longer hears those errors.
- **Legacy context in one screen.** It renders without failing and shows empty values. Search for `contextTypes`.

## Trade-offs

Codemods change many files quickly and can miss what is put together at run time, such as props spread from an object. Upgrading in one pull request keeps one React in the app. Running both behind a boundary is possible for separate roots, but two copies cost bytes. For most apps, clear the warnings on 18.3, then switch once.

## Interview questions

### After a React 19 upgrade a heading is blank, and its unit test passes. Why? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The component relied on `defaultProps`. JSX goes through the new transform, which ignores them on functions, and a test that builds the element with `createElement` still applies them. Use a default parameter and write the test in JSX.

**Follow-ups**

- What about class components?
- How would you find the others?

**Red flags**

- Trusting the passing test.

</details>

### Error reports fell by half the week of the upgrade. What do you check? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** How the tracker heard them. A global `error` handler still gets uncaught ones, through `window.reportError`. A `try` and `catch` around render no longer does, and caught ones go to `console.error`. Set `onUncaughtError` and `onCaughtError` on the root, throw on purpose in staging and watch it arrive. If nothing explains the drop, look for a screen that stopped running at all.

**Follow-ups**

- What did a boundary hide from the tracker before?
- What does `hydrateRoot` accept?

**Red flags**

- Calling the drop a quality win without testing the pipeline.

</details>

### Plan the upgrade for an app with 300 components and two old libraries. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** List what the libraries use and whether newer versions exist, since they decide the date. Move to 18.3 and record every warning. Run the codemods in their own commits. Search by hand for `defaultProps`, `contextTypes`, `inert`, `javascript:` and ref callbacks that return values. Add the root error callbacks, ship behind a percentage rollout and keep the old build ready.

**Follow-ups**

- A library has no release for 19. What now?
- What would stop the rollout?

**Red flags**

- One large change with no way back.

</details>

## Practise

**Exercise.** Run your app on 18.3 and collect every React warning from your end to end tests. Then search the code for `defaultProps`, `contextTypes`, `inert` and `ref={(`.

**Expected result.** A list of places, each marked as fixed by a codemod, fixed by hand or waiting on a dependency.
