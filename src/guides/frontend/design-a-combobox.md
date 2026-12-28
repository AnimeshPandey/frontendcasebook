---
title: "Component round: design a combobox"
description: "Design the input with suggestions: focus that stays in the field, late answers, input methods, what is announced, and a tested reference."
order: 39
checked: 2026-12-28
sources:
  - name: "W3C ARIA APG, Combobox pattern"
    url: https://www.w3.org/WAI/ARIA/apg/patterns/combobox/
  - name: "MDN, KeyboardEvent.isComposing"
    url: https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/isComposing
  - name: "WCAG 2.2"
    url: https://www.w3.org/TR/WCAG22/
cases: [debounce-vs-throttle-search, command-palette-keyboard]
book: [13-typeahead, 14-selection-and-focus]
related: [frontend/autocomplete-round, frontend/testing-with-a-screen-reader]
---

## In brief

A combobox is a text field with a list of choices. Most of the hard parts are invisible in a demo: the answer to an old query arriving last, focus, and typing with an input method.

## How it works

### Agree the contract first

- May the reader enter text that is not in the list? Search usually allows it. Picking a country usually does not.
- Who fetches: the component, or a function the caller passes in?
- What is the value: the label, or an id with a label?
- What is shown while loading, with no results, and on failure?

### Focus and keys

Focus stays on the input. The list is pointed at with `aria-controls`, the highlighted option with `aria-activedescendant`, and `aria-expanded` says whether the list is open. Down and Up move, Enter picks, and Escape closes the list before it clears the field. When there is nothing to close or clear, Escape is left alone, so that a surrounding dialog can close. Arrows held with Shift or another modifier keep their normal editing job.

### The reference

The caller passes a `search` function that receives an `AbortSignal`. Each keystroke aborts the last request and ignores its answer. It does not debounce, which a real one would add for a remote source.

```js
export function createCombobox(input, list, status, search) {
  let options = [];
  let active = -1;
  let request;

  function unhighlight() {
    active = -1;
    input.removeAttribute('aria-activedescendant');
    for (const item of list.children) item.setAttribute('aria-selected', 'false');
  }

  // Closing also drops any answer still on its way.
  function close() {
    request?.abort();
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    unhighlight();
  }

  function highlight(next) {
    active = next;
    [...list.children].forEach((item, i) => item.setAttribute('aria-selected', String(i === active)));
    input.setAttribute('aria-activedescendant', list.children[active].id);
    list.children[active].scrollIntoView({ block: 'nearest' });
  }

  function choose(i) {
    input.value = options[i];
    close();
  }

  function render() {
    list.replaceChildren(...options.map((text, i) => {
      const item = document.createElement('li');
      item.id = `${list.id}-${i}`;
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', 'false');
      item.textContent = text;
      return item;
    }));
    close();
    list.hidden = options.length === 0;
    input.setAttribute('aria-expanded', String(options.length > 0));
    status.textContent = options.length === 1 ? '1 result' : `${options.length} results`;
  }

  input.addEventListener('input', async () => {
    request?.abort();
    request = new AbortController();
    const { signal } = request;
    // A highlight made before this keystroke must not be picked by Enter.
    unhighlight();
    const query = input.value.trim();
    if (!query) { options = []; render(); return; }
    try {
      const found = await search(query, signal);
      if (signal.aborted) return;
      options = found;
      render();
    } catch {
      if (!signal.aborted) status.textContent = 'Search failed';
    }
  });

  input.addEventListener('keydown', (event) => {
    // Leave input method keys and browser shortcuts alone.
    if (event.isComposing || event.keyCode === 229) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const open = !list.hidden;
    if (event.key === 'ArrowDown' && options.length) {
      event.preventDefault();
      if (!open) { list.hidden = false; input.setAttribute('aria-expanded', 'true'); }
      highlight((active + 1) % options.length);
    } else if (event.key === 'ArrowUp' && open) {
      event.preventDefault();
      highlight(active <= 0 ? options.length - 1 : active - 1);
    } else if (event.key === 'Enter' && open && active >= 0) {
      event.preventDefault();
      choose(active);
    } else if (event.key === 'Escape' && (open || input.value)) {
      // Otherwise let Escape reach a surrounding dialog.
      event.preventDefault();
      if (!open) { input.value = ''; options = []; }
      close();
    }
  });

  // Keep focus in the input while the mouse picks an option.
  list.addEventListener('mousedown', (event) => event.preventDefault());
  list.addEventListener('click', (event) => {
    const item = event.target.closest('[role="option"]');
    if (item) choose([...list.children].indexOf(item));
  });
  input.addEventListener('blur', close);
}
```

### Its tests

Save them as `combobox.js` and `combobox.spec.js`, next to a `package.json` containing `{"type": "module"}`, then run `npx playwright test combobox` in a project with `@playwright/test` installed.

```js
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const source = readFileSync('combobox.js', 'utf8');
const html = `
<label for="city">City</label>
<input id="city" role="combobox" aria-expanded="false" aria-controls="cities"
  aria-autocomplete="list" autocomplete="off">
