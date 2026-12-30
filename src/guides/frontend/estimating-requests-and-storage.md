---
title: "Estimate the traffic and the storage"
description: "Turn users, intervals and record sizes into requests a second, bytes a day and what fits in the browser."
order: 91
checked: 2026-12-30
sources:
  - name: "MDN, storage quotas and eviction criteria"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
  - name: "MDN, Page Visibility API"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API
related: [frontend/estimating-load-time, frontend/storing-data-in-the-browser]
---

## In brief

Requests a second are clients divided by the interval between their requests. Bytes a day are people times events times size. Storage is records times size, compared with the limit. A front end decision sets every one of the inputs.

## How it works

```js
const perSecond = (clients, intervalSeconds) => clients / intervalSeconds;
const bytesPerDay = (people, events, size) => people * events * size;
const recordsThatFit = (charactersEach) => Math.floor((5 * 1_048_576) / charactersEach);

console.log(perSecond(20_000, 10), bytesPerDay(100_000, 40, 500), recordsThatFit(2_000)); // 2000 2000000000 2621
```

**Polling.** Twenty thousand open dashboards asking every ten seconds are 2,000 requests a second. With a 2 kB answer that is 4 MB a second.

**Events.** A hundred thousand people sending forty events of 500 bytes each are 2 GB a day, before headers.

**A release.** If twenty thousand open tabs all fetch a new 1.5 MB bundle at once, that is 30 GB in one burst. Spread over ten minutes it is 50 MB a second.

**Storage.** MDN gives 5 MiB of `localStorage` per origin. In Chromium 159 and Firefox 159 on 30 December 2026, a page could store about 5,242,880 characters, keys included, whether they were Latin or Chinese. So budget in characters for these two, and test the browsers you support.

This fills the space with keys of its own, counts, and removes them again. Run it on a test origin, since other writes fail while the space is full.

```js
let characters = 0;
const keys = [];
for (const size of [262_144, 16_384, 1_024, 64]) {
  try {
    for (;;) {
      const key = `quota-probe-${keys.length}`;
      localStorage.setItem(key, 'a'.repeat(size));
      keys.push(key);
      characters += size;
    }
  } catch (error) {
    console.log(error.name);
  }
}
console.log(characters);
keys.forEach((key) => localStorage.removeItem(key));
```

On an empty origin it prints `QuotaExceededError` four times and then a number just under 5,242,880.

## Where it breaks in production

- **Averages hide the peak.** Use the busiest minute, such as nine in the morning or the minute after an email goes out.
- **Hidden tabs still poll.** Browsers slow timers in hidden tabs and do not stop them. The Page Visibility API tells you when a tab is hidden, so your code can stop asking.
- **Every client at once.** After an outage or a release, all of them retry together. Add random delay.
- **Storage is not promised.** The browser can refuse a write or clear data, so treat it as a cache.

## Trade-offs

Polling is simple and pays for silence. A push connection sends only changes and needs a server that holds connections open. Do the sum before choosing: at 100 users it rarely matters.

## Interview questions

### A thousand people have a page open that refreshes every five seconds. How many requests a second? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** About 200, if their timers are spread out. If they all started together, the load arrives in bursts.

**Follow-ups**

- How does it change if half the tabs are hidden and you pause them?

**Red flags**

- Multiplying where you should divide.

</details>

### You want to cache 10,000 products of about 1 kB each in localStorage. What happens? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** That is about 10 million characters, roughly twice what fits. With a key for each product, writes start failing with QuotaExceededError part way; as one string, the single write fails. Use IndexedDB or the Cache API, or cache only what is used, and handle a refused write either way.

**Follow-ups**

- What else is wrong with localStorage for this?

**Red flags**

- Assuming writes always succeed.

</details>

### Marketing sends an email to a million people at nine. What does the front end do to the servers? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** State assumptions and keep the units: how many open it in the first hour, how many requests one visit makes, how much comes from a cache. If 50,000 visit in ten minutes and each makes 30 uncached requests, that is 2,500 a second on average, and the peak inside those ten minutes will be higher. Then name what you control: fewer requests, longer caching of the static files, no polling on the landing page, and retries with random delay.

**Follow-ups**

- Which assumption would you check first?
- What do you show if the API is slow?

**Red flags**

- A confident total with no stated assumptions.

</details>

## Practise

**Exercise.** For one screen you own, write down the clients, the interval, the answer size and the peak factor. Work out requests and bytes a second. Then find the real figure in your logs or monitoring.

**Expected result.** You can point to the assumption that was furthest off, and say how you would measure it next time.
