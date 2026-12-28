---
title: "Component round: design a tabs component"
description: "The senior round about one component: what the tabs API should promise, keyboard behaviour, activation, and a small tested reference."
order: 38
checked: 2026-12-28
sources:
  - name: "W3C ARIA APG, Tabs pattern"
    url: https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
  - name: "Playwright, locators"
    url: https://playwright.dev/docs/locators
cases: [focus-visible-not-outline-none, command-palette-keyboard]
book: [21-accessible-patterns, 14-selection-and-focus]
related: [frontend/the-frontend-design-round, frontend/testing-with-a-screen-reader]
---

## In brief

"Design tabs" sounds small. It is used to see whether you think about who owns the state, what the keyboard does, what a caller can get wrong, and how you would prove it works.

## How it works

### Agree the contract first

- Who decides which tab is selected: the component, or the caller through a value and a change event?
- Do panels stay in the page when hidden, or are they created on demand? A half filled form in a hidden panel is lost if the panel is destroyed.
- Is the selected tab part of the address, so that a reload or a shared link keeps it?
- Activation: does moving with the arrows show the panel at once, or does the reader press Enter? Prefer at once when panels are already there, and manual when showing one costs a request.

### What the keyboard does

The list of tabs is one stop in the Tab order. Left and Right move between tabs and wrap, Home and End jump, and Tab leaves the list. Keys pressed with Alt, Control or Command are left to the browser, so that going back still works. Each tab has `aria-selected` and `aria-controls`, and each panel points back with `aria-labelledby`.

### The reference

Markup stays in HTML and the function adds behaviour, so the labels exist before the script runs. Vertical tabs would use Up and Down and are left out.

```js
export function createTabs(root, { activation = 'automatic', onChange } = {}) {
  // Only this list: a panel may hold tabs of its own.
  const list = root.querySelector('[role="tablist"]');
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  let selected;

  // One tab at a time is reachable with the Tab key.
  const tabStop = (tab) => tabs.forEach((t) => { t.tabIndex = t === tab ? 0 : -1; });

  function select(tab, { notify = true } = {}) {
    selected = tab;
    tabStop(tab);
    for (const other of tabs) {
      const on = other === tab;
      other.setAttribute('aria-selected', String(on));
      root.ownerDocument.getElementById(other.getAttribute('aria-controls')).hidden = !on;
    }
    if (notify) onChange?.(tab.id);
  }

  list.addEventListener('click', (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (tab) select(tab);
  });

  list.addEventListener('keydown', (event) => {
    const at = tabs.indexOf(event.target);
    if (at === -1 || event.altKey || event.ctrlKey || event.metaKey) return;
    const next = {
      ArrowRight: (at + 1) % tabs.length,
      ArrowLeft: (at - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    tabStop(tabs[next]);
    tabs[next].focus();
    if (activation === 'automatic') select(tabs[next]);
  });

  // Coming back to the list lands on the selected tab.
  list.addEventListener('focusout', (event) => {
    if (!list.contains(event.relatedTarget)) tabStop(selected);
  });

  select(tabs.find((t) => t.getAttribute('aria-selected') === 'true') ?? tabs[0], { notify: false });
}
```

### Its tests

Save them as `tabs.js` and `tabs.spec.js`, next to a `package.json` containing `{"type": "module"}`, then run `npx playwright test tabs` in a project with `@playwright/test` installed.

```js
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const source = readFileSync('tabs.js', 'utf8');
const page_ = (activation) => `
<div id="root">
  <div role="tablist" aria-label="Order">
    <button type="button" role="tab" id="t1" aria-controls="p1">Items</button>
    <button type="button" role="tab" id="t2" aria-controls="p2">Delivery</button>
  </div>
  <div role="tabpanel" id="p1" aria-labelledby="t1" tabindex="0">Two items</div>
  <div role="tabpanel" id="p2" aria-labelledby="t2" tabindex="0">Arrives Friday</div>
</div>
<button type="button">After</button>
<script type="module">${source}
createTabs(document.getElementById('root'), { activation: '${activation}' });</script>`;

test('one tab stop, arrows move and select', async ({ page }) => {
  await page.setContent(page_('automatic'));
  await page.getByRole('tab', { name: 'Items' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Delivery' })).toBeFocused();
  await expect(page.getByRole('tabpanel')).toHaveText('Arrives Friday');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Items' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tabpanel')).toBeFocused();
});

test('manual activation waits for Enter', async ({ page }) => {
  await page.setContent(page_('manual'));
  await page.getByRole('tab', { name: 'Items' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tabpanel')).toHaveText('Two items');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('tabpanel')).toHaveText('Arrives Friday');
});

test('Tab leaves the list from a tab that is focused and not selected', async ({ page }) => {
  await page.setContent(page_('manual'));
  await page.getByRole('tab', { name: 'Delivery' }).click();
  await page.getByRole('tab', { name: 'Delivery' }).focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tabpanel')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('tab', { name: 'Delivery' })).toBeFocused();
});

test('arrows with a modifier are left to the browser', async ({ page }) => {
  await page.setContent(page_('automatic'));
  await page.getByRole('tab', { name: 'Items' }).focus();
  await page.keyboard.press('Alt+ArrowRight');
  await expect(page.getByRole('tab', { name: 'Items' })).toBeFocused();
});
```

## Where it breaks in production

### Every tab is a Tab stop

Without the roving `tabindex` (one tab has `tabindex="0"` and the rest `-1`), a keyboard reader presses Tab once for each tab before reaching the content.

### Hidden with opacity

A panel that is only invisible can still be focused and read out. Use `hidden`.

### The list does not fit

On a narrow screen or in another language the labels overflow. Scroll the list, and keep the selected tab in view. Do not shrink the text.

### Links dressed as tabs

If each item loads another page, it is navigation. Use links with `aria-current`, not the tab roles.

## Trade-offs

A declarative component with items as data is easy to use and hard to extend. Separate `Tab` and `Panel` parts are flexible and let callers break the wiring. An uncontrolled component is short to use; a controlled one lets the address bar own the state. Offer a default value and an optional controlled value, and say which wins.

## Interview questions

### Which keys should a tab list handle? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Arrows to move, wrapping at the ends, Home and End, and Tab to leave the list into the content. Enter or Space activates when activation is manual.

**Follow-ups**

- Why is only one tab focusable?
- What changes for vertical tabs?

**Red flags**

- Making every tab a Tab stop.
- Handling only the mouse.

</details>

### Controlled or uncontrolled? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Support both if the library is shared: a default for simple use, and a value with a change event when the caller needs to drive it from a route or a form. Never keep a private copy of a controlled value.

**Follow-ups**

- What happens if the selected id is not in the list?
- How do you add a tab while one is selected?

**Red flags**

- State in two places that drift apart.
- No answer for a missing id.

</details>

### A panel loads data. How does your API change? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Switch to manual activation or delay the request, keep loaded panels if the reader may return, cancel or ignore answers for a panel that is no longer shown, and show loading and error inside the panel. The tab itself stays usable.

**Follow-ups**

- Would you prefetch? When?
- Where does focus go when loading finishes?

**Red flags**

- A spinner that replaces the whole component.
- Fetching every panel on first render without saying why.

</details>

## Practise

**Exercise.** Add support for a disabled tab, marked with `aria-disabled="true"`. The arrows can still reach it, so that people learn it exists, and it is never selected. Write the test first.

**Expected result.** The new test fails against the reference, which selects the disabled tab, and passes after your change. The existing tests still pass.
