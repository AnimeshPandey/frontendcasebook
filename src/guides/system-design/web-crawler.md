---
title: "Design a web crawler"
description: "A system design round: the queue of addresses, seen sets, robots.txt, politeness per host, crawler traps and fetching hostile input safely."
order: 15
checked: 2026-12-28
sources:
  - name: "RFC 9309: Robots Exclusion Protocol"
    url: https://www.rfc-editor.org/rfc/rfc9309.html
  - name: "MDN: the URL interface"
    url: https://developer.mozilla.org/en-US/docs/Web/API/URL
related:
  - backend/queues-and-delivery
  - backend/ssrf-and-outbound-requests
  - system-design/url-shortener
---

## In brief

A crawler takes addresses from a queue, fetches them, finds more addresses and puts the new ones back. The hard parts are knowing what "new" means, being polite to each site and not getting lost.

## How it works

- **Frontier.** The queue of addresses to fetch, split by host so each site gets its own pace.
- **Normalise** before comparing: lower case host, drop the default port and fragment, sort query parameters, remove tracking ones.
- **Seen set.** A large set of normalised addresses, plus a hash of page content to catch copies under different names.
- **robots.txt.** Match your user agent and obey the rules. A missing file (a 4xx) allows crawling. A server error means assume everything is disallowed. Do not keep a cached copy for more than a day.
- **Politeness.** Limit requests per host, and slow down when errors or response times rise.
- **Budgets** per host, path and depth, so one site cannot absorb the crawl.
- **Separate stages** for fetching, parsing and storing, joined by queues.

Save this as `crawl.mjs`.

```js
// Crawl a made up site. The question that matters is "have I seen this address before?"
const home = [
  'https://SHOP.example/a', 'https://shop.example/a#top', 'https://shop.example/a?utm_source=mail',
  'https://shop.example/s?b=2&a=1', 'https://shop.example/s?a=1&b=2', 'https://shop.example/cal?day=1',
];
function linksOf(address) {
  const url = new URL(address);
  if (url.pathname === '/cal') return [`https://shop.example/cal?day=${Number(url.searchParams.get('day')) + 1}`];
  return url.href === 'https://shop.example/' ? home : [];
}

function normalise(address) {
  const url = new URL(address); // lower cases the host and drops a default port
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) if (key.startsWith('utm_')) url.searchParams.delete(key);
  url.searchParams.sort();
  return url.href;
}

function crawl(key, { limit, perPath = Infinity }) {
  const start = key('https://shop.example/');
  const seen = new Set([start]);
  const queue = [start];
  const fetched = [];
  const used = new Map();
  while (queue.length && fetched.length < limit) {
    const at = queue.shift();
    fetched.push(new URL(at).pathname);
    for (const link of linksOf(at)) {
      const next = key(link);
      const path = new URL(next).pathname;
      if (seen.has(next) || (used.get(path) ?? 0) >= perPath) continue;
      used.set(path, (used.get(path) ?? 0) + 1);
      seen.add(next);
      queue.push(next);
    }
  }
  return fetched;
}

const count = (list, path) => list.filter((p) => p === path).length;
const show = (label, list) =>
  console.log(label.padEnd(24), `${list.length} fetches: /a ${count(list, '/a')}, /s ${count(list, '/s')}, /cal ${count(list, '/cal')}`);

show('raw addresses', crawl((a) => a, { limit: 30 }));
show('normalised', crawl(normalise, { limit: 30 }));
show('and 3 per path', crawl(normalise, { limit: 30, perPath: 3 }));
```

It prints:

```text
raw addresses            30 fetches: /a 3, /s 2, /cal 24
normalised               30 fetches: /a 1, /s 1, /cal 27
and 3 per path           6 fetches: /a 1, /s 1, /cal 3
```



## Where it breaks in production

- **Traps.** A calendar with a next link never ends, and each address is new.
- **One address, many spellings,** fetched again and again.
- **Hammering a small site** because workers share one queue.
- **Fetching internal addresses.** A link can point at your own network, so check every address and redirect.
- **Huge or slow responses** that tie up workers. Set size and time limits.
- **Over normalising.** Some parameters change the page.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Exact seen set | No mistakes | Grows with the web you crawl |
| Bloom filter | Small | Skips some new pages by mistake |
| Breadth first | Reaches important pages early | Large frontier |
| Rendering in a browser | Sees script built pages | Many times the cost |

## Interview questions

### Design a crawler for a billion pages a month. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Give the rate per second, partition the frontier by host, keep a seen set, respect robots rules, store raw pages, and say how work is recovered when a worker dies.

**Follow-ups**

- How do you partition?
- When do you fetch a page again?

**Red flags**

- One global queue
- No mention of politeness

</details>

### How do you avoid crawling the same page twice? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Normalise the address, check a seen set and compare content hashes. Say which normalisation is safe everywhere and which needs rules per site.

**Follow-ups**

- What about a Bloom filter?
- What about near copies?

**Red flags**

- Comparing raw strings
- Assuming every parameter is noise

</details>

### Is robots.txt a security control? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** No. The standard says the rules are not access authorisation. It asks cooperating crawlers to stay out, and anything private needs real access control.

**Follow-ups**

- What should a crawler do on a 503 for it?
- Who sees the file?

**Red flags**

- Treating it as protection
- Ignoring it for speed

</details>

## Practise

**Exercise.** In `crawl.mjs`, delete the line `url.searchParams.sort();`.

**Expected result.** The search page is now fetched twice, because the same two parameters in another order look like a new address.
