---
title: "Component round: design a data table"
description: "Design a table component API: columns, sorting, selection that follows the row, what stays native, and a small tested reference."
order: 40
checked: 2026-12-28
sources:
  - name: "W3C ARIA APG, Table pattern"
    url: https://www.w3.org/WAI/ARIA/apg/patterns/table/
  - name: "W3C ARIA APG, Grid pattern"
    url: https://www.w3.org/WAI/ARIA/apg/patterns/grid/
  - name: "MDN, aria-sort"
    url: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-sort
cases: [table-headers-scope, numbers-sorted-as-text, names-with-accents-sort-last, data-table-virtual-scroll]
book: [11-virtualized-list, 14-selection-and-focus]
related: [frontend/the-frontend-design-round, frontend/design-a-combobox]
---

## In brief

Every product grows a table, and every table grows features. The round tests whether you can draw the line between what the component owns and what the caller owns before it does.

## How it works

### Agree the contract first

- Is the data all here, or paged by a server? It decides who sorts and filters.
- What identifies a row? An index is not an id.
- Does selection survive sorting, paging and a refresh? Does "select all" mean this page or everything that matches?
- Is it a table to read, or a grid to move around in with arrow keys? A native `table` is the right start. The grid pattern brings keyboard behaviour that you then have to build.

### The reference

A native table, a button in each sortable header, `aria-sort` on the sorted column, and selection kept as a set of row ids. Paging, filtering and virtual scrolling are left out.

```js
export function createTable(table, { columns, rows, rowId, onSelect }) {
  const selected = new Set();
  let sort = null; // { key, direction: 'ascending' | 'descending' }

  const compare = (a, b) => {
    const x = a[sort.key];
    const y = b[sort.key];
    // Missing values stay at the bottom in both directions.
    if (x == null || y == null) return (x == null) - (y == null);
    const order = typeof x === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
    return sort.direction === 'ascending' ? order : -order;
  };

  function cell(tag, content) {
    const el = document.createElement(tag);
    el.append(content);
    return el;
  }

  const headRow = table.createTHead().insertRow();
  headRow.append(cell('th', 'Select'));
  for (const column of columns) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = column.label;
    const th = cell('th', button);
    th.dataset.key = column.key;
    headRow.append(th);
    button.addEventListener('click', () => {
      const again = sort?.key === column.key && sort.direction === 'ascending';
      sort = { key: column.key, direction: again ? 'descending' : 'ascending' };
      render();
    });
  }
  const body = table.createTBody();

  function render() {
    for (const th of headRow.querySelectorAll('th[data-key]')) {
      if (sort?.key === th.dataset.key) th.setAttribute('aria-sort', sort.direction);
      else th.removeAttribute('aria-sort');
    }
    const ordered = sort ? [...rows].sort(compare) : rows;
    body.replaceChildren(...ordered.map((row) => {
      const id = rowId(row);
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = selected.has(id);
      box.setAttribute('aria-label', `Select ${row[columns[0].key]}`);
      box.addEventListener('change', () => {
        if (box.checked) selected.add(id);
        else selected.delete(id);
        onSelect?.([...selected]);
      });
      const tr = document.createElement('tr');
      tr.append(cell('td', box), ...columns.map((c) => cell('td', String(row[c.key] ?? 'Not set'))));
      return tr;
    }));
  }

  render();
}
```

### Its tests

Save them as `table.js` and `table.spec.js`, next to a `package.json` containing `{"type": "module"}`, then run `npx playwright test table` in a project with `@playwright/test` installed.

```js
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const source = readFileSync('table.js', 'utf8');
const html = `
<table id="orders"><caption>Orders</caption></table>
<script type="module">${source}
createTable(document.getElementById('orders'), {
  columns: [{ key: 'name', label: 'Order' }, { key: 'total', label: 'Total' }],
  rows: [
    { id: 'a', name: 'Order 10', total: 1.5 },
    { id: 'b', name: 'Order 9', total: 1.25 },
    { id: 'c', name: 'Order 2', total: null },
  ],
  rowId: (row) => row.id,
});</script>`;

const names = (page) => page.locator('tbody tr td:nth-child(2)');

test('numbers sort as numbers and missing values stay last', async ({ page }) => {
  await page.setContent(html);
  await page.getByRole('button', { name: 'Total' }).click();
  await expect(names(page)).toHaveText(['Order 9', 'Order 10', 'Order 2']);
  await expect(page.getByRole('columnheader', { name: 'Total' })).toHaveAttribute('aria-sort', 'ascending');
  await page.getByRole('button', { name: 'Total' }).click();
  await expect(names(page)).toHaveText(['Order 10', 'Order 9', 'Order 2']);
});

test('a ticked row stays ticked after sorting', async ({ page }) => {
  await page.setContent(html);
  await page.getByRole('checkbox', { name: 'Select Order 10' }).check();
  await page.getByRole('button', { name: 'Order' }).click();
  await expect(names(page)).toHaveText(['Order 2', 'Order 9', 'Order 10']);
  await expect(page.getByRole('checkbox', { name: 'Select Order 10' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Select Order 2' })).not.toBeChecked();
});
```

## Where it breaks in production

### The wrong row is selected

Selection stored by position moves to another record after a sort. Store ids.

### Numbers and names in the wrong order

Sorting text puts "100" before "9" and can misplace accented names. Even `localeCompare` with `numeric: true` reads the digits after a decimal point as a number of their own, so it puts 1.5 before 1.25. Compare numbers as numbers, and text with `localeCompare`.

### The page cannot keep up

Thousands of rows make sorting and typing slow. Page on the server first. Virtual scrolling keeps the page small and breaks find in page and row counts unless you handle them.

### A narrow screen

Let the table scroll sideways inside its own box, and keep the first column in view. Do not shrink the text.

## Trade-offs

Columns as data are compact and get awkward when a cell needs custom content, so allow a render function per column. A headless library gives behaviour without markup and leaves accessibility to you. A full grid product does everything and is heavy to theme. Start from what the next year of screens needs.

## Interview questions

### How do you make a header sortable and accessible? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Put a button inside the header cell and set aria-sort on that cell for the sorted column. The button gives keyboard support for free.

**Follow-ups**

- What does a third click do?
- How is the direction shown without colour?

**Red flags**

- A click handler on the header cell only.
- aria-sort on every column at once.

</details>

### Where should sorting happen? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Wherever all the rows are. If the server pages the data, sorting one page in the browser is wrong. The component should report the requested sort and accept rows already in order.

**Follow-ups**

- What happens to selection on a page change?
- How do you avoid showing rows from the old sort?

**Red flags**

- Sorting only the visible page and calling it done.
- No stable order for equal values.

</details>

### "Select all, then delete" across 40 pages. Design it. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Separate "these ids" from "everything matching this filter". Show the count and the filter in the confirmation, send the filter to the server, run it as a job with progress, and decide what happens to rows added meanwhile. Offer undo or a soft delete.

**Follow-ups**

- What if the filter changes after selecting?
- How do you report partial failure?

**Red flags**

- Sending 40,000 ids from the browser.
- A confirmation that does not say how many.

</details>

## Practise

**Exercise.** Add a checkbox in the first header that selects or clears all rows, and shows the mixed state when only some are selected. Write the test first.

**Expected result.** Ticking one row leaves the header box mixed (`indeterminate` is true). Ticking the header box then selects all three, and the existing tests still pass.
