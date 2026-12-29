---
title: "Design a tree view: file explorer, menu or permission picker"
description: "Store choices apart from rows, flatten the open nodes, follow the tree keyboard pattern, and load children without stale replies."
order: 65
checked: 2026-12-29
sources:
  - name: "WAI-ARIA Authoring Practices: tree view"
    url: https://www.w3.org/WAI/ARIA/apg/patterns/treeview/
  - name: "WAI-ARIA Authoring Practices: keyboard interface"
    url: https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/
cases: [the-ticked-folder-that-opened-unticked, data-table-virtual-scroll]
book: [182-tree-view-selection, 11-virtualized-list]
related: [frontend/design-a-combobox, frontend/focus-and-keyboard]
---

## In brief

A tree view looks like nested lists and behaves like one control. The questions are where state lives, what is on screen, how the keyboard moves, and what happens when children arrive late.

## How it works

### Data

Keep nodes by id with a parent and a list of children, where "not loaded yet" differs from "empty". Keep which nodes are open, which are chosen and which has focus as separate state keyed by id.

### Rows

Walking the open nodes in order gives the rows on screen, each with its level, its position among siblings and the sibling count. A large tree renders only the rows in view from that list.

### Keyboard

The tree is one Tab stop. Up and Down move between rows. Right opens a closed node, then enters it. Left closes an open node, then goes to the parent. Home and End jump, and typing moves to a matching name.

### Semantics

`role="tree"` holds `role="treeitem"` rows. Only parents carry `aria-expanded`. Where rows are flat or partly rendered, set `aria-level`, `aria-posinset` and `aria-setsize` yourself.

## Where it breaks in production

- A ticked folder is opened and its files arrive unticked.
- Focus is kept as a row number and jumps when a branch closes.
- Every row is in the Tab order, so leaving the tree takes hundreds of presses.
- Two requests for one folder finish out of order and old names win.
- Twenty thousand rows are rendered and typing in the filter stalls.

## Trade-offs

- Nested lists give structure for free and are harder to virtualize.
- Inherited choices keep the payload small and make the server apply the same rule.
- Loading children on demand starts fast and complicates search, which then has to ask the server.

## Interview questions

### What state does a tree view hold? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** The nodes, which of them are open, which are selected and which has focus. Keeping those apart means closing a branch does not lose a selection inside it.

**Follow-ups**

- What is the difference between focus and selection?
- How do you know a folder is not loaded yet?

**Red flags**

- Stores everything on the DOM nodes.
- Uses the row index as the identity.

</details>

### Which keys do you support? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Up, Down, Left, Right, Home and End as the tree view pattern sets them out, Enter for the default action, Space to select in a multi-select tree, and typing to jump. One row is in the Tab order and the others are not.

**Follow-ups**

- What does Left do on a closed node?
- How do you move the Tab stop?

**Red flags**

- Uses Tab to move between rows.
- Handles only clicks.

</details>

### The tree has 100,000 nodes and loads lazily. Walk through the design. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Normalise nodes by id, flatten the open ones, virtualize the rows with the ARIA position attributes set from the data, load a folder once with the newest reply winning, show loading and failure per row, and move search to the server.

**Follow-ups**

- What happens to selection when the filter hides rows?
- How do you test it?

**Red flags**

- Renders everything and hides with CSS.
- Has no failure state for a folder.

</details>

## Practise

**Exercise.** Write the function that turns a tree and its open folders into rows, then compare. It needs only Node. Save as `tree.mjs` and run `node tree.mjs`.

```js
const tree = {
  src: { open: true, children: { 'app.js': {}, lib: { open: false, children: { 'a.js': {} } } } },
  'readme.md': {},
};

function rows(nodes, level = 1, out = []) {
  const entries = Object.entries(nodes);
  entries.forEach(([name, node], i) => {
    out.push({ name, level, pos: i + 1, size: entries.length, folder: Boolean(node.children), open: node.open });
    if (node.open && node.children) rows(node.children, level + 1, out);
  });
  return out;
}

for (const r of rows(tree)) {
  const expanded = r.folder ? ` expanded=${r.open}` : '';
  console.log(`${'  '.repeat(r.level - 1)}${r.name}  level=${r.level} ${r.pos} of ${r.size}${expanded}`);
}
```

**Expected result.** Four rows: `src` is level 1, 1 of 2 and open. `app.js` is level 2, 1 of 2. `lib` is level 2, 2 of 2 and closed, so `a.js` is not a row. `readme.md` is level 1, 2 of 2.
