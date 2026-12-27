---
title: "Machine coding: build an autocomplete"
description: "Build a search box with suggestions in an interview: the states, stale answers, keyboard behaviour and ARIA, with code and tests you can run."
order: 1
checked: 2026-12-27
sources:
  - name: "WAI-ARIA Authoring Practices, Combobox pattern"
    url: https://www.w3.org/WAI/ARIA/apg/patterns/combobox/
  - name: "MDN, AbortController"
    url: https://developer.mozilla.org/en-US/docs/Web/API/AbortController
  - name: "MDN, KeyboardEvent.isComposing"
    url: https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/isComposing
  - name: "MDN, setTimeout()"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout
cases: [fetch-race-abort, debounce-vs-throttle-search, autocomplete-attributes]
book: [02-event-loop, 21-accessible-patterns]
---

## In brief

"Build an autocomplete" is a small task with four hidden ones: ask the server less often than the user types, never show an answer to an old question, say what is happening, and work without a mouse. Write the logic apart from the markup and you can test it while the interviewer watches.

## How it works

Start by asking what counts: local list or server, how many results, mouse and keyboard, and what to show when there is nothing. Then name the states. A search box is idle, loading, showing results, empty or failed. A boolean called `loading` cannot say the last two apart.

Save this as `search.mjs`. The timer and the fetcher are passed in, so a test needs no waiting.

```js
// Debounce, cancel what is stale, and name every state the screen can be in.
export function createSearch({ fetcher, onChange, delay = 200, setTimer = setTimeout, clearTimer = clearTimeout }) {
  let timer;
  let controller;
  return function type(query) {
    clearTimer(timer);
    controller?.abort(); // whatever is in flight answers an older question
    if (!query.trim()) return onChange({ status: 'idle', query });
    timer = setTimer(async () => {
      controller = new AbortController();
      const { signal } = controller;
      onChange({ status: 'loading', query });
      try {
        const items = await fetcher(query, signal);
        if (!signal.aborted) onChange({ status: items.length ? 'ready' : 'empty', query, items });
      } catch (error) {
        if (!signal.aborted) onChange({ status: 'error', query, error });
      }
    }, delay);
  };
}
```

Two things stop an old answer. The abort tells the request to stop, and the `signal.aborted` check covers a fetcher that resolves anyway.

The keyboard rules come from the [combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/). Arrow keys move through the list, Enter accepts the highlighted option and Escape closes the list. The pattern also allows Escape on a closed list to clear the box. Save this as `keys.mjs`.

```js
// The keyboard behaviour of the list, with no DOM in it, so it can be tested.
export function onKey(state, key) {
  const { clear, pick, ...rest } = state; // one-off signals from the last key
  const { open, active, count } = rest;
  if ((key === 'ArrowDown' || key === 'ArrowUp') && count) {
    const step = key === 'ArrowDown' ? 1 : -1;
    const from = open && active >= 0 ? active : step === 1 ? -1 : 0;
    return { ...rest, open: true, active: (from + step + count) % count };
  }
  if (key === 'Escape') return open ? { ...rest, open: false, active: -1 } : { ...rest, clear: true };
  if (key === 'Enter' && open && active >= 0) return { ...rest, open: false, active: -1, pick: active };
  return rest;
}
```

In the page, the input has `role="combobox"`, `aria-expanded` and `aria-controls` pointing at a list with `role="listbox"`. Focus stays in the input. `aria-activedescendant` names the highlighted option, so a screen reader announces it while the user can still type. Set `aria-selected="true"` on that option too, and set the highlight back to none when new results arrive, or Enter can pick past the end of a shorter list.

## Where it breaks in production

### The older answer arrives last

The user types `re`, then `react`. The first request is slower and lands second, so the box shows results for `re` under the text `react`. It rarely shows up on a fast local network, which is why it ships. Cancel the old request and ignore its result.

### A test that proves it

Save as `search.test.mjs` and run `node --test`. All five tests pass.

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSearch } from './search.mjs';
import { onKey } from './keys.mjs';

function setup() {
  const timers = [];
  const calls = [];
  const states = [];
  const type = createSearch({
    fetcher: (query, signal) => new Promise((resolve, reject) => calls.push({ query, signal, resolve, reject })),
    onChange: (state) => states.push(`${state.status}:${state.query}`),
    setTimer: (fn) => timers.push(fn) - 1,
    clearTimer: (id) => { if (id !== undefined) timers[id] = null; },
  });
  const fire = () => timers.splice(0).forEach((fn) => fn?.());
  return { type, fire, calls, states };
}
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('typing fast sends one request', () => {
  const { type, fire, calls } = setup();
  ['r', 're', 'rea'].forEach(type);
  fire();
  assert.deepEqual(calls.map((c) => c.query), ['rea']);
});

