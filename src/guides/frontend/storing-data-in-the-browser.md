---
title: "Storing data in the browser: what to use and what you can lose"
description: "localStorage blocks and holds strings. IndexedDB is asynchronous and has transactions. Both can be full, and data can be deleted without asking you."
order: 55
checked: 2026-12-29
sources:
  - name: "MDN, Storage quotas and eviction criteria"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
  - name: "MDN, Web Storage API"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API
  - name: "MDN, Using IndexedDB"
    url: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB
  - name: "MDN, Origin private file system"
    url: https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system
cases: [local-storage-quota, indexeddb-offline-cache, offline-queue-sync]
book: [23-tokens-and-storage, 33-offline-sync-conflicts]
related: [frontend/files-in-the-browser, frontend/production-debugging]
---

## In brief

A browser offers several places to keep data. They differ in size, in whether they block the page, and in what happens when space runs out. Treat all of them as copies you can lose.

## How it works

### localStorage and sessionStorage

Keys and values are strings. Calls are synchronous, so your script waits for each one. Each holds up to 5 MiB per origin, and a write past that throws `QuotaExceededError`. In private browsing, stored data is usually deleted when the private session ends.

### IndexedDB

Asynchronous, and it stores objects, not only strings. All reading and writing happens in a transaction, which stays active only while you keep making requests on it. Wait for something else, such as `fetch`, and it is no longer usable. The structure can only change during an upgrade to a higher version, and another tab holding the old version can block that.

### Files and responses

The Cache API stores request and response pairs. The origin private file system stores files that the person does not see in their own folders, and offers fast synchronous access inside a dedicated worker.

### When data goes

By default the browser may delete stored data when the device is short of space, starting with the origin used least recently, and it deletes all of that origin's data together. `navigator.storage.persist()` asks to be left out. Safari, with cross site tracking prevention on, also deletes data created by script for an origin with no interaction in the last seven days of browser use.

## Where it breaks in production

- An object is saved without `JSON.stringify` and comes back as `[object Object]`.
- A write throws because storage is full, nothing catches it, and the rest of the handler never runs.
- A transaction is opened, then the code awaits a request to the server, then writes. The write fails.
- An old tab holds the database open and the new release waits on its upgrade.
- Offline drafts are treated as saved, and a person returns weeks later to find them gone.

## Trade-offs

- localStorage is a few lines of code and good for a small preference. It blocks, and any script on your origin can read it.
- IndexedDB takes more code and handles large and structured data without blocking.
- Asking for persistence may be refused. Firefox asks the person, while Safari and most Chromium browsers decide without a prompt.

## Interview questions

### You save an object to localStorage and read back `[object Object]`. Why? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Web Storage holds strings, so the object was converted with its default `toString`. Serialise it with `JSON.stringify` and parse it on the way out.

**Follow-ups**

- What does that lose?
- What if the stored text is not valid JSON?

**Red flags**

- Saying localStorage stores objects
- Parsing with no error handling

</details>

### A write to IndexedDB fails after you added an `await fetch()` before it. Why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** The transaction stopped being active once the code returned to the event loop with no request pending on it. Fetch first, then open the transaction and write.

**Follow-ups**

- How would you handle many records?
- When is the write really done?

**Red flags**

- Keeping one transaction open for the life of the app
- Blaming the browser

</details>

### Design drafts that survive being offline. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Keep them in IndexedDB, ask for persistence, show clearly what has not reached the server, send it as soon as possible, catch quota errors, and handle upgrades by closing the old connection on `versionchange` and telling that tab to reload.

**Follow-ups**

- What happens with two tabs?
- How do you resolve a conflict?

**Red flags**

- Treating local storage as the only copy
- No plan for a full disk

</details>

## Practise

**Exercise.** Five things people assume about storage. Predict each line before you run it. It needs `npm i playwright` and `npx playwright install chromium`. Save as `store.cjs` and run `node store.cjs`.

```js
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  // A made up origin, served from here, so storage has somewhere to live.
  await page.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: '<p>app</p>' }));
  await page.goto('http://app.test/');

  console.log(await page.evaluate(async () => {
    const out = {};
    localStorage.setItem('count', 5);
    localStorage.setItem('user', { name: 'Ada' });
    out.typeOfCount = typeof localStorage.getItem('count');
    out.user = localStorage.getItem('user');

    try {
      for (let i = 0; i < 20; i += 1) localStorage.setItem(`big${i}`, 'x'.repeat(1024 * 1024));
    } catch (e) {
      out.full = e.name;
    }
    localStorage.clear();

    const done = (request) => new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const first = indexedDB.open('notes', 1);
    first.onupgradeneeded = () => first.result.createObjectStore('notes', { keyPath: 'id' });
    const db = await done(first);

    const notes = db.transaction('notes', 'readwrite').objectStore('notes');
    await new Promise((resolve) => setTimeout(resolve, 0)); // any wait that is not this database
    try {
      notes.put({ id: 1 });
      out.lateWrite = 'saved';
    } catch (e) {
      out.lateWrite = e.name;
    }

    // Version 2 is asked for while the version 1 connection is still open.
    const upgrade = (close) => new Promise((resolve) => {
      db.onversionchange = close ? () => db.close() : null;
      const next = indexedDB.open('notes', close ? 3 : 2);
      next.onblocked = () => {
        out.oldTabKeptOpen = 'blocked';
        db.close();
      };
      next.onsuccess = () => {
        next.result.close();
        resolve();
      };
    });
    await upgrade(false);
    return out;
  }));
  await browser.close();
})();
```

**Expected result.** The number comes back with type `string`. The object comes back as `[object Object]`. Filling storage ends in `QuotaExceededError`. Writing after an unrelated wait gives `TransactionInactiveError`. Asking for version 2 while version 1 is open reports `blocked`.
