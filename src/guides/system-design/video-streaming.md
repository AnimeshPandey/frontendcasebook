---
title: "Design video streaming"
description: "Upload, encode, package and deliver video, and let the player choose a quality without stalling on a slow network."
order: 21
checked: 2026-12-29
sources:
  - name: "RFC 8216: HTTP Live Streaming"
    url: https://www.rfc-editor.org/rfc/rfc8216
  - name: "MDN: Media Source Extensions"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Media_Source_Extensions_API
related:
  - system-design/large-file-upload
  - backend/http-caching
  - system-design/capacity-estimates
---

## In brief

Video on demand is mostly a file preparation pipeline followed by plain HTTP. Each video is encoded at several qualities, cut into short segments and described by playlists. The player picks a quality for each segment.

Interviewers want the pipeline, the delivery through caches, and how playback adapts to the network. A frontend engineer has an advantage on the last part, and should use it.

## How it works

1. **Upload** goes straight to object storage in parts, so it can resume.
2. **Encode** jobs from a queue produce several renditions, for example 400 to 5000 kbit/s. Long videos are split so that pieces encode in parallel.
3. **Package** into segments of a few seconds with playlists. In HTTP Live Streaming, a master playlist lists the variants with their bandwidth, and each media playlist lists segments.
4. **Deliver** from a content delivery network. Segments never change, so they cache for a long time.
5. **Adapt** in the player: measure how fast segments arrive, watch how much is buffered, and choose the next quality.

The sample compares two ways of choosing on a network that dips.

Save this as `abr.mjs`.

```js
// Pick a video quality for each 4 second segment from the last download speeds (kbit/s, one for each segment).
const renditions = [400, 1200, 2500, 5000];
const speeds = [6000, 6000, 6000, 900, 5500, 900, 900, 6000, 6000, 6000, 6000, 6000];
const SEGMENT = 4;

const best = (budget) => renditions.filter((r) => r <= budget).at(-1) ?? renditions[0];

function play(choose) {
  let buffer = 8; // seconds already downloaded
  let stalled = 0;
  const picked = [];
  const history = [speeds[0]];
  for (const speed of speeds) {
    const rate = choose(history, buffer);
    const took = (rate * SEGMENT) / speed;
    stalled += Math.max(0, took - buffer);
    buffer = Math.max(0, buffer - took) + SEGMENT;
    buffer = Math.min(buffer, 16);
    history.push(speed);
    picked.push(rate);
  }
  const average = picked.reduce((a, b) => a + b, 0) / picked.length;
  return `average ${Math.round(average)} kbit/s, stalled ${stalled.toFixed(1)} s, picked ${picked.join(' ')}`;
}

console.log('last speed:    ', play((history) => best(history.at(-1))));
console.log('careful:       ', play((history, buffer) => (buffer < 6 ? renditions[0] : best(0.8 * Math.min(...history.slice(-3))))));
```

It prints:

```text
last speed:     average 3850 kbit/s, stalled 26.7 s, picked 5000 5000 5000 5000 400 5000 400 400 5000 5000 5000 5000
careful:        average 1450 kbit/s, stalled 0.0 s, picked 2500 2500 2500 2500 400 400 400 400 400 400 2500 2500
```

Both players see the same network. The speeds and the simple buffer rule are invented for the comparison, and real players use better estimates.

## Where it breaks in production

- **Chasing the last measurement.** One fast segment sends the player to the top quality just as the network slows, and the picture stops.
- **A cold cache at launch.** A popular release sends every first request to the origin. Warm the edges, and let the cache join identical requests.
- **Live is not on demand.** Playlists change every few seconds, so they can be cached only briefly, and the encoder has no time to spare.
- **Encoding everything at once.** Most uploads are watched rarely. Encode a basic set first and add higher qualities when demand appears.
- **Access control on segments.** A public segment URL can be shared. Sign URLs with a short life, and use encryption where the content requires it.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Shorter segments | Faster start and quicker adaptation | More requests and files |
| More renditions | Smoother steps between qualities | More encoding and storage |
| Larger buffer | Fewer stalls | Wasted data when people leave early |
| Careful player | Fewer stalls | Lower average quality |

The sample shows the last row plainly: on this trace the careful player never stalls, and it watches at less than half the average bitrate. A real player sits between the two and is judged on both stalls and quality.

## Interview questions

### How does the player change quality without restarting the video? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** All renditions are cut at the same points, so the next segment can come from any of them. The player appends segments to one buffer.

**Follow-ups**

- Why must the cuts line up?
- What happens to audio?

**Red flags**

- Says it downloads the whole file again.
- Thinks the server decides for each viewer.

</details>

### Users on mobile report constant pausing. How do you investigate? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I measure from the player: startup time, stalls, chosen quality and segment download times, split by network, region and cache hit. Then I see whether the player is too eager, the edge is missing, or the lowest rendition is still too high.

**Follow-ups**

- Which single number would you watch?
- What would you change in the player first?

**Red flags**

- Guesses without player telemetry.
- Only scales the origin.

</details>

### Design uploads and playback for a course platform. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Resumable upload to object storage, a queue of encoding jobs that are safe to run again, a status the author can see, segments on a CDN with signed access, captions as a required part, and lifecycle rules for originals. I estimate storage and egress first, because egress usually dominates the bill.

**Follow-ups**

- A job fails half way through a two hour video. What then?
- When would you buy this instead of building it?

**Red flags**

- Streams one large file from the application server.
- Forgets captions and access control.

</details>

## Practise

**Exercise.** In the sample, change the careful player margin from 0.8 to 1.0 and compare stalls and average quality.

**Expected result.** The average rises to 2700 kbit/s and it stalls for 12.2 seconds. The margin is what was paying for smooth playback.
