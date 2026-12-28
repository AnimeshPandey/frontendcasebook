---
title: "The frontend system design round"
description: "A way through a 45 minute design round: agree the scope, name the data and states, draw the parts, then go deep where the risk is."
order: 30
checked: 2026-12-28
sources:
  - name: "web.dev, Web Vitals"
    url: https://web.dev/articles/vitals
  - name: "WAI ARIA Authoring Practices, combobox"
    url: https://www.w3.org/WAI/ARIA/apg/patterns/combobox/
  - name: "WebAIM, keyboard accessibility"
    url: https://webaim.org/techniques/keyboard/
cases: []
book: [13-typeahead, 09-normalized-cache, 10-optimistic-ui]
related: [frontend/autocomplete-round, frontend/hard-problems-by-product]
---

## In brief

"Design a news feed." "Design a chat window." The prompt is short on purpose. The interviewer watches how you turn it into something buildable: what you ask, what you decide, and which problem you choose to spend time on. A drawing of boxes with no decisions in it says little.

## How it works

### Five steps, with a rough clock

1. **Scope, 5 minutes.** Who uses it, on what devices and networks, and what is out. Write the three things it must do.
2. **Data and states, 10 minutes.** What the server sends, what the client keeps, and every state the screen can be in: loading, empty, partial, error, offline, not allowed.
3. **Parts, 10 minutes.** Components, who owns each piece of state, and the interface between them.
4. **Depth, 15 minutes.** Pick the hardest problem and solve it properly. Say why it is the hardest.
5. **Checks, 5 minutes.** How you would know it works: tests, field measures, rollout and rollback.

Say the clock out loud. "I will spend two more minutes on the API and then go deep on ordering" shows you can run a meeting.

### Name a budget

Vague goals cannot be traded against anything. Core Web Vitals give numbers to start from: Largest Contentful Paint within 2.5 seconds, Interaction to Next Paint of 200 milliseconds or less, and Cumulative Layout Shift of 0.1 or less, each at the 75th percentile of page loads. Then say which one this screen is most likely to miss.

### A data contract you can point at

For a feed, the client usually asks for a page with a cursor and gets items plus the next cursor. An item can arrive again on a later page with newer data, so keep items by id and keep the order separately. Save this as `feed.mjs`.

```js
// Pages from a cursor API can repeat or update an item. Keep one copy of each, in order.
export function addPage(feed, page) {
  const byId = new Map(feed.byId);
  const order = [...feed.order];
  for (const item of page.items) {
    if (!byId.has(item.id)) order.push(item.id);
    byId.set(item.id, item);
  }
  return { byId, order, next: page.next };
}

export const emptyFeed = { byId: new Map(), order: [], next: null };
```

## Where it breaks in production

### The same item twice

New posts arrive at the top while the reader scrolls, and offset paging shifts everything down. A cursor marks a place in the list, and merging by id covers the overlap.

### A test that proves it

Save this as `feed.test.mjs` and run `node --test feed.test.mjs`.

```js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addPage, emptyFeed } from './feed.mjs';

test('an item that arrives twice is shown once, with the newer data', () => {
  const one = addPage(emptyFeed, { items: [{ id: 'a', likes: 1 }, { id: 'b', likes: 0 }], next: 'c1' });
  const two = addPage(one, { items: [{ id: 'b', likes: 5 }, { id: 'c', likes: 2 }], next: null });
  assert.deepEqual(two.order, ['a', 'b', 'c']);
  assert.equal(two.byId.get('b').likes, 5);
  assert.equal(two.next, null);
});
```

### The states nobody drew

The first page fails. The tenth page fails. The list is empty because of a filter. The reader is signed out halfway. Each needs words on screen and a way forward, and naming them takes two minutes in the round.

### No keyboard path

A list of suggestions, a menu or a dialog has a known keyboard pattern. Say which one you follow and where focus goes. It costs one sentence and most candidates leave it out.

## Trade-offs

Depth on one problem leaves others thin. Say what you are skipping, so it reads as a choice. A library for data fetching saves building cache and retry logic, and you still have to say what it does when two answers race. Rendering on the server helps the first view and adds a server to run. Choose for the case in front of you and give the condition that would change your mind.

## Interview questions

### What do you ask first? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Who it is for and what it must do. Then the things that change the design: how much data, how fresh it must be, which devices, and whether it works offline. Stop after a few questions and state your assumptions.

**Follow-ups**

- The interviewer says "you decide". What then?
- Which answer would change your design the most?

**Red flags**

- Drawing components before hearing the problem.
- Ten questions that change nothing.

</details>

### Where does each piece of state live? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Server data goes in a cache keyed by request, with a rule for staleness. What the reader is typing stays in the component. Anything a link should restore, such as a filter, goes in the URL. A global store holds only what distant parts both change.

**Follow-ups**

- What survives a reload?
- What happens when two tabs change it?

**Red flags**

- Everything in one global store.
- Copying server data into component state and never updating it.

</details>

### How would you roll this out safely? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Behind a flag, to a small share first, with the error rate and the three vitals compared against the old screen. Keep the old API shape working until old tabs have gone, and write down who turns the flag off and on what signal.

**Follow-ups**

- What if the metric is worse only on slow phones?
- When do you delete the flag?

**Red flags**

- Releasing to everyone and watching support.
- A rollback that needs a new build.

</details>

## Practise

**Exercise.** Add a `removed` list to a page, and make `addPage` take those ids out of the feed. Add a test.

**Expected result.** After a page that removes `a`, the order starts at `b`, `byId` has no `a`, and the existing test still passes.
