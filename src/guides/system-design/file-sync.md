---
title: "Design file sync"
description: "A system design round: split files into chunks, survive insertions, upload only what changed, keep versions, handle conflicts and protect privacy."
order: 17
checked: 2026-12-28
sources:
  - name: "A low bandwidth network file system (LBFS)"
    url: https://pdos.csail.mit.edu/papers/lbfs:sosp01/lbfs.pdf
  - name: "rsync: technical report"
    url: https://rsync.samba.org/tech_report/node2.html
related:
  - system-design/large-file-upload
  - system-design/collaborative-editing
  - backend/idempotency-keys
---

## In brief

Sync keeps the same files on several devices. Split each file into chunks named by their hash, send only the chunks the other side lacks, and record each version as a list of chunk names.

## How it works

- **Chunk store.** Chunks are saved under their hash, so identical ones are stored once.
- **Version record.** A file version is an ordered list of chunk hashes plus its parent version.
- **Fixed size chunks** are simple, but one inserted byte shifts every later boundary.
- **Content defined chunks** cut where a rolling fingerprint of the last few bytes matches a pattern, so cuts move with the content. LBFS does this, with chunks of about 8 KB on average and a minimum and maximum size.
- **rsync** solves it another way: it splits the old file into fixed blocks and slides a rolling checksum along the new one to find them at any offset.
- **Change feed.** Devices ask for everything after the last change they saw.
- **Upload order:** chunks first, then the version that names them.

Save this as `chunks.mjs`.

```js
// One character is added at the start of a file. How much has to be uploaded again?
import { createHash } from 'node:crypto';
const id = (chunk) => createHash('sha256').update(chunk).digest('hex');

const fixed = (text) => text.match(/[\s\S]{1,64}/g);

// Cut wherever the last few characters hash to a chosen value, so cuts travel with the content.
function byContent(text, window = 8, every = 64) {
  const chunks = [];
  let start = 0;
  for (let end = window; end <= text.length; end++) {
    if (createHash('sha256').update(text.slice(end - window, end)).digest().readUInt32BE(0) % every === 0) {
      chunks.push(text.slice(start, end));
      start = end;
    }
  }
  if (start < text.length) chunks.push(text.slice(start));
  return chunks;
}

let seed = 5;
const random = () => (seed = (seed * 48271) % 2147483647);
const before = Array.from({ length: 4000 }, () => 'abcdefghij'[random() % 10]).join('');
const after = 'X' + before;

for (const [name, cut] of [['fixed size', fixed], ['by content', byContent]]) {
  const stored = new Set(cut(before).map(id));
  const chunks = cut(after);
  const upload = chunks.filter((c) => !stored.has(id(c)));
  console.log(`${name}: upload ${upload.length} of ${chunks.length} chunks`);
}
```

It prints:

```text
fixed size: upload 63 of 63 chunks
by content: upload 1 of 57 chunks
```



## Where it breaks in production

- **Two offline edits.** Accept a version only if its parent is still current, else keep both.
- **Deletes that come back** because no record says the file was removed.
- **A version pointing at a missing chunk** after a crash or an early cleanup.
- **Cleanup removing a chunk** another file still uses.
- **Leaking through deduplication.** "I already have that" across accounts reveals what others hold, so limit its scope.
- **Renames** treated as delete plus upload.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Whole file upload | Simple | Sends everything each time |
| Fixed chunks | Good for appends | Insertions resend the rest |
| Content defined chunks | Survives insertions | Computation and variable sizes |
| Smaller chunks | Finer savings | More metadata and requests |

## Interview questions

### Design a file sync service. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Separate metadata from chunk storage, hash chunks, commit versions after chunks exist, give devices a change feed, detect conflicts by parent version and plan cleanup of unused chunks.

**Follow-ups**

- How big are chunks?
- What happens offline?

**Red flags**

- Uploading whole files
- Last write wins with no copy

</details>

### A user inserts a line at the top of a large file. What is uploaded? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** With fixed chunks, all of it. With content defined chunks, only the chunk around the edit, because later boundaries are set by content and stay where they were.

**Follow-ups**

- How are boundaries chosen?
- Why set a maximum?

**Red flags**

- Assuming only one line is sent
- No mention of boundaries

</details>

### Two devices change the same file. What do you do? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Accept the first. The second has a stale parent, so save it as a conflict copy and tell the user. Merge only formats you understand.

**Follow-ups**

- Why not use timestamps?
- What about folders?

**Red flags**

- Trusting device clocks
- Silently dropping one

</details>

## Practise

**Exercise.** In `chunks.mjs`, add the character at the end instead: `const after = before + 'X';`.

**Expected result.** Both methods upload one chunk. Fixed size chunks are fine for files that only grow at the end, such as logs.
