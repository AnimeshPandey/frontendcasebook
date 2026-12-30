---
title: "Design nested comments: a tree that arrives as a list"
description: "A thread is a tree, but it reaches the browser flat, in pages and with gaps. How to store it, draw it on a phone and keep replies from vanishing."
order: 79
checked: 2026-12-30
sources:
  - name: "HTML: the article element, with comments as nested articles"
    url: https://html.spec.whatwg.org/multipage/sections.html#the-article-element
  - name: "React: choosing the state structure"
    url: https://react.dev/learn/choosing-the-state-structure
  - name: "WAI-ARIA Authoring Practices: disclosure"
    url: https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
cases: [comments-load-and-the-line-jumps, lifting-state-too-high, redux-normalized-entities, markdown-render-sanitize]
book: []
related: [frontend/design-a-tree-view, frontend/design-an-infinite-feed]
---

## In brief

A comment thread is a tree. The server sends it as rows with a parent id, a page at a time, and some parents are missing. Store the rows flat, build the tree when you draw it, and decide in advance what a reply with no parent looks like.

## How it works

### The data

Keep one map of comments by id, and for each parent a list of child ids in the order to show them. An edit then changes one entry, and a new reply adds one entry and one id. React's guidance on state says to avoid deeply nested objects for this reason: they are awkward to update.

Each comment also needs a reply count from the server. Without it you cannot write "Show 12 replies" before loading them.

### The markup

The HTML specification uses comments as its example of nesting the `article` element: each one is an article inside the article it comments on. This guide takes that one step further and nests replies inside their comment.

```html
<article aria-labelledby="c1-by">
  <h3 id="c1-by">Asha, 2 hours ago</h3>
  <p>Does this work offline?</p>
  <button type="button">Reply</button>
  <article aria-labelledby="c2-by">
    <h4 id="c2-by">Ben, 1 hour ago</h4>
    <p>Yes, after the first visit.</p>
  </article>
</article>
```

A name on each article and a heading for its author let a screen reader user move from comment to comment. HTML stops at `h6`, so deep replies stay at the last level and rely on the nesting.

### Depth on a small screen

Indent the first few levels and then stop. Past that point, keep the nesting in the markup, keep the indent the same and say who is being answered: "Replying to Ben". A thread that keeps indenting ends up one word wide.

### Loading

Page the top level with a cursor. Load replies when asked, behind a button that says how many there are and carries `aria-expanded`, as a disclosure does. Loading everything is simpler and lets the browser's find work, so it is the right choice for short threads.

### Writing and deleting

Show a new reply at once with a temporary id, mark it as sending, and swap in the server's id when it answers. If it fails or times out, keep the text and offer to send it again. A request that timed out may have arrived, so send your own id with it and have the server ignore a second copy. When a comment that has replies is deleted, keep a placeholder in its place. Removing it would orphan the conversation below.

## Where it breaks in production

- A reply reaches the client before its parent, is attached to nothing and never appears.
- New comments load above the reader and push the line they were on off the screen.
- The reply box keeps its text in the thread's state, so each keystroke redraws every comment.
- Comment text is turned into HTML without cleaning, and a commenter runs script in other people's browsers.
- Indentation grows with depth until text wraps after every word.
- A "new comments" update reorders the list while someone is reading it.

## Trade-offs

- A flat store is easy to update and needs a step to build the tree. A nested object draws directly and is hard to change.
- Loading replies on demand is fast and hides them from find in page and from links to a single comment.
- Oldest first keeps a conversation readable. Highest score first buries new answers. Say which order is in use.

## Interview questions

### Why store comments flat and not as a nested object? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Updates are simple. Changing or adding a comment touches one entry in a map and one list of ids. With nesting you must copy every object on the path from the root, and first you have to find the path.

**Follow-ups**

- How do you turn the flat list into a tree?
- What do you do with a row whose parent is missing?

**Red flags**

- Searches the whole tree recursively for every update.
- Stores the same comment in two places.

</details>

### Someone else's reply arrives while you are reading. What happens on screen? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Nothing should move under the reader. If it belongs below, it can be added. If it belongs above, either hold it and show a "3 new comments" button, or keep the reader's current comment in the same place while inserting. Announce the count politely, not each comment.

**Follow-ups**

- Which comment do you treat as the reader's place?
- What if the reader is typing a reply?

**Red flags**

- Inserts at the top and lets the page jump.
- Reloads the whole thread and loses the draft.

</details>

### Design comments for an article that gets 10,000 of them. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Ask about order, depth and links to one comment. Page the roots by cursor, send a few replies and a count for each, and load the rest on demand. A link to one comment needs the server to return that comment with its ancestors. Keep drafts local to the reply box, clean all user content, rate limit posting, and decide what moderation removes and what it leaves as a placeholder.

**Follow-ups**

- How does the server keep a page stable while comments are being added?
- What would you render on the server?

**Red flags**

- Downloads all 10,000 and virtualises them without discussing heights or find.
- Uses page numbers for a list that grows at the top.

</details>

## Practise

**Exercise.** Four rows arrive: a reply before its parent, a root, the parent, and a reply whose parent never arrives. Predict how many each function shows. Save as `comments.mjs` and run `node comments.mjs`.

```js
const rows = [
  { id: 3, parent: 2, text: 'Third' },
  { id: 1, parent: null, text: 'First' },
  { id: 2, parent: 1, text: 'Second' },
  { id: 5, parent: 4, text: 'Reply to a comment that is not here' },
];

function onePass(list) {
  const byId = new Map();
  const roots = [];
  for (const row of list) {
    const node = { ...row, replies: [] };
    byId.set(node.id, node);
    if (node.parent === null) roots.push(node);
    else byId.get(node.parent)?.replies.push(node);
  }
  return roots;
}

function twoPass(list) {
  const byId = new Map(list.map((row) => [row.id, { ...row, replies: [] }]));
  const roots = [];
  for (const node of byId.values()) {
    const parent = byId.get(node.parent);
    if (parent) parent.replies.push(node);
    else roots.push({ ...node, parentMissing: node.parent !== null });
  }
  return roots;
}

const count = (nodes) => nodes.reduce((n, node) => n + 1 + count(node.replies), 0);
console.log('one pass shows', count(onePass(rows)), 'of', rows.length);
console.log('two passes show', count(twoPass(rows)), 'of', rows.length);
```

**Expected result.** `one pass shows 2 of 4` and `two passes show 4 of 4`. The second version keeps the orphan and marks it, so the page can say that the comment it answers is not loaded. In a paged thread it may only be on another page. Say it was deleted only when the server says so. Rows whose parents point at each other in a circle would still be missed, so check for that where the data is written.
