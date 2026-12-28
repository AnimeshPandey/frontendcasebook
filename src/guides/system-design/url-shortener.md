---
title: "Design a link shortener"
description: "The classic design round done properly: codes, collisions, the redirect status, the read path, analytics and abuse."
order: 8
checked: 2026-12-28
sources:
  - name: "RFC 9110: redirection status codes"
    url: https://www.rfc-editor.org/rfc/rfc9110.html#name-redirection-3xx
  - name: "Node.js: crypto"
    url: https://nodejs.org/api/crypto.html
related:
  - system-design/capacity-estimates
  - system-design/rate-limiter
  - backend/caching-and-stampedes
  - backend/key-value-data-modelling
  - backend/ssrf-and-outbound-requests
---

## In brief

A short code points to a long address. Reads far outnumber writes, so the redirect has to be fast and dull. The interesting parts are how codes are made, which redirect status you send, and what strangers will use the service for.

## How it works

- **Code.** Seven characters from 62 give about 3.5 million million codes. Draw them with a secure random generator, so that the next one cannot be guessed, and let a unique constraint catch a repeat.
- **Store.** One row per code with the address, the owner and an expiry. Every read is by code.
- **Redirect.** `301` says the address has moved for good and a browser may cache it. `302` says it is temporary. To count visits or change the destination, use `302`.
- **Cache.** Put popular codes in a cache in front of the store, including a short lived answer for codes that do not exist.
- **Count.** Record a visit in a queue after answering, so that analytics never slows or breaks the redirect.

Save this as `codes.mjs`.

```js
// How often a random code is taken, and what to do when it is.
for (const length of [6, 7]) {
  const codes = 62 ** length;
  const chance = (1e9 / codes) * 100;
  console.log(`${length} characters: ${codes.toExponential(1)} codes, a new one is taken ${chance.toFixed(4)}% of the time`);
}

function create(table, url, next) {
  let code;
  let tries = 0;
  do {
    code = next();
    tries += 1;
  } while (table.has(code)); // in a database: a unique constraint, and try again
  table.set(code, url);
  return `${code} after ${tries} ${tries === 1 ? 'try' : 'tries'}`;
}

const table = new Map();
const draws = ['q7Fk2Zp', 'q7Fk2Zp', 'Xb91LmA']; // a repeat, chosen to show the retry
const next = () => draws.shift();
console.log(create(table, 'https://example.com/a', next));
console.log(create(table, 'https://example.com/b', next));
```

It prints:

```text
6 characters: 5.7e+10 codes, a new one is taken 1.7606% of the time
7 characters: 3.5e+12 codes, a new one is taken 0.0284% of the time
q7Fk2Zp after 1 try
Xb91LmA after 2 tries
```

These chances assume a billion codes are already stored. The 3.5 million million figure is 62 to the power of 7. The draws in the second part are fixed so that the retry shows. Real codes come from `crypto.randomInt`.

## Where it breaks in production

- **A counter as the code.** Codes come out in order, so anyone can walk through other people's links.
- **A 301 you regret.** Browsers that cached it keep going to the old place, and your server never hears of it.
- **One viral link.** A single key takes most of the traffic. Cache it close to users.
- **Abuse.** People hide phishing behind short links. Limit how fast links are made, check destinations, offer reporting and be able to switch a code off.
- **Fetching the address.** A preview or a safety check that requests a user's address can be aimed at your own network.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Random code | Hard to guess, no coordination | Needs a collision check |
| Counter, encoded | Never collides | Guessable, and the counter is one more thing to run |
| Hash of the address | Same address gets the same code | Two users share a link, and collisions still need handling |
| 301 | Fewer requests reach you | No counts, hard to change |

## Interview questions

### How do you make the codes? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Random characters with a uniqueness check, or an encoded counter. Say which and why: guessability and coordination.

**Follow-ups**

- How long should they be?

**Red flags**

- Using the start of a hash with no thought for collisions

</details>

### 301 or 302? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It depends on the product. Permanent redirects may be cached by browsers, which saves load and loses counts and the ability to change. Most shorteners that offer analytics use a temporary one.

**Follow-ups**

- What can you still change after a 301?

**Red flags**

- Saying they are the same

</details>

### Estimate the storage and traffic. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** State assumptions, such as new links a day, reads per write and bytes per row, then multiply. The reads and the hot keys decide the design more than the storage does.

**Follow-ups**

- What if reads are 100 times writes?

**Red flags**

- Sharding before doing any arithmetic

</details>

### A link is reported as phishing. What happens? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Switch the code off at once, purge caches, show a warning page, keep the record, and look for other links from the same account. Plan this before launch.

**Follow-ups**

- Why does a 301 make this worse?

**Red flags**

- Deleting the row and reusing the code

</details>

## Practise

**Exercise.** In `codes.mjs`, add 8 to the list of lengths. Predict the order of size of the chance before you run it.

**Expected result.** `8 characters: 2.2e+14 codes, a new one is taken 0.0005% of the time`. Each extra character divides the chance by 62.