<ul id="cities" role="listbox" aria-label="Cities" hidden></ul>
<p id="status" role="status"></p>
<script type="module">${source}
const all = ['Delhi', 'Denver', 'Dublin'];
createCombobox(city, cities, document.getElementById('status'), (q) => new Promise((done) => {
  // Short queries answer late, so an old answer arrives after a new one.
  setTimeout(() => done(all.filter((c) => c.toLowerCase().startsWith(q.toLowerCase()))), q.length === 1 ? 300 : 20);
}));</script>`;

test('a late answer for an old query is ignored', async ({ page }) => {
  await page.setContent(html);
  const input = page.getByRole('combobox', { name: 'City' });
  await input.pressSequentially('de');
  await expect(page.getByRole('option')).toHaveText(['Delhi', 'Denver']);
  await page.waitForTimeout(400);
  await expect(page.getByRole('option')).toHaveText(['Delhi', 'Denver']);
});

test('focus stays in the input while the arrows pick an option', async ({ page }) => {
  await page.setContent(html);
  const input = page.getByRole('combobox', { name: 'City' });
  await input.pressSequentially('de');
  await expect(page.getByRole('option')).toHaveCount(2);
  await input.press('ArrowDown');
  await input.press('ArrowDown');
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute('aria-activedescendant', 'cities-1');
  await input.press('Enter');
  await expect(input).toHaveValue('Denver');
  await expect(page.getByRole('listbox')).toBeHidden();
});

test('Escape closes first and clears second', async ({ page }) => {
  await page.setContent(html);
  const input = page.getByRole('combobox', { name: 'City' });
  await input.pressSequentially('du');
  await expect(page.getByRole('option')).toHaveCount(1);
  await input.press('Escape');
  await expect(input).toHaveValue('du');
  await input.press('Escape');
  await expect(input).toHaveValue('');
});

test('a late answer does not reopen a list the reader has left', async ({ page }) => {
  await page.setContent(html);
  const input = page.getByRole('combobox', { name: 'City' });
  await input.pressSequentially('d');
  await input.press('Tab');
  await page.waitForTimeout(400);
  await expect(page.getByRole('listbox')).toBeHidden();
});

test('Enter does not pick an option highlighted before the last keystroke', async ({ page }) => {
  await page.setContent(html);
  const input = page.getByRole('combobox', { name: 'City' });
  await input.pressSequentially('d');
  await expect(page.getByRole('option')).toHaveCount(3);
  await input.press('ArrowDown');
  await input.pressSequentially('x');
  await input.press('Enter');
  await expect(input).toHaveValue('dx');
});

test('modified arrows and input method keys are left alone', async ({ page }) => {
  await page.setContent(html);
  const input = page.getByRole('combobox', { name: 'City' });
  await input.pressSequentially('de');
  await expect(page.getByRole('option')).toHaveCount(2);
  await input.press('Shift+ArrowUp');
  await expect(input).not.toHaveAttribute('aria-activedescendant', /./);
  await input.dispatchEvent('keydown', { key: 'ArrowDown', keyCode: 229 });
  await expect(input).not.toHaveAttribute('aria-activedescendant', /./);
});
```

## Where it breaks in production

### The old answer wins

Without the check on the signal, the slow answer for "d" replaces the answer for "de". The first test fails if you delete that line. Leaving the field has to cancel too, or a late answer reopens the list after the reader has moved on. A highlight made before the last keystroke is dropped, so that Enter cannot pick from an old list.

### Enter during composition

People typing Japanese or Chinese press Enter to accept text in the input method. The handler returns early when `isComposing` is true or `keyCode` is 229, which MDN advises for keys an input method is handling. Test with a real input method.

### The click is lost

The input loses focus on mouse down, the list closes, and the click lands on nothing. Preventing the default of `mousedown` on the list keeps focus where it is.

### Nothing is said

A screen reader user does not see the list appear. A status message with the number of results tells them.

## Trade-offs

A native `datalist` costs nothing and gives little control. A library solves the behaviour and brings its own styling and size. Writing your own is a real project: budget for touch, screen readers and input methods. Selecting on blur is convenient and surprising, so decide it openly.

## Interview questions

### How do you stop an old result from overwriting a new one? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Tie each response to the query that asked for it: abort the previous request and ignore anything that comes back for it. Debouncing only makes the problem rarer.

**Follow-ups**

- What if the data source cannot be aborted?
- Does a cache change your answer?

**Red flags**

- "We debounce, so it cannot happen."
- Comparing with the current input after other async steps without thinking about order.

</details>

### Why does focus stay in the input? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The reader keeps typing while moving through suggestions. The highlighted option is exposed with aria-activedescendant, so assistive technology follows without moving focus.

**Follow-ups**

- What do you have to do yourself when focus does not move?
- How does this work with touch screen readers?

**Red flags**

- Moving focus into the list and losing the cursor.
- Highlighting with colour only.

</details>

### Design it for 50,000 options. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Do not put them all in the page. Filter on the server or in a worker, show a limited set with a count, virtualise only if the list must be long, and keep ids stable so the highlighted option stays correct. Say what a screen reader hears about the total.

**Follow-ups**

- What breaks in aria-activedescendant when rows are virtualised?
- How would you measure that typing stays fast?

**Red flags**

- Rendering everything and hiding most of it.
- Virtualising without considering the accessibility tree.

</details>

## Practise

**Exercise.** When nothing matches, say "No results" in the status instead of "0 results". Write the test first, typing "x".

**Expected result.** The test fails against the reference and passes after a one line change in `render`. When the field is emptied, decide what the status should say and test that too.
