---
title: "Code review round: a search box"
description: "Review a React search box across three files. It has a stale response, a crash on a server error, a broken query and an input with no name."
order: 85
checked: 2026-12-30
sources:
  - name: "React, Fetching data with effects"
    url: https://react.dev/reference/react/useEffect#fetching-data-with-effects
  - name: "MDN, Using the Fetch API"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch
  - name: "MDN, encodeURIComponent"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/encodeURIComponent
  - name: "React, Catching rendering errors"
    url: https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary
  - name: "W3C WAI, Labeling controls"
    url: https://www.w3.org/WAI/tutorials/forms/labels/
cases: [fetch-race-abort, placeholder-was-the-only-label, debounce-vs-throttle-search]
related: [frontend/code-review-round]
---

## In brief

A small change spread over an API call, a hook and a component. Every file looks reasonable alone. The faults show when you ask what happens with a slow network, a failing server, an unusual query and a screen reader.

## How it works

The description says: "Adds product search. Results update as you type."

`api.js`

```js
export async function searchProducts(q) {
  const response = await fetch(`/api/products?q=${q}`);
  return response.json();
}
```

`useSearch.js`

```js
import { useEffect, useState } from 'react';
import { searchProducts } from './api.js';

export function useSearch(q) {
  const [results, setResults] = useState([]);
  useEffect(() => {
    if (!q) {
      setResults([]);
      return;
    }
    searchProducts(q).then(setResults);
  }, [q]);
  return results;
}
```

`SearchBox.jsx`

```jsx
import { useState } from 'react';
import { useSearch } from './useSearch.js';

export function SearchBox() {
  const [q, setQ] = useState('');
  const results = useSearch(q);
  return (
    <section>
      <span>Search products</span>
      <input type="search" value={q} onChange={(event) => setQ(event.target.value)} />
      <ul>
        {results.map((product) => (
          <li key={product.id}>{product.name}</li>
        ))}
      </ul>
    </section>
  );
}
```

Write your comments before you open the findings. For each one, say what goes wrong, how you would show it and what you would change. There is also one line here that reviewers often flag and should not.

## Where it breaks in production

<details>
<summary>The findings, worst first</summary>

Each fault below was reproduced on 30 December 2026 with React 19.3.1 in Chromium and Firefox, against made up answers from the server, and the fixed files were run the same way.

1. **A slow old answer replaces a newer one.** Type `m`, then `mug`, and let the request for `m` answer last. The box says `mug` and the list shows results for `m`. Nothing ties an answer to the text on screen. The fix aborts the request in the effect's cleanup, so an old answer is never applied.

2. **A server error can remove the whole search box.** `fetch` [does not reject for an error status](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch), so the JSON body of a 500 is stored as the results. `results.map` is not a function, the render throws, and without an error boundary React [removes the UI](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary). The input disappears with the list. An HTML error page fails quietly instead: the box stays, nothing updates and a parse error goes unhandled. Check `response.ok` and give the failure something to say.

3. **Some queries arrive cut in half.** Searching `salt & pepper` sends `?q=salt%20&%20pepper`, so the server reads `q` as `salt ` and finds a second, empty parameter. Pass the text through [`encodeURIComponent`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/encodeURIComponent).

4. **The input has no name.** The words "Search products" sit beside it in a `span`, which [labels nothing](https://www.w3.org/WAI/tutorials/forms/labels/). A screen reader reaches a search field with no purpose. Use a `label` with `htmlFor`.

**Leave this alone.** The `onChange` arrow is a new function on every render. Wrapping it in `useCallback` would change nothing here: a DOM input does not skip work because a handler kept its identity. Asking for it costs the author a change and buys nothing.

**The change, fixed**

`api.js`

```js
export async function searchProducts(q, signal) {
  const response = await fetch(`/api/products?q=${encodeURIComponent(q)}`, { signal });
  if (!response.ok) throw new Error(`Search failed: ${response.status}`);
  return response.json();
}
```

`useSearch.js`

```js
import { useEffect, useState } from 'react';
import { searchProducts } from './api.js';

const NOTHING = { q: '', results: [], failed: false };

export function useSearch(q) {
  const [answer, setAnswer] = useState(NOTHING);
  useEffect(() => {
    if (!q) {
      setAnswer(NOTHING); // so an old list does not come back with the next word
      return;
    }
    const controller = new AbortController();
    searchProducts(q, controller.signal)
      .then((results) => setAnswer({ q, results, failed: false }))
      .catch(() => {
        if (!controller.signal.aborted) setAnswer({ q, results: [], failed: true });
      });
    return () => controller.abort();
  }, [q]);
  return { results: q ? answer.results : [], failed: answer.failed && answer.q === q };
}
```

`SearchBox.jsx`

```jsx
import { useState } from 'react';
import { useSearch } from './useSearch.js';

export function SearchBox() {
  const [q, setQ] = useState('');
  const { results, failed } = useSearch(q);
  return (
    <section>
      <label htmlFor="product-search">Search products</label>
      <input id="product-search" type="search" value={q} onChange={(event) => setQ(event.target.value)} />
      <p role="status">{failed ? 'Search did not work. Try again.' : ''}</p>
      <ul>
        {results.map((product) => (
          <li key={product.id}>{product.name}</li>
        ))}
      </ul>
    </section>
  );
}
```

</details>

## Trade-offs

The fix still sends a request for every keystroke. Aborting saves the browser from handling old answers, but a request that already left may still reach the server, so a busy search also needs a short delay before asking. That is a second change and a fair follow-up, not a reason to block this one.

The fixed list shows the previous results while the next ones load. That avoids a flash of empty space, and it means the list can disagree with the box for a moment. Say so in the review and let the product decide. It does empty the list when the box is emptied, so old results cannot return with the next word.

## Interview questions

### Which finding would you raise first, and why? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The crash or the stale answer, because both show wrong or no results to real users. Say how to reproduce it, then the fix. Naming and style come after.

**Follow-ups**

- How would you reproduce the slow answer on a fast connection?
- What would a test for it look like?

**Red flags**

- Starting with `useCallback`.
- Saying "handle errors" with no case that fails.

</details>

### The author says the race cannot happen because the server is fast. How do you answer? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Speed does not order answers. A cached query returns at once and an uncached one does not, so the order changes with the data. Show it with a test that answers the first request last, and offer the cleanup with `AbortController`.

**Follow-ups**

- Does aborting cancel the work on the server?
- When would an `ignore` flag be enough?

**Red flags**

- Accepting it because it did not happen on your machine.
- Asking for a debounce as the fix for ordering.

</details>

### Four teams have their own version of this hook. What do you do? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Move the loading, cancelling and error states into one shared hook or adopt a data library, write down what it promises, and add a test for out of order answers. Then migrate the busiest screens first.

**Follow-ups**

- What would you not put in the shared hook?
- How do you stop a fifth copy?

**Red flags**

- A rewrite of all four in this pull request.
- A rule in a document with nothing that checks it.

</details>

## Practise

**Exercise.** Write one test for the hook that fails on the first version because of the order of two answers. Then add one for a 500.

**Expected result.** The first test answers `mug` before `m` and expects results for `mug`. The second expects a message and an input that is still on the page.
