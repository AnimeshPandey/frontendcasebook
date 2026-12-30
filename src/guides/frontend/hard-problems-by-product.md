---
title: "Hard problems by product shape"
description: "The problems that come up when you build chat, a canvas editor, a document editor, a data grid, an issue tracker or a checkout, each linked to a unit that runs."
order: 29
checked: 2026-12-28
sources:
  - name: "GitHub, Rendering huge pull requests"
    url: https://blog.github.com/engineering/user-experience/rendering-huge-pull-requests-in-the-github-copilot-app/
  - name: "MDN, The canvas element"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/canvas
  - name: "MDN, IndexedDB API"
    url: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API
cases: [comments-load-and-the-line-jumps, click-misses-after-zoom, the-cache-that-slowed-the-start]
book: [164-scroll-anchoring, 59-scene-graph-and-canvas-editor, 99-sync-engines-and-client-databases]
related: [frontend/autocomplete-round, frontend/performance-round]
---

## In brief

"Design a chat" and "design a spreadsheet" sound like different questions. Each has a small set of hard problems that decide the design. Name them early, then go deep on two. Every item below links to something you can run.

## How it works

### Chat and feeds

- [Keeping the reader's place](/comments-load-and-the-line-jumps/) when content arrives above, and [measured row heights](/book/164-scroll-anchoring/).
- [Enter while composing Japanese or Chinese](/enter-sends-while-composing/) must not send.
- [The keyboard covering the message box](/keyboard-covers-the-input/) on phones.
- [Streaming text](/streaming-tokens-ui-buffer/) without rendering and parsing the whole message on every token.
- A long list mounts only what is on screen, so something has to supply the height of everything else. [GitHub describes](https://blog.github.com/engineering/user-experience/rendering-huge-pull-requests-in-the-github-copilot-app/) building that table from estimates and correcting it as rows are measured.
- [Messages queued while offline](/offline-queue-sync/), and what the reader sees meanwhile.

### Canvas editors and diagrams

- [Turning a click into a shape](/click-misses-after-zoom/) after zoom and pan.
- [Sharpness on dense screens](/chart-soft-on-sharp-screens/).
- [A scene graph, hit testing and repainting only what changed](/book/59-scene-graph-and-canvas-editor/).
- A canvas has no accessible parts, so the same actions need HTML.

### Document and code editors

- [What one undo takes back](/book/15-undo-redo/).
- [Two people editing](/book/57-crdt-and-ot-basics/) the same text.
- [The model behind rich text](/book/58-rich-text-document-model/).
- [Keeping focus while the view re-renders](/input-loses-focus-every-key/).

### Spreadsheets and data grids

- [Virtualize or paginate](/data-table-virtual-scroll/).
- [Recalculating only what changed](/book/101-formula-engines-and-incremental-recalculation/).
- [Sorting names](/names-with-accents-sort-last/) and [numbers sorted as text](/numbers-sorted-as-text/).
- [Money that does not add up](/tax-column-does-not-add-up/).
- [Exporting a large file](/csv-export-main-thread/) without freezing the page.

### Issue trackers and boards

- [A local copy that syncs](/book/99-sync-engines-and-client-databases/), and [what it costs at startup](/the-cache-that-slowed-the-start/).
- [An update the server refuses](/optimistic-ui-rollback/).
- [Reordering by drag](/book/16-drag-drop-reorder/), including [without dragging](/the-list-you-could-only-drag/).
- [Undo instead of a confirm box](/undo-destructive-action/).

### Shops and checkouts

- [A button still busy after Back](/back-button-shows-sending/).
- [A payment retried safely](/idempotency-retry/), and [a seat sold twice](/the-seat-that-sold-twice/).
- [Autofill that fills the wrong field](/autocomplete-attributes/).
- [A receipt that prints the menu](/invoice-prints-with-the-menu/).

## Where it breaks in production

- The design is tried with ten rows and one user.
- Scrolling, focus and undo are left for later, and they shape the data model.
- Offline is added to a design that assumes the server answers.
- The mouse is the only input anyone tried.

## Trade-offs

- A canvas draws thousands of shapes cheaply and gives up text, focus and accessibility that HTML has.
- A local database makes moves instant and adds sync, migration and startup cost.
- Virtualizing keeps the page light and takes away find in page for rows that are not there.

## Interview questions

### You are asked to design a chat. What do you raise first? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Scale and the shape of the data, then the few things that are hard: ordering and delivery of messages, keeping the reader's place while history loads, offline sending, and a list that stays fast. Pick two with the interviewer and go deep.

**Follow-ups**

- What changes for a group of ten thousand?

**Red flags**

- Naming a framework before the problem.

</details>

### When would you draw on a canvas instead of using HTML? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When there are too many moving shapes for the DOM to keep up, and after measuring. Then plan what the DOM gave for free: hit testing, focus, text input, selection and an accessible view.

**Follow-ups**

- Could you mix the two?

**Red flags**

- Choosing canvas for speed without numbers.

</details>

### A spreadsheet feels slow to type in. Where do you look first? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** At what one keystroke causes: how many cells recalculate, how many rows render again, and whether that work blocks the input. Measure it, then recalculate only dependants and render only what changed and is visible.

**Follow-ups**

- What would you move to a worker, and what has to stay?

**Red flags**

- Adding a debounce to the input without finding the work.

</details>

## Practise

**Exercise.** Pick one shape above. In ten minutes, write the three hardest problems, what data each needs, and how you would test it. Then open the linked units and see what you missed.

**Expected result.** At least one problem you listed has a failing case you can reproduce, and at least one linked unit names a fault you had not thought of.
