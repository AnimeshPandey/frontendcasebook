---
title: "Code review round: an endless list"
description: "Review a React feed that loads as you scroll. It floods the server, moves a saved state to the wrong post and asks once per row for an author."
order: 87
checked: 2026-12-30
sources:
  - name: "MDN, IntersectionObserver.disconnect"
    url: https://developer.mozilla.org/en-US/docs/Web/API/IntersectionObserver/disconnect
  - name: "React, Rendering lists"
    url: https://react.dev/learn/rendering-lists
  - name: "React, Fetching data with effects"
    url: https://react.dev/reference/react/useEffect#fetching-data-with-effects
cases: [intersection-observer-lazy, key-prop-identity, infinite-scroll-footer]
book: [12-infinite-scroll]
related: [frontend/code-review-round]
---

## In brief

Endless lists fail quietly. The screen looks right while the network tab fills up. Review this one by asking how many times each effect runs and what happens when there is nothing left to load.

## How it works

The description says: "Adds the post feed. It loads ten posts at a time as you scroll, and a post can be saved or hidden."

`useFeed.js`

```js
import { useEffect, useRef, useState } from 'react';

export function useFeed() {
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const end = useRef(null);

  useEffect(() => {
    fetch(`/api/posts?page=${page}`)
      .then((response) => response.json())
      .then((next) => setPosts((old) => [...old, ...next]));
  }, [page]);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setPage(page + 1);
    });
    observer.observe(end.current);
  });

  function hide(id) {
    setPosts((old) => old.filter((post) => post.id !== id));
  }

  return { posts, hide, end };
}
```

`Row.jsx`

```jsx
import { useEffect, useState } from 'react';

const row = { height: 120 }; // tall enough to scroll

export function Row({ post, onHide }) {
  const [author, setAuthor] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch(`/api/authors/${post.authorId}`)
      .then((response) => response.json())
      .then((found) => setAuthor(found.name));
  }, [post.authorId]);

  return (
    <li style={row}>
      <h3>{post.title}</h3>
      <p>{author}</p>
      <button type="button" aria-pressed={saved} onClick={() => setSaved(!saved)}>Save</button>
      <button type="button" onClick={() => onHide(post.id)}>Hide</button>
    </li>
  );
}
```

`Feed.jsx`

```jsx
import { Row } from './Row.jsx';
import { useFeed } from './useFeed.js';

export function Feed() {
  const { posts, hide, end } = useFeed();
  return (
    <>
      <ul>
        {posts.map((post, index) => (
          <Row key={index} post={post} onHide={hide} />
        ))}
      </ul>
      <div ref={end}>Loading more</div>
    </>
  );
}
```

Write your comments before you open the findings. For each one, say what goes wrong, how you would show it and what you would change. There is also one line here that reviewers often flag and should not.

## Where it breaks in production

<details>
<summary>The findings, worst first</summary>

Each fault below was reproduced on 30 December 2026 with React 19.3.1 in Chromium and Firefox, against made up answers from the server, and the fixed files were run the same way.

