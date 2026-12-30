---
title: "The origin private file system"
description: "Real files inside the browser for large or often changed data: how to write them safely, what a worker adds, and when the browser may delete them."
order: 101
checked: 2026-12-30
sources:
  - name: "MDN, Origin private file system"
    url: https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system
  - name: "MDN, createWritable"
    url: https://developer.mozilla.org/en-US/docs/Web/API/FileSystemFileHandle/createWritable
  - name: "MDN, createSyncAccessHandle"
    url: https://developer.mozilla.org/en-US/docs/Web/API/FileSystemFileHandle/createSyncAccessHandle
  - name: "MDN, Storage quotas and eviction criteria"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
related: [frontend/storing-data-in-the-browser, frontend/files-in-the-browser, frontend/work-shared-by-many-tabs]
---

## In brief

The origin private file system (OPFS) gives a site its own folder that the person cannot see. It suits data you read or change in pieces: a video draft, an offline database, a large download. It is still browser storage, so it has a quota and it can be cleared.

## How it works

### Write, close, then it exists

```js
const root = await navigator.storage.getDirectory();
const handle = await root.getFileHandle('draft.txt', { create: true });
const writable = await handle.createWritable();
await writable.write('first version');
console.log((await handle.getFile()).size);
await writable.close();
console.log(await (await handle.getFile()).text());
await root.removeEntry('draft.txt');
```

It prints `0`, then `first version`. Writes go to a temporary copy and replace the file at `close`. A crash before that leaves the old content.

### Appending takes two options

```js
const root = await navigator.storage.getDirectory();
const handle = await root.getFileHandle('log.txt', { create: true });
let writable = await handle.createWritable();
await writable.write('one\n');
await writable.close();

writable = await handle.createWritable({ keepExistingData: true });
await writable.seek((await handle.getFile()).size);
await writable.write('two\n');
await writable.close();
console.log(await (await handle.getFile()).text());
await root.removeEntry('log.txt');
```

Without `keepExistingData` the writer starts from an empty file. With it, the position still starts at 0, so seek to the end. The log then holds both lines.

### A worker gets synchronous access

```js
const source = `onmessage = async () => {
  const root = await navigator.storage.getDirectory();
  const handle = await root.getFileHandle('data.bin', { create: true });
  const access = await handle.createSyncAccessHandle();
  access.truncate(0);
  access.write(new Uint8Array([1, 2, 3, 4]), { at: 0 });
  access.flush();
  const two = new Uint8Array(2);
  access.read(two, { at: 2 });
  postMessage([access.getSize(), ...two]);
  access.close();
  await root.removeEntry('data.bin');
};`;
const worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
const answer = new Promise((resolve) => { worker.onmessage = (event) => resolve(event.data); });
worker.postMessage('go');
console.log(await answer);
worker.terminate();
```

It prints `[4, 3, 4]`: the size, then the two bytes read from the middle. A sync access handle exists only in dedicated workers. It reads and writes at any position without loading the file, and by default holds an exclusive lock on it until `close`.

### How long it stays

Storage is best effort by default: a browser short of space may delete an origin's data. `navigator.storage.persist()` asks to be exempt, and `navigator.storage.estimate()` reports usage and quota. MDN also says Safari, with cross-site tracking prevention on, deletes script created data for a site with no interaction in the last seven days of Safari use. Clearing site data removes everything.

## Where it breaks in production

- A writer is never closed, so the file stays as it was.
- A second tab opens a sync access handle on a file that is already held, and it throws.
- Code appends without seeking and overwrites the start of the file.
- The only copy of someone's work is in OPFS, and the browser clears it.
- A `QuotaExceededError` from a large write is not caught, and the app reports success.

## Trade-offs

- OPFS suits big binary data and in place changes. IndexedDB suits records you look up by key.
- `createWritable` works on the main thread and replaces the file on close. Safari has it only from version 26, so older versions need the worker route. A sync handle is faster for many small changes and needs a worker.
- Persistent storage is a request, and the browser may refuse. Keep a server copy of anything that matters.

## Interview questions

### Where would you keep a 2 GB video being edited offline? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** OPFS, edited from a worker with a sync access handle, after checking the quota and asking for persistence. Upload in the background so the browser is not the only copy.

**Follow-ups**

- What if the quota is too small?
- How do two tabs avoid editing the same file?

**Red flags**

- localStorage, or one giant value in memory.

</details>

### You wrote to a file and reading it gives the old content. Why? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** The writable stream was not closed. Changes appear in the file at close.

**Follow-ups**

- What does a crash before close leave?
- What does abort do?

**Red flags**

- Adding a delay before reading.

</details>

### Is data in OPFS safe to treat as saved? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** No. It is subject to quota and eviction, and the person can clear it. Say it is saved on this device until it is synced, and ask for persistent storage.

**Follow-ups**

- How would you detect that it was cleared?
- What do you tell the person?

**Red flags**

- Saying a private file system cannot be deleted.

</details>

## Practise

**Exercise.** A second line is added to a file. Predict what the file holds. Save as `log.html`, run `python3 -m http.server`, open `http://localhost:8000/log.html` and read the console.

```html
<script type="module">
  const root = await navigator.storage.getDirectory();
  const handle = await root.getFileHandle('notes.txt', { create: true });

  const first = await handle.createWritable();
  await first.write('milk\n');
  await first.close();

  const next = await handle.createWritable({ keepExistingData: true });
  await next.write('tea\n');
  await next.close();

  console.log(JSON.stringify(await (await handle.getFile()).text()));
</script>
```

**Expected result.** It prints `"tea\n\n"`. The second write started at position 0 and covered most of the first line. Add `await next.seek((await handle.getFile()).size)` before writing, and it prints `"milk\ntea\n"`.
