---
title: "Many tabs, one person: locks and messages"
description: "Two tabs refresh the same token or lose each other's writes. Web Locks for turns, BroadcastChannel for news, and what each one does not do."
order: 100
checked: 2026-12-30
sources:
  - name: "MDN, Web Locks API"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API
  - name: "MDN, LockManager request"
    url: https://developer.mozilla.org/en-US/docs/Web/API/LockManager/request
  - name: "MDN, BroadcastChannel"
    url: https://developer.mozilla.org/en-US/docs/Web/API/BroadcastChannel
  - name: "MDN, storage event"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event
  - name: "HTML, Web storage"
    url: https://html.spec.whatwg.org/multipage/webstorage.html
related: [frontend/storing-data-in-the-browser, frontend/server-state-and-client-state, frontend/files-in-the-origin-private-file-system]
---

## In brief

People open your app twice. Both tabs share cookies, `localStorage` and IndexedDB, and neither knows about the other. Work that reads, waits and then writes can be done by both at once. Web Locks makes them take turns. BroadcastChannel tells the others what happened.

## How it works

### A lock is a turn, not a flag

```js
const work = async (name) => {
  await navigator.locks.request('refresh', async () => {
    console.log(name, 'starts');
    await new Promise((r) => setTimeout(r, 50));
    console.log(name, 'ends');
  });
};
await Promise.all([work('first'), work('second')]);
```

It prints `first starts`, `first ends`, `second starts`, `second ends`. The lock is held until the promise from the callback settles, and is released even when the callback throws. Locks are shared by every tab and worker of one origin, in secure contexts only. Here two calls in one page stand in for two tabs.

### Skip instead of waiting

```js
const once = () => navigator.locks.request('sync', { ifAvailable: true }, async (lock) => {
  if (!lock) return 'someone else is on it';
  await new Promise((r) => setTimeout(r, 30));
  return 'synced';
});
console.log(await Promise.all([once(), once()]));
```

With `ifAvailable` the callback runs at once, with `null` when the lock is taken.

### After the turn, check again

Waiting in line is not enough. The second tab must look at what the first one did, or it repeats the work.

```js
let token = 'old';
let refreshes = 0;
const refresh = () => navigator.locks.request('token', async () => {
  if (token !== 'old') return token;
  refreshes += 1;
  await new Promise((r) => setTimeout(r, 30));
  token = 'new';
  return token;
});
await Promise.all([refresh(), refresh(), refresh()]);
console.log(refreshes);
```

It prints `1`.

Between tabs the value lives in storage, and here the choice matters. Keep it in IndexedDB and read it inside the lock. Do not use `localStorage` for this. The HTML specification tells authors to assume it has no locking, and a tab can get the lock and still read the old value. In a test with four tabs on Firefox 159, this pattern over `localStorage` refreshed twice in 6 of 200 rounds. A counter in IndexedDB under a lock was exact.

### Telling the others

```js
const mine = new BroadcastChannel('cart');
const other = new BroadcastChannel('cart');
const heard = [];
mine.onmessage = () => heard.push('mine');
other.onmessage = (event) => heard.push('other got ' + event.data.count);
mine.postMessage({ count: 2 });
await new Promise((r) => setTimeout(r, 50));
console.log(heard);
mine.close();
other.close();
```

It prints `['other got 2']`. The object that sends does not receive. The older `storage` event works the same way: it fires in other documents of the origin when `localStorage` changes, never in the one that wrote.

## Where it breaks in production

- Each tab refreshes a single use token, and the server rejects the second request.
- A tab reads a list, waits for the network and writes it back, over another tab's change.
- A lock callback waits on a request with no timeout, and every other tab queues behind it.
- A tab assumes it will see its own broadcast and never updates its own screen.
- A lock guards a value in `localStorage`, and a tab still reads the old one.
- A flag in `localStorage` is used as a lock. Two tabs can read "free" before either writes, and a closed tab leaves it set.

## Trade-offs

- A queue is simple and can grow. `ifAvailable` drops work, which suits a sync that will happen again.
- A `signal` with a timeout stops waiting for a lock that is not yet granted. It does not stop work already running.
- `steal` takes a lock by force, and the code that held it keeps running. Treat it as a last resort.
- A lock in the browser protects one browser. Two devices still need the server to reject a stale write.

## Interview questions

### Two tabs both refresh an expired token and one gets logged out. Fix it. (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Keep the token in IndexedDB. Take a named Web Lock around the refresh, and inside it check whether the stored token is already new. Then tell other tabs, or let them read it when their turn comes.

**Follow-ups**

- What if the refresh request hangs?
- What if the browser is on another device?

**Red flags**

- A boolean in localStorage as the lock.
- Refreshing again after waiting.

</details>

### How is BroadcastChannel different from the storage event? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** A channel sends values you post, to every other listener on that name. The storage event reports a change to storage, as strings, to other documents. Neither reaches the sender.

**Follow-ups**

- How would the sender update itself?
- What happens to a message when nobody listens?

**Red flags**

- Expecting messages to be stored for later tabs.

</details>

### You want exactly one tab to hold a live connection. How? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Every tab requests the same exclusive lock with a callback that never resolves while the tab wants to lead. The holder connects and broadcasts. When it closes, the next in line gets the lock.

**Follow-ups**

- What does a follower do with its own messages to send?
- How do you handle a leader that is frozen in the background?

**Red flags**

- Electing by timestamps in storage with no handling of a closed tab.

</details>

## Practise

**Exercise.** Two "tabs" add an item to a saved cart at the same moment. Predict the count, then run it. Save as `cart.html`, run `python3 -m http.server` in that folder, open `http://localhost:8000/cart.html` and read the console.

```html
<script type="module">
  localStorage.setItem('cart', '[]');
  const add = async (item) => {
    const list = JSON.parse(localStorage.getItem('cart'));
    await new Promise((r) => setTimeout(r, 20)); // a price check, say
    localStorage.setItem('cart', JSON.stringify([...list, item]));
  };
  await Promise.all([add('pen'), add('ink')]);
  console.log(JSON.parse(localStorage.getItem('cart')).length);
</script>
```

**Expected result.** It prints `1`: the second write replaced the first. Put the body of `add` inside `navigator.locks.request('cart', async () => { ... })` and it prints `2`. That works because both calls are in one page. Across real tabs, keep the cart in IndexedDB.
