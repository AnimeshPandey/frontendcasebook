---
title: "Shadow DOM: what stays inside and what crosses"
description: "A shadow root keeps page selectors and queries out, lets inherited styles in, retargets events and breaks the link between a form and the fields inside."
order: 58
checked: 2026-12-29
sources:
  - name: "MDN, Using shadow DOM"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM
  - name: "MDN, ::part()"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/::part
  - name: "MDN, Event: composed"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Event/composed
  - name: "MDN, Element: attachShadow()"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Element/attachShadow
  - name: "MDN, ElementInternals"
    url: https://developer.mozilla.org/en-US/docs/Web/API/ElementInternals
  - name: "Playwright, Locators"
    url: https://playwright.dev/docs/locators
cases: [shadow-dom-encapsulation]
book: [69-web-components-and-shadow-dom]
related: [frontend/forms-that-help, frontend/design-handoff-and-tokens]
---

## In brief

A shadow root is a tree of its own attached to an element. It protects a component from the page around it, and the same edge gets in the way of forms, labels, tests and themes.

## How it works

### Styles

Page rules do not match elements inside. Inherited values, such as colour and font, still come down from the host element, and so do CSS custom properties, which is the usual way to theme. An element with a `part` attribute can be styled from outside with `::part()`.

### Queries and events

`document.querySelector` does not look inside. A listener outside sees the host as the target of an event from within. Many events the browser fires, such as `click`, `input` and `keydown`, cross the edge. Some do not, such as `change`. An event you create needs `composed: true` to cross, and also `bubbles: true` to bubble up to the document.

### Forms and labels

A button inside a shadow root does not submit a form outside it, and a `label` in the page cannot point at a field inside. A custom element that declares `formAssociated` and uses `ElementInternals` can give the form a value.

### Open and closed

With `mode: "closed"` the element's `shadowRoot` is `null`. Code that kept the value returned by `attachShadow` still has access, so do not rely on it to keep secrets.

## Where it breaks in production

- A global reset or theme has no effect inside a component and it looks foreign.
- Click tracking records the host element and not the button that was pressed.
- A form is submitted without the value typed into a custom field.
- A field has a visible label that is not connected to it, so it has no accessible name.
- A test or script built on `document.querySelector` finds nothing. Playwright locators look inside open shadow roots, XPath does not.

## Trade-offs

- Isolation protects a widget dropped into pages you do not know. Inside one app, scoped class names give most of that with none of the edges.
- Every `part` and custom property you expose is an interface you have to keep.
- Server rendering needs declarative shadow DOM, `<template shadowrootmode>`, or the content arrives only when script runs.

## Interview questions

### Why does your page stylesheet not style the button inside a web component? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** The button is in a shadow tree, and page selectors do not match across that edge. Use the custom properties or parts the component offers.

**Follow-ups**

- Which styles do get in?
- What if it offers no hook?

**Red flags**

- Adding more specificity
- Using !important

</details>

### A click listener on `document` reports the wrong element for clicks in a component. Why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** The event is retargeted: outside the shadow tree the target is the host. With an open root, `event.composedPath()` lists the real path.

**Follow-ups**

- And with a closed root?
- Will your own custom event reach the document?

**Red flags**

- Calling it a browser bug
- Reaching in with shadowRoot from tracking code

</details>

### You are building a custom input for a design system. What must it get right? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Form participation through `ElementInternals`, a name and label that work with assistive technology, keyboard and focus behaviour, validation, a documented set of parts and properties, and server rendering. A native input in the page is the baseline to match.

**Follow-ups**

- How do you label it?
- How do you test it?

**Red flags**

- A div with a click handler
- No answer for form reset or validation

</details>

## Practise

**Exercise.** A card and a field, checked in two browsers. Predict each value first. It needs `npm i playwright` and `npx playwright install chromium firefox`. Save as `shadow.cjs` and run `node shadow.cjs`.

```js
const { chromium, firefox } = require('playwright');

const html = `<style>body { color: rgb(0, 128, 0) } p { font-style: italic }</style>
<form id="f"><my-field name="nick"></my-field><my-card></my-card></form>`;

(async () => {
  for (const type of [chromium, firefox]) {
    const browser = await type.launch();
    const page = await browser.newPage();
    await page.setContent(html);
    console.log(type.name(), await page.evaluate(() => {
      const out = {};
      customElements.define('my-card', class extends HTMLElement {
        constructor() {
          super();
          this.attachShadow({ mode: 'open' }).innerHTML = '<p>inside</p><button>Save</button>';
        }
      });
      customElements.define('my-field', class extends HTMLElement {
        static formAssociated = true;
        constructor() {
          super();
          this.attachInternals().setFormValue('ada');
        }
      });

      const card = document.querySelector('my-card');
      const style = getComputedStyle(card.shadowRoot.querySelector('p'));
      out.colour = style.color;
      out.fontStyle = style.fontStyle;
      out.paragraphsFoundFromOutside = document.querySelectorAll('p').length;

      const form = document.getElementById('f');
      form.addEventListener('submit', (e) => { e.preventDefault(); out.submitted = true; });
      out.submitted = false;
      document.addEventListener('click', (e) => { out.targetOutside = e.target.localName; });
      card.shadowRoot.querySelector('button').click();

      out.heard = false;
      document.addEventListener('saved', () => { out.heard = true; });
      card.shadowRoot.querySelector('button').dispatchEvent(new CustomEvent('saved', { bubbles: true }));

      out.formValue = new FormData(form).get('nick');

      // A label in the page cannot point at a field inside a shadow root.
      card.shadowRoot.innerHTML = '<input id="email">';
      document.body.insertAdjacentHTML('beforeend', '<label for="email">Email</label>');
      out.labelsOnInnerInput = card.shadowRoot.querySelector('input').labels.length;
      return out;
    }));
    await browser.close();
  }
})();
```

**Expected result.** In both browsers the colour is inherited and the italic rule does not apply. No paragraph is found from outside, the form is not submitted, the click target is `my-card`, the custom event is not heard, the form has the value `ada`, and the inner input has 0 labels.
