---
title: "Design a file upload that survives a bad connection"
description: "Check the file early, show real progress, send large files in parts that can be resumed, and let the server be the judge of what arrived."
order: 69
checked: 2026-12-29
sources:
  - name: "MDN, Blob.slice"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Blob/slice
  - name: "MDN, XMLHttpRequest upload"
    url: https://developer.mozilla.org/en-US/docs/Web/API/XMLHttpRequest/upload
  - name: "tus: resumable upload protocol"
    url: https://tus.io/protocols/resumable-upload
cases: [multimodal-upload-preview]
book: [166-resumable-uploads]
related: [system-design/large-file-upload, frontend/files-in-the-browser, frontend/cancelling-async-work]
---

## In brief

Sending a file is easy to demo and hard to finish. Phones lose signal, tabs close and a 2 GB video cannot start again from zero.

## How it works

### Before sending

Check size and type to fail fast, and treat the check as a courtesy: the server has to check again. Show what was chosen and let it be removed.

### Progress

`fetch` gives no upload progress event. `XMLHttpRequest` does, on `xhr.upload`. With parts you can also count the parts the server has confirmed.

### Parts

`file.slice(start, end)` makes a piece without reading the whole file. Send each with its number, and ask the server which it has before resuming. tus is an open protocol for resuming: it asks how many bytes the server has and sends from there.

### Finishing

A last request asks the server to assemble and verify. Only then is the upload done. Offer cancel at every step and tell the server, so parts are cleaned up.

## Where it breaks in production

- A retry starts a large file from the beginning.
- The bar reaches 100 percent and the request then fails.
- The page is closed and nothing says the upload was lost.
- A file named `.jpg` is something else, and the server trusted the name.
- Ten files upload at once and each is slow enough to time out.

## Trade-offs

- One request is simple and loses everything on failure.
- Parts resume and need server state and cleanup.
- Uploading straight to storage saves your servers and needs signed, limited addresses.

## Interview questions

### How do you show upload progress? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** With `XMLHttpRequest` and a `progress` listener on `xhr.upload`, or by counting confirmed parts. Show the file name, a percentage and a cancel button.

**Follow-ups**

- Why can the bar finish before the upload does?
- How do you cancel?

**Red flags**

- Animates a fake bar.
- Assumes fetch reports it.

</details>

### Users on trains cannot upload videos. What do you change? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Split into parts, keep the upload id, ask the server which parts it has and send the rest, retry each part with a delay, and keep going after the page returns if the person picks the same file again.

**Follow-ups**

- How do you know it is the same file?
- How large should a part be?

**Red flags**

- Raises the timeout.
- Stores the whole file as text in localStorage.

</details>

### Design uploads for a product that accepts any file. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Signed upload addresses with size limits, parts and resume, server side type checking and scanning before anyone else can open a file, quotas, cleanup of abandoned parts, and serving user files from a separate origin.

**Follow-ups**

- What can a malicious file do?
- What do you log?

**Red flags**

- Trusts the content type from the browser.
- Serves uploads from the app origin.

</details>

## Practise

**Exercise.** Predict the four lines. It needs only Node. Save as `upload.mjs` and run `node upload.mjs`.

```js
const file = new Blob([new Uint8Array(10_000_000)]);
const size = 4 * 1024 * 1024;

const parts = [];
for (let start = 0; start < file.size; start += size) parts.push(file.slice(start, start + size));
console.log('1.', parts.length, parts.map((p) => p.size).join(' '));

// The server says which parts it already has; only the rest are sent.
const have = new Set([0]);
const todo = parts.map((_, i) => i).filter((i) => !have.has(i));
console.log('2.', todo.join(' '));

const sent = [...have].reduce((sum, i) => sum + parts[i].size, 0);
console.log('3.', `${Math.floor((100 * sent) / file.size)}%`);

const sha = async (blob) => Buffer.from(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())).toString('hex').slice(0, 8);
// Two parts with the same bytes have the same hash, so a hash alone does not say which part it is.
console.log('4.', (await sha(parts[0])) === (await sha(parts[1])), (await sha(new Blob(parts))) === (await sha(file)));
```

**Expected result.** `3 4194304 4194304 1611392`: two full parts and a remainder. `1 2` still to send. `41%` done. `true true`: the first two parts have identical bytes and so the same hash, and the joined parts hash like the file.
