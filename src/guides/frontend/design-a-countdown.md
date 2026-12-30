---
title: "Design a countdown that is still right after a nap"
description: "Show the deadline minus now, and treat every timer tick as only a reason to redraw. Hidden tabs, wrong device clocks, sleep and what a screen reader hears."
order: 83
checked: 2026-12-30
sources:
  - name: "MDN: setTimeout, timeouts in inactive tabs"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout
  - name: "MDN: performance.now(), ticking during sleep"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Performance/now
  - name: "WAI-ARIA: the timer role"
    url: https://www.w3.org/TR/wai-aria-1.2/#timer
  - name: "WCAG 2.2: timing adjustable"
    url: https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html
cases: [countdown-slows-in-a-hidden-tab, event-loop-one-thread]
book: []
related: [frontend/dates-and-time-zones, frontend/focus-and-keyboard]
---

## In brief

A countdown that subtracts one on each tick drifts, because ticks arrive late. Store when it ends. On each tick, subtract now from that and draw the result. The server, not the screen, decides whether time is up.

## How it works

### The deadline

Get the end as a timestamp from the server. The device's clock may be wrong, so have the server send its own time with it. Then count with `performance.now()`, which a changed clock does not move.

```js
const sent = performance.now();
const { now, endsAt } = await fetch('/api/deadline', { cache: 'no-store' }).then((r) => r.json());
const readAt = performance.now();
const leftAtRead = endsAt - now - (readAt - sent) / 2; // the reply is about half a round trip old
const left = () => Math.max(0, leftAtRead - (performance.now() - readAt));
```

A cached reply would carry an old time, so ask without the cache. `performance.now()` may stop counting while the computer sleeps, outside Windows, so ask again when the page comes back into view.

### The ticks

Browsers slow timers in tabs that are not on screen, and the rules differ between them. Redraw on a timer, and also when the page becomes visible again. Round up, so that "00:01" stays until the time is really over. Stop the timer when the component goes away.

### The end

At zero, ask the server what happened. A request sent in the last second may arrive after the deadline. Say what was saved and what was not.

### Hearing it

The `timer` role does not announce its changes by default, which is right: a voice that reads every second is unusable. Announce chosen moments, such as five minutes and one minute left, in a separate status message.

If the limit restricts what a person can do, WCAG asks that they can turn it off, adjust it or extend it, with exceptions such as a live auction or a limit that is essential.

## Where it breaks in production

- A hidden tab comes back showing far more time than is left.
- The device clock is ten minutes ahead and the sale looks over.
- A laptop sleeps and the timer resumes where it stopped.
- The display shows zero while the button still works, or the other way round.
- A screen reader reads the time every second.
- Two tabs disagree, and one submits after the other has expired.

## Trade-offs

- Updating once a second is enough for most timers. Tenths of a second cost more work and attention.
- Hard expiry is simple and cruel to someone mid sentence. A short grace period on the server is kinder.
- Showing seconds creates urgency. For long waits a date and time reads better.

## Interview questions

### Why is subtracting one every second wrong? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** A timer promises a minimum wait, not an exact one. A busy page or a hidden tab delays it, and each late tick still removes only one second. Compute from the end time instead.

**Follow-ups**

- What do you do when the tab becomes visible?
- How would you test it without waiting?

**Red flags**

- Says `setInterval` is exact.
- Makes the interval shorter to fix drift.

</details>

### The user changes their clock. What happens? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** A wall clock calculation jumps with it. Measure elapsed time with a monotonic clock after syncing once with the server, and resync on return, since that clock may not count sleep. The server enforces the deadline whatever the screen says.

**Follow-ups**

- How do you estimate the network delay in that sync?
- What can a dishonest client do?

**Red flags**

- Trusts the client time for anything that costs money.
- Never resyncs.

</details>

### Design the timer for a timed exam. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** The server holds start and end per candidate, including extra time. The client shows it, syncs, saves answers as they are written and announces a few warnings. A dropped connection must not cost answers or time without a rule that was told in advance. Submission is idempotent, and late arrivals follow a stated policy.

**Follow-ups**

- What if the network is down at the deadline?
- How is extra time granted during the exam?

**Red flags**

- Submits only at zero.
- Has no way to extend one person's limit.

</details>

## Practise

**Exercise.** A 60 second countdown gets six ticks, each arriving five seconds after the last. Predict both readings, then the last two lines. Save as `countdown.mjs` and run `node countdown.mjs`.

```js
const end = 60_000;
let left = 60;
let now = 0;
for (let tick = 0; tick < 6; tick += 1) {
  now += 5_000;
  left -= 1;
}
console.log('counting ticks shows', left);
console.log('reading the deadline shows', Math.ceil((end - now) / 1000));

const last = 400;
console.log('floor shows', Math.floor(last / 1000), 'and ceil shows', Math.ceil(last / 1000));
```

**Expected result.** `counting ticks shows 54`, `reading the deadline shows 30` and `floor shows 0 and ceil shows 1`. The first is wrong by 24 seconds after half a minute. The last line is why a countdown that rounds down reads zero while there is still time.