test('a slow old answer never replaces a newer one', async () => {
  const { type, fire, calls, states } = setup();
  type('re'); fire();
  type('react'); fire();
  calls[1].resolve(['react']);
  calls[0].resolve(['redux']);
  await settle();
  assert.equal(calls[0].signal.aborted, true);
  assert.deepEqual(states, ['loading:re', 'loading:react', 'ready:react']);
});

test('errors, no results and an emptied box each have a state', async () => {
  const { type, fire, calls, states } = setup();
  type('a'); fire(); calls[0].reject(new Error('offline')); await settle();
  type('b'); fire(); calls[1].resolve([]); await settle();
  type('  ');
  assert.deepEqual(states, ['loading:a', 'error:a', 'loading:b', 'empty:b', 'idle:  ']);
});

test('arrows wrap, Enter picks, Escape closes and then clears', () => {
  let s = { open: false, active: -1, count: 3 };
  s = onKey(s, 'ArrowDown');
  assert.equal(s.active, 0);
  s = onKey(s, 'ArrowUp');
  assert.equal(s.active, 2);
  assert.equal(onKey(s, 'Enter').pick, 2);
  s = onKey(s, 'Escape');
  assert.equal(s.open, false);
  assert.equal(onKey(s, 'Escape').clear, true);
  assert.equal(onKey({ open: false, active: -1, count: 3 }, 'ArrowUp').active, 2);
});

test('clear and pick do not stick to later states', () => {
  const cleared = onKey({ open: false, active: -1, count: 3 }, 'Escape');
  assert.equal(onKey(cleared, 'ArrowDown').clear, undefined);
  const picked = onKey({ open: true, active: 1, count: 3 }, 'Enter');
  assert.equal(onKey(picked, 'x').pick, undefined);
});
```

### Silence

A sighted user sees the list change. Someone using a screen reader hears nothing unless the page says something. Announce the number of results, or that there are none, in a live region that exists before the text changes.

### Input methods

Typing Japanese or Chinese goes through a composition step, and Enter confirms the characters. Ignore Enter when `event.isComposing` is true or `event.keyCode` is 229. [Safari can end the composition before it sends the key](https://bugs.webkit.org/show_bug.cgi?id=165004), so the first check alone can miss it. MDN's [keydown page](https://developer.mozilla.org/en-US/docs/Web/API/Element/keydown_event) tests both.

## Trade-offs

A longer debounce sends fewer requests and feels slower. Pick a delay, say why, and make it a parameter. Caching answers by query makes going back instant and can show old results, so give entries a lifetime. Filtering a list already in the browser needs no debounce until the list is large, and a long list of suggestions should be capped before you reach for virtualisation.

## Interview questions

### Why debounce and also cancel? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Debounce reduces how many requests start. It does nothing about two that are already running, which can finish in either order. Cancelling, or ignoring all but the newest, decides which answer may reach the screen.

**Follow-ups**

- What happens without the `signal.aborted` check?
- How is throttling different?

**Red flags**

- Saying debounce prevents races.
- Only disabling the input while loading.

</details>

### Make it usable from a keyboard and a screen reader. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Combobox role on the input with `aria-expanded` and `aria-controls`, a listbox of options, `aria-activedescendant` for the highlight, arrows, Enter and Escape, and a live region for the count. Test it with a screen reader, not only an automated checker.

**Follow-ups**

- Why keep focus in the input?
- Where does Tab go?

**Red flags**

- Moving real focus into the list and losing typing.
- Clickable `div`s with no roles.

</details>

### This search box is used on twenty pages. What is its interface? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A headless core with the fetcher passed in and states as data, and a default view on top. The owner of the page decides what a choice does, how a row looks and how results are cached. State what the component guarantees: order of answers, keyboard behaviour and announcements.

**Follow-ups**

- How do you version a change to the keyboard behaviour?
- Who owns the cache?

**Red flags**

- A prop for every visual variation.
- Fetching a fixed URL inside the component.

</details>

## Practise

**Exercise.** Add a cache keyed by the query, so that typing a letter and deleting it shows the earlier results without a request. Add a test that counts the calls to the fetcher.

**Expected result.** Type `re`, `rea` and `re` again, letting the timer fire and each answer arrive before the next one. The fetcher is called twice, not three times, and the last state is `ready:re`.
