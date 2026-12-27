---
title: Design large file upload
description: "Send big files straight to object storage in parts, resume after a failure and check what arrived before you trust it."
order: 5
checked: 2026-12-27
sources:
  - name: "Amazon S3: Multipart upload"
    url: https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpuoverview.html
  - name: "Amazon S3: Multipart upload limits"
    url: https://docs.aws.amazon.com/AmazonS3/latest/userguide/qfacts.html
  - name: "Amazon S3: Presigned URLs"
    url: https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html
related:
  - backend/node-streams-backpressure
  - backend/ssrf-and-outbound-requests
  - backend/webhooks-and-outbox
---

## In brief

A person picks a two gigabyte video on a train. One request may well not survive, and your application server should not carry the bytes. Upload in parts, straight to storage, and be able to carry on.

## How it works

The browser asks your server to start an upload. The server checks who is asking, records the upload and returns short lived signed addresses. The browser sends each part straight to storage. When all are there, the server completes the upload, checks it and only then makes the file available.

S3 allows up to 10,000 parts of 5 MiB to 5 GiB each, with no minimum for the last one. Parts can be sent in any order and one that fails can be sent again alone.

Save this as `upload.mjs`:

```js
const MIB = 1024 * 1024;

// The smallest part size that is allowed and keeps within 10,000 parts.
export const partSizeFor = (bytes) => Math.max(5 * MIB, Math.ceil(bytes / 10_000));

export async function upload(file, { partSize, list, put, complete, attempts = 3 }) {
  const done = new Set(await list()); // what storage already has
  const total = Math.ceil(file.length / partSize);
  for (let number = 1; number <= total; number++) {
    if (done.has(number)) continue;
    const part = file.slice((number - 1) * partSize, number * partSize);
    for (let attempt = 1; ; attempt++) {
      try {
        await put(number, part);
        break;
      } catch (error) {
        if (attempt >= attempts) throw error;
      }
    }
  }
  return complete(total);
}
```

Save this as `upload-check.mjs`:

```js
import { upload, partSizeFor } from './upload.mjs';

const parts = new Map();
let offline = true;
const sent = [];
const storage = {
  partSize: 3,
  list: async () => [...parts.keys()],
  put: async (number, part) => {
    sent.push(number);
    if (offline && number === 3) throw new Error('network lost');
    parts.set(number, part);
  },
  complete: async (total) => Array.from({ length: total }, (_, i) => parts.get(i + 1)).join(''),
};
await upload('abcdefghij', storage).catch((e) => console.log(e.message, 'after sending', sent.join(' ')));
offline = false;
sent.length = 0;
console.log(await upload('abcdefghij', storage), 'by sending only', sent.join(' '));
console.log('part size for 100 GiB:', (partSizeFor(100 * 1024 ** 3) / 1024 ** 2).toFixed(2), 'MiB');
```

It prints:

```text
network lost after sending 1 2 3 3 3
abcdefghij by sending only 3 4
part size for 100 GiB: 10.24 MiB
```

This sample assumes the same file and the same part size on the second run. Store both, with a way to recognise the file such as size, date and checksums, and check them before resuming. A real client also sends parts in parallel and waits longer between attempts.

S3 returns an ETag for each part, and completing the upload needs every number with its ETag. Record them as parts finish. S3 says to use its list of parts only for checking, and it returns at most 1,000 per request.

## Where it breaks in production

### Unfinished uploads cost money

Parts stay stored until the upload is completed or aborted. Set a lifecycle rule that aborts old ones.

### The signed address is shared

Anyone who has it can use it until it expires, and an upload can replace an existing object with the same key. Keep it short lived, choose the key on the server and limit who can ask.

### The file is not what it claims

The browser's content type and name are input, and a signed part address may not enforce your size limit. Check size and contents after upload, scan if your risk needs it and serve from a separate origin.

### Nobody asks to complete it

The tab closes before telling your server, so every part sits there and no file exists. Sweep for unfinished uploads that have all their parts, then complete or abort them.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Through your server | Simple checks in one place | Bandwidth, memory and long requests |
| Direct to storage | Scales and saves servers | Signing, cross origin rules and later checks |
| Small parts | Little is resent | More requests and more bookkeeping |
| Large parts | Fewer requests | Slow connections lose more |

## Interview questions

### Why not post the file to your API? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It ties up a server for the whole transfer, hits body size and time limits and cannot resume. Let storage receive the bytes and keep your server for permission and records.

**Follow-ups**

- What must the server still check?

**Red flags**

- Reading the whole file into memory.

</details>

### The upload stops at 90%. What does your design do? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Parts already stored stay. The client asks your server which ones are recorded, confirms it has the same file and sends the rest with fresh signed addresses if the old ones expired.

**Follow-ups**

- What if the page was reloaded?

**Red flags**

- Starting again from zero.

</details>

### Make the upload safe for untrusted users. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The server chooses the key, limits size and count per person, signs narrowly and briefly, keeps new files private until checked, processes them in an isolated worker, serves them from another origin with safe headers and removes abandoned ones.

**Follow-ups**

- How do you handle a file that fails the scan after being shared?

**Red flags**

- Trusting the file extension.

</details>

## Practise

**Exercise.** Make `upload` send up to three parts at once without losing the resume behaviour.

**Expected result.** The same final text, and a failure still leaves the successful parts to be skipped next time.
