---
title: "React: server rendering and hydration"
description: "The first browser render must match the server HTML. Where mismatches come from, how to fix them, and what server components change."
order: 47
checked: 2026-12-29
sources:
  - name: "React, hydrateRoot"
    url: https://react.dev/reference/react-dom/client/hydrateRoot
  - name: "React, useSyncExternalStore"
    url: https://react.dev/reference/react/useSyncExternalStore
  - name: "React, useId"
    url: https://react.dev/reference/react/useId
  - name: "React, Server Components"
    url: https://react.dev/reference/rsc/server-components
  - name: "React, use client"
    url: https://react.dev/reference/rsc/use-client
cases: [hydration-two-trees, server-components-boundary, partial-hydration-islands, suspense-boundary-granularity]
book: [31-react-concurrent-model]
related: [frontend/why-a-component-rendered, frontend/dates-and-time-zones]
---

## In brief

The server sends HTML so people see the page early. Hydration is React attaching to that HTML in the browser. It expects its first render to produce the same content. The server does not know the screen size, the time zone or what is in storage.

## How it works

### Mismatches

They come from anything that differs between the two renders: `window`, the current time, random values, locale formatting. They also come from invalid HTML, such as a `div` inside a `p`, which the browser rearranges before React sees it. React asks you to treat them as bugs. It does not promise to patch attributes that differ.

### Fixes

Render the same thing first, then update. `useSyncExternalStore` takes a third argument, the snapshot used on the server and during hydration. For ids that link a label to a field, use `useId`, which matches on both sides. `suppressHydrationWarning` works one level deep and is for a value such as a timestamp that must differ.

### Server components

A server component runs ahead of time, on a server or at build, and its code is not sent to the browser. It cannot use state or event handlers. A file marked `use client` starts the part that does, and props passed across that line must be serialisable.

## Where it breaks in production

- A layout reads `window.innerWidth` while rendering, and phones see the desktop layout flash.
- A date is formatted in the server's time zone and again in the reader's.
- A theme read from storage differs from the server default and the page flickers.
- A counter used for ids gives different numbers on the two sides.
- `use client` is put at the top of a layout, and everything that file imports ships to the browser. Content passed in as `children` stays on the server.

## Trade-offs

- Server rendering shows content sooner and adds work on the server. The page can look ready before it responds to taps.
- Server components cut client code and need a framework that supports them.
- Rendering a placeholder for browser only values is honest and causes a second render. Reserve its space so nothing jumps.

## Interview questions

### What is hydration? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** The browser already shows server made HTML. React renders the same tree and attaches event handlers to the existing nodes.

**Follow-ups**

- What can a person do before it finishes?
- How is it different from a client only app?

**Red flags**

- Saying React downloads the HTML again.

</details>

### A page warns about a mismatch only for some users. Where do you look? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Things that depend on the reader: time zone, locale, screen size, storage, extensions that change the DOM. Compare the server HTML with what the first client render makes.

**Follow-ups**

- How would you log these in production?
- When is suppressing the warning right?

**Red flags**

- Turning off server rendering for the whole app.

</details>

### Where would you draw the client boundary on a product page? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** As low as possible: the add to cart button, the gallery, the quantity control. Title, description and specifications stay on the server. Pass small serialisable data down.

**Follow-ups**

- Where do you fetch the price?
- How do you pass a server rendered block into a client component?

**Red flags**

- Marking the whole page as a client component to make an error go away.

</details>

## Practise

**Exercise.** Run the same page on a server and in a browser. It needs `npm i react react-dom jsdom` in a folder whose `package.json` has `"type": "module"`. Save as `hydrate.mjs` and run `node hydrate.mjs`.

```js
import { JSDOM } from 'jsdom';
const { createElement: h, useSyncExternalStore, act } = await import('react');
const { renderToString } = await import('react-dom/server');

// The server has no screen. The browser does.
const Wrong = () => h('p', null, typeof window === 'undefined' ? 'wide' : 'narrow');
const subscribe = () => () => {};
const Right = () =>
  h('p', null, useSyncExternalStore(subscribe, () => 'narrow', () => 'wide'));

const pages = [['reads window', Wrong], ['server snapshot', Right]].map(
  ([label, Page]) => [label, Page, renderToString(h(Page))]);

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
for (const [label, Page, html] of pages) {
  const dom = new JSDOM(`<div id="root">${html}</div>`);
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  const { hydrateRoot } = await import('react-dom/client');
  let errors = 0;
  const box = document.getElementById('root');
  await act(() => { hydrateRoot(box, h(Page), { onRecoverableError: () => errors++ }); });
  console.log(`${label}: server "${html}", after "${box.textContent}", recoverable errors ${errors}`);
}
```

**Expected result.** Both pages end up showing `narrow` after sending `wide`. The one that reads `window` reports 1 recoverable error. The one with a server snapshot reports 0.
