---
title: "Design an object store"
description: "Flat keys, a metadata layer apart from the bytes, multipart upload, checksums and parity against lost disks."
order: 25
checked: 2026-12-29
sources:
  - name: "Amazon S3: consistency"
    url: https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html
  - name: "Amazon S3: multipart upload limits"
    url: https://docs.aws.amazon.com/AmazonS3/latest/userguide/qfacts.html
  - name: "Amazon S3: checking object integrity"
    url: https://docs.aws.amazon.com/AmazonS3/latest/userguide/checking-object-integrity-upload.html
  - name: "Amazon S3 API: Object"
    url: https://docs.aws.amazon.com/AmazonS3/latest/API/API_Object.html
  - name: "Ceph: erasure code"
    url: https://docs.ceph.com/en/latest/rados/operations/erasure-code/
related:
  - system-design/large-file-upload
  - system-design/consistent-hashing
  - system-design/file-sync
---

## In brief

An object store keeps whole files under keys and serves them over HTTP. It splits into a metadata layer that knows where things are and a storage layer that holds bytes, and the two scale in different ways.

Interviewers listen for how an upload of many gigabytes survives a dropped connection, how a lost disk loses nothing and what a reader sees right after a write.

## How it works

- **Metadata.** A partitioned database maps bucket and key to the size, checksum and locations. Listing keys in order is its hardest job.
- **Bytes.** Storage nodes hold pieces. A write is acknowledged once enough of them are safe on separate machines and racks.
- **Multipart upload.** The client sends parts, retries only the ones that failed and then asks the store to assemble them. In Amazon S3 a part is 5 MiB to 5 GiB, except that the last may be smaller, with at most 10,000 parts.
- **Redundancy.** Either whole copies, or erasure coding: data pieces plus parity pieces from which lost ones are rebuilt.
- **Consistency.** S3 states strong read after write consistency for puts and deletes.

Save this as `store.mjs`.

```js
// Two ideas inside an object store: a checksum for a multipart upload, and parity that rebuilds a lost piece.
import { createHash } from 'node:crypto';

const md5 = (data) => createHash('md5').update(data).digest();
const file = Buffer.from('the quick brown fox jumps over the lazy dog!');
const parts = [file.subarray(0, 22), file.subarray(22)];

// The whole file's MD5, and the MD5 of the parts' MD5s with the part count.
console.log('whole file:', md5(file).toString('hex').slice(0, 12));
console.log('by parts:  ', `${md5(Buffer.concat(parts.map(md5))).toString('hex').slice(0, 12)}-${parts.length}`);

// Two data pieces and one parity piece, stored on three machines.
const xor = (a, b) => Buffer.from(a.map((byte, i) => byte ^ b[i]));
const pieces = [...parts, xor(parts[0], parts[1])];
for (const lost of [0, 1, 2]) {
  const [a, b] = pieces.filter((_, i) => i !== lost);
  console.log(`lost piece ${lost}, rebuilt:`, xor(a, b).equals(pieces[lost]));
}
console.log('bytes stored for', file.length, 'bytes of data:', pieces.reduce((n, p) => n + p.length, 0), '(two copies:', file.length * 2, 'three:', file.length * 3, ')');
```

It prints:

```text
whole file: 2f295dde77ed
by parts:   e63efdeef177-2
lost piece 0, rebuilt: true
lost piece 1, rebuilt: true
lost piece 2, rebuilt: true
bytes stored for 44 bytes of data: 66 (two copies: 88 three: 132 )
```

The two values differ although the bytes are the same: a value built from part hashes compares only with one built the same way from the same parts. The parity piece survives any one loss using 66 bytes. Two copies, which also survive one, use 88, and three, which survive two, use 132.

## Where it breaks in production

- **Treating the ETag as the file's MD5.** For an S3 multipart upload it is not, so a comparison with a local MD5 fails on a perfectly good file.
- **Abandoned uploads.** Parts that were never assembled are stored and billed until something removes them. Add a lifecycle rule.
- **Metadata written before the bytes are safe.** A reader finds a key that points at nothing.
- **Copies that fail together.** Three copies in one rack are lost with one power supply.
- **Silent corruption.** A disk returns wrong bytes without an error. Store checksums and scrub in the background.
- **A hot key or hot prefix.** Put a cache or a content delivery network in front.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Three copies | Simple reads and fast repair | Three times the space |
| Erasure coding | Less space for the same number of tolerated losses | Rebuilding reads several machines and uses processor time |
| One region | Cheaper, lower write delay | A region failure stops it |
| Copy to a second region | Survives a region | Lag, so the other side can be behind |

Small objects suit whole copies. Large, rarely changed ones suit erasure coding.

## Interview questions

### How do you upload a 50 GB file reliably from a browser or a server? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Multipart upload. I ask my backend for a signed URL for each part, upload several at once, keep which parts succeeded, retry only the failed ones and finish with a complete call that lists them. Unfinished uploads are removed by a rule.

**Follow-ups**

- What is the smallest part size you can use for this file?
- Where do you keep progress across a page reload?

**Red flags**

- Sends it through the application server in one request.
- Restarts from zero after an error.

</details>

### How do you know the object you stored is the one the user sent? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The client sends a checksum with each part and the store rejects a part that does not match. For the whole object S3 offers a composite checksum built from the part checksums, or a full object one for some algorithms. I store what was verified and check it again on read and in background scrubbing.

**Follow-ups**

- Why can the two kinds of checksum not be compared?
- What does TLS not protect you from here?

**Red flags**

- Compares the multipart ETag with an MD5 of the file.
- Relies on the network being reliable.

</details>

### Design durability for a new store on your own hardware. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I start from the failures to survive: disk, machine, rack, site. I spread pieces so that one failure domain holds no more than the parity can rebuild, repair as soon as a piece is lost because the risk is a second loss during repair, scrub to find silent damage, and measure time to repair as the number that drives durability.

**Follow-ups**

- Why does repair speed matter so much?
- What changes for small objects?

**Red flags**

- Quotes a number of nines with no failure model.
- Puts all copies behind one switch.

</details>

## Practise

**Exercise.** In the sample, make the second part one byte shorter with `file.subarray(22, -1)`. Which of the rebuilt lines still print true?

**Expected result.** Only lost piece 2. Rebuilding piece 0 gives 21 bytes where 22 are needed, and rebuilding piece 1 gives 22 where 21 are needed. Real stores pad pieces and record the true length.
