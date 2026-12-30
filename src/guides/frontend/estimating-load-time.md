---
title: "Estimate the load: bytes and round trips"
description: "Work out how long a page takes on a slow phone network from its bytes and round trips, then check the figure in a browser."
order: 89
checked: 2026-12-30
sources:
  - name: "Lighthouse, network throttling"
    url: https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md
  - name: "RFC 6928, Increasing TCP initial window"
    url: https://www.rfc-editor.org/rfc/rfc6928.html
  - name: "RFC 5681, TCP congestion control"
    url: https://www.rfc-editor.org/rfc/rfc5681.html
  - name: "web.dev, Largest Contentful Paint"
    url: https://web.dev/articles/lcp
cases: [prefetch-vs-preload, image-lazy-above-fold]
related: [frontend/estimating-requests-and-storage]
---

## In brief

Time on a network is round trips times latency, plus bytes divided by speed. Keep the units and say what you left out. The slow 4G profile Lighthouse simulates by default is 1.6 Mbps down with 150 ms of latency. 1.6 Mbps is 200,000 bytes a second. The DevTools preset with the same name uses other figures, so enter your own profile when you compare.

## How it works

One file of 300,000 bytes on an open connection takes one round trip to ask for it and 1.5 seconds to arrive:

```js
function seconds(bytes, { rtt = 0.15, bytesPerSecond = 200_000, trips = 1 } = {}) {
  return trips * rtt + bytes / bytesPerSecond;
}

function tripsToSend(bytes, firstWindow = 14_600) {
  let window = firstWindow;
  let sent = 0;
  let trips = 0;
  while (sent < bytes) {
    sent += window;
    window *= 2;
    trips += 1;
  }
  return trips;
}

console.log(seconds(300_000).toFixed(2), tripsToSend(100_000)); // 1.65 3
```

The first figure was checked. In Chromium 159 on 30 December 2026, with network conditions set to those values through the DevTools protocol, fetching 300,000 bytes from a local server took 1.65 to 1.67 seconds in three runs.

The second function is about new connections. A TCP sender starts with a small window and grows it as acknowledgements return. RFC 6928 proposes a ceiling of 14,600 bytes for the first one, with a common segment size. At best the window about doubles each round trip, so 100,000 bytes take about three. Do not add those to the transfer time: they overlap it. The extra cost is in the first windows, while less is on the way than the link could carry. DevTools applies its throttling to whole requests, so it will not show you this.

## Where it breaks in production

- **Compression.** The network carries compressed bytes. The browser parses the full size, and parsing and running script cost processor time that no network figure includes.
- **Files share the link.** Two files of 150,000 bytes asked for together take about as long as one of 300,000, not half.
- **Chains.** A file that is only found after another has arrived adds its own round trip.
- **Real networks.** A profile is one example. Field data tells you what your visitors have.

## Trade-offs

A two line estimate is wrong by some amount and takes a minute. It is good enough to reject a plan, such as 1 MB of script before anything paints. It is not good enough to promise a figure. For that, measure.

## Interview questions

### How long does 1 MB take on a 1.6 Mbps link? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A megabyte is 8 megabits, so about 5 seconds, plus a round trip to ask. State that this assumes one file that has the link to itself.

**Follow-ups**

- And over 16 Mbps?
- What does compression change?

**Red flags**

- Mixing up megabits and megabytes.

</details>

### A new visit needs 20 kB of HTML, then 150 kB of CSS and script, and a 200 kB hero image named in the HTML. Is LCP under 2.5 seconds on slow 4G? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Allow two round trips to connect with TCP and TLS 1.3, 0.3 s. The HTML costs 0.15 plus 0.1 s. The other 350 kB share the link: 0.15 plus 1.75 s. That is about 2.45 s, 50 ms under the limit. One DNS lookup or 100 ms of server time puts it over, and processor time is not counted yet, so treat it as a fail. Cut script first, and make sure the image is not waiting behind it.

**Follow-ups**

- Which of those terms would a cache remove?
- Where does the image get its priority?

**Red flags**

- Adding only the bytes and forgetting the round trips.
- Treating parallel downloads as free.

</details>

### Is one bundle of 300 kB faster than thirty files of 10 kB? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Over HTTP/2 the requests share one connection, so the bytes dominate either way. Thirty files compress worse and carry more headers, but a change invalidates less. The real risk is depth: if files import files five deep and nothing is preloaded, that is five round trips, 0.75 s on this profile.

**Follow-ups**

- How would you see the chain?
- What does modulepreload change?

**Red flags**

- Answering from HTTP/1.1 habits, or claiming requests are free.

</details>

## Practise

**Exercise.** Take the largest script on a page you own. Put its transferred size into `seconds`, then load the page with a custom DevTools profile of 1.6 Mbps and 150 ms and read the time for that file.

**Expected result.** The two are close when the file has the connection to itself. If the measured time is much longer, look at what else was downloading, and say which term your estimate left out.