1. **It never stops asking for pages.** The observer effect has no dependency list and no cleanup, so every render adds another observer and none is [disconnected](https://developer.mozilla.org/en-US/docs/Web/API/IntersectionObserver/disconnect). Each empty answer causes a render, which watches again, which asks again. The first load alone sent six or more page requests, and in some runs the test counted more than 150 for three pages of posts. Return `observer.disconnect()`, and stop watching once a page comes back empty.

2. **Saved posts move to another post.** The key is the position. Save the first post, hide it, and the next post now shows as saved, because React [kept the state for that position](https://react.dev/learn/rendering-lists). Use the post's id.

3. **Every row asks for its author.** Thirty rows made thirty author requests, all for the same name in this test. Ask for authors with the page, or cache them by id. This needs the server's help, so agree it with whoever owns the API.

4. **Nothing says the list ended or failed.** "Loading more" stays for ever, and a failed page is never reported. Give the end of the list three messages: loading, the end, and did not load, the last with a way to try again.

**Leave this alone.** `setPosts((old) => [...old, ...next])` copies the whole array for every page. It reads as wasteful, and it is not a problem at this size: copying 10,000 items took well under a tenth of a millisecond in Chromium and Firefox on a laptop. Rendering that many rows is the real limit, and it needs a different comment.

**The change, fixed**

`useFeed.js`

```js
import { useEffect, useRef, useState } from 'react';

export function useFeed() {
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [tries, setTries] = useState(0); // goes up when the reader asks again
  const [answer, setAnswer] = useState({ page: 0 }); // the last request heard back
  const end = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/posts?page=${page}&include=author`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Feed failed: ${response.status}`);
        return response.json();
      })
      .then((next) => {
        setPosts((old) => [...old, ...next]);
        setAnswer({ page, tries, count: next.length });
      })
      .catch(() => {
        if (!controller.signal.aborted) setAnswer({ page, tries, failed: true });
      });
    return () => controller.abort();
  }, [page, tries]);

  // Worked out while rendering, so it is never one render behind the page number.
  const state = answer.page !== page || answer.tries !== tries ? 'loading' : answer.failed ? 'failed' : answer.count ? 'ready' : 'done';

  useEffect(() => {
    if (state !== 'ready') return; // watch only when the next page can be asked for
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setPage(page + 1);
    });
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [page, state]);

  function hide(id) {
    setPosts((old) => old.filter((post) => post.id !== id));
  }

  const retry = () => setTries((n) => n + 1);

  return { posts, hide, end, state, retry };
}
```

`Row.jsx`

```jsx
import { useState } from 'react';

const row = { height: 120 }; // tall enough to scroll

export function Row({ post, onHide }) {
  const [saved, setSaved] = useState(false);
  return (
    <li style={row}>
      <h3>{post.title}</h3>
      <p>{post.author.name}</p>
      <button type="button" aria-pressed={saved} onClick={() => setSaved(!saved)}>Save</button>
      <button type="button" onClick={() => onHide(post.id)}>Hide</button>
    </li>
  );
}
```

`Feed.jsx`

```jsx
import { Row } from './Row.jsx';
import { useFeed } from './useFeed.js';

// A height, so that there is something to see: an empty box may never count as in view.
const marker = { minHeight: 24 };
const END = { loading: 'Loading more', ready: '', done: 'You have reached the end.', failed: 'More posts did not load.' };

export function Feed() {
  const { posts, hide, end, state, retry } = useFeed();
  return (
    <>
      <ul>
        {posts.map((post) => (
          <Row key={post.id} post={post} onHide={hide} />
        ))}
      </ul>
      <div ref={end} role="status" style={marker}>{END[state]}</div>
      {state === 'failed' && <button type="button" onClick={retry}>Try again</button>}
    </>
  );
}
```

</details>

## Trade-offs

A first attempt at the fix often keeps a `loading` flag that the fetch effect sets. That flag is one render behind: the observer effect runs in the same commit, still sees "ready", and asks for page 3 before page 2 has arrived, which aborts page 2. In sets of ten loads in Firefox, that version sometimes lost a page. The fixed hook works out the state while rendering, from the last page that answered.

The marker at the end has a minimum height. With no content it had no height, and Chromium never reported it as in view in this test.

Pages by number shift when a new post arrives at the top, so a post can come twice, with a duplicate key. A cursor from the last post seen avoids that, and is a change to agree with the server.

## Interview questions

### Why is an index a poor key here? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** React matches state to keys. Removing a row shifts every later position, so state stays with the position and lands on another post. An id moves with the post.

**Follow-ups**

- When is an index acceptable?
- What else breaks with it?

**Red flags**

- "It only matters for performance."
- A random key on each render.

</details>

### How would you show the author that there is a request problem? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Open the network panel, filter by the API, scroll to the end and wait. Count the requests. Then point at the effect with no dependencies and no cleanup.

**Follow-ups**

- How would you keep it from coming back?
- Why did it pass their manual test?

**Red flags**

- A comment with no way to see it.
- Adding a debounce over the top.

</details>

### The product wants this feed on every page. What do you ask before agreeing? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** How long sessions are, what happens to memory and position on going back, whether people need the footer, and who owns pagination on the server. Offer a shared component with the states built in, and a budget for requests per page view.

**Follow-ups**

- When would you use pages with numbers instead?
- What would you measure after release?

**Red flags**

- Agreeing with no question about the footer or Back.
- Proposing virtualisation before knowing the list length.

</details>

## Practise

**Exercise.** Before changing any code, write a test that loads the feed with three pages of data, scrolls to the end and counts page requests.

**Expected result.** The test expects four requests: three pages and one empty answer. The first version fails it.
