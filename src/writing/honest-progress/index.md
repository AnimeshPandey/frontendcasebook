---
title: Honest progress bars for jobs you can't measure
description: When the server only says "running" or "done", a countdown bar hits 100% and sits there. A curve that keeps moving, a timer and polling that backs off.
date: 2026-12-26T23:00:00+05:30
tags: [ux, performance, networking]
cases: [fake-loading-progress, peak-end-loading-states, mutation-observer-vs-polling]
---

{% casey "tldr" %}If the server can only tell you "running" or "done", any progress bar is a guess, so make it a guess that can't run out. A bar that counts down to the estimate sits at 100% for about half of all jobs. Use a curve that slows but never stops, label it as an estimate, show the time it has been running, and poll less often as the wait gets longer.{% endcasey %}

Someone clicks "Export last 90 days". The server starts a job that builds a file, and it can't say how far along it is. It knows two things: the job is running, or the job is done. You still want to show something better than a spinner, so you show a bar.

The usual bar counts down to an estimate: 40 seconds, so 25% at 10 seconds and 100% at 40. When the job takes 41 seconds, the bar sits at 100% for a second and nobody notices. When it takes 90, the bar sits full for 50 seconds, and the person decides the page has frozen.

I compared three bars and two ways of polling on 1,000 made-up export jobs, then built the honest version into a small page.

## The jobs

Real job times spread out around any estimate. Some exports are small, some servers are busy. I made 1,000 durations around a 40 second estimate with a seeded random generator, spread the way waiting times usually are: most close to the estimate, a long tail of slow ones. The median came out at 40.5 seconds and the slowest 5% took 93.6 seconds or more. 510 of the 1,000 took longer than the estimate.

Whatever estimate you pick, a big share of jobs will run past it, and your bar has to do something sensible when they do.

## Three bars on the same jobs

![A chart of three progress curves over 120 seconds with a 40 second estimate. The countdown line rises straight to 100% at 40 seconds and stays flat. The capped line rises quickly and flattens at 90% from about 46 seconds. The eased line reaches about 67% at the estimate and keeps rising slowly, to about 86% at 120 seconds. Below, a histogram shows when the 1,000 made-up jobs finished, most between 15 and 70 seconds with a long tail.](images/progress-curves.png)

- **Countdown:** elapsed time divided by the estimate, stopped at 100%.
- **Capped:** a fast curve that stops at 90%, so the bar never claims to be done. It reaches 90% at about 46 seconds.
- **Eased:** `elapsed / (elapsed + estimate / 2)`. It reaches 67% at the estimate, 80% at twice the estimate and keeps creeping up, but it never gets to 100%.

To compare them I counted, for every job, how long the bar sat still before the job finished, counting it as still when it moved less than one percentage point in five seconds.

The countdown sat still for 10 seconds or more in 276 of the 1,000 jobs, for a median of 24 seconds and up to 128. The capped bar was barely better: 224 jobs, a median of 25.5 seconds. Capping at 90% doesn't stop the bar from freezing; it only freezes it somewhere other than 100%.

The eased bar sat still that long in 55 jobs. Those are the very slow ones, past about twice the estimate, where even the eased curve moves too little to see. That's why the bar can't be the only sign of life.

{% casey "gotcha" %}A bar at 100% that isn't done is worse than no bar. It tells the person the work is finished and something else is broken. The countdown bar was already at 100% when 510 of the 1,000 jobs finished: every job that ran past the estimate.{% endcasey %}

## Never stop, never lie

The page I built uses the eased curve and does three more things, so the bar doesn't have to carry everything.

```js
export const eased = (elapsed, estimate) => elapsed / (elapsed + estimate / 2);
```

The status line says the time is an estimate. It reads "Estimated 0:40" before the bar moves, so nobody takes the bar for a measurement.

A clock shows how long the job has been running: "Running for 1:12", updated every half second. When the bar slows to a crawl on a slow job, the clock still ticks, and a ticking clock is the clearest sign that the page hasn't frozen.

The bar jumps to 100% only when the server says done. With the eased curve, a job that finishes on time is at 67% when it does, so the bar jumps the last third. That jump is good news, finishing earlier than the bar suggested, and it's the last thing the person sees. When the job finished, the eased bar was between 48% and 82% for 90% of the 1,000 jobs.

On the sample page, a 12 second job with a 6 second estimate went up to 79% while running and to 100% at 12.2 seconds, when the server said done.

## Back off

The page asks the server about the job until it hears "done". Asking every 2 seconds finds out fast, but long jobs pay for it: across the 1,000 jobs that was 23,438 requests, a median of 21 a job.

The page asks every 2 seconds for the first 20 seconds, then every 5 seconds until 2 minutes, then every 15 seconds:

```js
export function nextPoll(elapsed) {
  if (elapsed < 20_000) return 2_000;
  if (elapsed < 120_000) return 5_000;
  return 15_000;
}
```

That cut the requests to 15,570, about a third fewer, and the median job made 15 instead of 21. The cost is noticing a finished job a little later: a median of 2.5 seconds after it finished instead of 1, 4.8 seconds for the slowest 5%, and 14.4 at worst, which only happens to a job that has already been running for more than 2 minutes.

I used polling, not a stream of server events, because the job has two states. A poll is one plain request that survives a page change and a flaky network without any reconnect logic, and when the answer comes back "running" there is nothing to lose.

{% casey "tip" %}Decide when to give up before you need to. The page stops polling after 10 minutes and says the export is taking much longer than usual and will appear in Downloads when it finishes. A bar that crawls forever is the countdown bar's problem again, just slower.{% endcasey %}

## The results

Over the same 1,000 made-up jobs with a 40 second estimate:

| Bar | Jobs where it sat still 10 s or more | Median still time | Bar when the job finished (median) |
|---|---|---|---|
| Countdown | 276 | 24 s | 100% |
| Capped at 90% | 224 | 25.5 s | 87% |
| Eased | 55 | 24 s | 67% |

| Polling | Requests | Median a job | Finish noticed after (median, worst) |
|---|---|---|---|
| Every 2 s | 23,438 | 21 | 1 s, 2 s |
| Backing off | 15,570 | 15 | 2.5 s, 14.4 s |

## How to test it

Download the [whole sample](/writing/honest-progress/sample.zip), then run `npm install`, `npx playwright install chromium` and `npm run check`. It takes about 20 seconds, prints the comparison as JSON, draws the chart above and checks that the demo page reaches 100% only when the job is done. The job durations come from a fixed seed, so you'll get the same numbers. `npm run serve` starts the page on port 4176; add `?seconds=90&estimate=40` to the address to watch a job run long. The demo's part of the output:

```json
"demo": {
  "job": "12 s, estimated 6 s",
  "highestBeforeDone": 79,
  "final": 100,
  "doneAfterSeconds": 12.2,
  "polls": 6
}
```
