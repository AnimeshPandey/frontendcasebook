---
title: "Design progress for a long task: say only what you know"
description: "A progress bar needs a total in the same units as the count. Why a download can reach 1081 percent, how uploads report and what to announce."
order: 84
checked: 2026-12-30
sources:
  - name: "HTML: the progress element"
    url: https://html.spec.whatwg.org/multipage/form-elements.html#the-progress-element
  - name: "MDN: XMLHttpRequest upload, for upload progress"
    url: https://developer.mozilla.org/en-US/docs/Web/API/XMLHttpRequest/upload
  - name: "MDN: the Content-Length header"
    url: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Length
  - name: "WCAG 2.2: status messages"
    url: https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html
cases: [fake-loading-progress, peak-end-loading-states, chronoception-wait-modal, toast-stack-limit]
book: []
related: [frontend/design-a-file-upload, frontend/design-a-toast]
---

## In brief

Show a filling bar only when you know how much there is and how much is done, counted the same way. Otherwise say what is happening and let the person carry on or cancel.

## How it works

### The element

```html
<label for="export">Exporting 4,000 rows</label>
<progress id="export" max="4000" value="1200">1,200 of 4,000</progress>
```

With no `value` attribute the bar is indeterminate: something is happening and the amount left is unknown. The label says what it is.

### Downloads

A response body read as a stream gives you the bytes after the browser has decompressed them. `Content-Length` counts the bytes that were sent. For a compressed response the two do not match, and dividing one by the other overshoots. Have the server send the decoded size in its own header, or count something both sides agree on, such as items. Across origins the server also has to list that header in `Access-Control-Expose-Headers`, or the page cannot read it.

### Uploads

`fetch` has no upload progress event. `XMLHttpRequest` reports it through `xhr.upload`. When the last byte is sent the server may still be working, so change the message to "Processing" rather than sit at 100 percent.

### Work on the server

For work that takes minutes, the server creates a job and returns its id. The page asks for the job's state, and can ask again after a reload or from another device. Give the job its own page or a place in a list, and a Cancel that says what will be kept.

### Telling people

Announce the start, a few milestones and the end, in a status message. Do not announce every percent. If the person has moved on, show the result where they will find it, not only in a toast that disappears.

## Where it breaks in production

- The bar passes 100 percent on compressed responses.
- A made up bar climbs to 99 and stays there.
- The upload reaches 100 percent and nothing happens for a minute.
- Reloading the page loses all trace of a running export.
- There is no way to stop it, so people start a second one.
- A screen reader reads every percentage.

## Trade-offs

- An exact bar needs the server to know the total. A count of items done is often easier and honest.
- A modal stops double starts and holds the person hostage. A background job needs a place to report.
- Asking for job state every few seconds is simple. A pushed stream is faster to report and more to run.

## Interview questions

### When is a spinner better than a bar? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** When the total is unknown or the wait is very short. A bar promises a measure. Without one, say what is being done, and if it may be long say so.

**Follow-ups**

- What do you show for a 200 millisecond wait?
- How do you mark up an unknown amount?

**Red flags**

- Invents a percentage to look busy.
- Uses a full screen spinner for a background task.

</details>

### Show download progress for a large report. (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Read the body as a stream and count. Take the total from a source in the same units, since compression makes `Content-Length` wrong for this. Fall back to bytes received with no percentage. Offer cancel with an abort signal, and think about memory: a plain link lets the browser stream to disk.

**Follow-ups**

- Why did it show 1000 percent?
- What if the server streams with no length?

**Red flags**

- Loads the whole file into memory without asking how big it is.
- Divides decoded bytes by the sent length.

</details>

### Design exports that take up to ten minutes. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** A job with an id, a state and a count, stored on the server. Starting is idempotent, so a double click makes one job. The page polls or listens, survives reload, and the finished file is in a list with an expiry and a permission check. Say what failure looks like and whether a retry resumes.

**Follow-ups**

- Who may download the file?
- What happens if a deploy stops the worker halfway?

**Red flags**

- Keeps the job only in the browser.
- Holds one HTTP request open for ten minutes.

</details>

## Practise

**Exercise.** A server sends compressed JSON with its length. The code divides what it has read by that length. Predict the last percentage. Save as `progress.mjs` and run `node progress.mjs`.

```js
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';

const body = gzipSync(JSON.stringify(Array.from({ length: 20_000 }, (_, i) => ({ id: i, state: 'ready' }))));
const server = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'application/json', 'content-encoding': 'gzip', 'content-length': body.length });
  res.end(body);
});
await new Promise((done) => server.listen(0, done));

const response = await fetch(`http://localhost:${server.address().port}/`);
const total = Number(response.headers.get('content-length'));
let received = 0;
for await (const chunk of response.body) received += chunk.length;
console.log('Content-Length', total);
console.log('bytes read    ', received);
console.log('percent       ', Math.round((received / total) * 100));
server.close();
```

**Expected result.** In Node 24.24.0 the length is 52616, the bytes read are 568891 and the percentage is 1081. Chromium and Firefox gave the same three numbers for the same response. The exact sizes depend on the compressor.
