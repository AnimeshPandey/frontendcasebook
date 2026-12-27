---
title: "Incidents: restore first, explain later"
description: "Roles, a shared timeline and a review that looks for causes instead of someone to blame."
order: 23
checked: 2026-12-28
sources:
  - name: "Google SRE Book: Managing Incidents"
    url: https://sre.google/sre-book/managing-incidents/
  - name: "Google SRE Book: Postmortem culture"
    url: https://sre.google/sre-book/postmortem-culture/
related:
  - backend/slos-and-error-budgets
  - backend/logs-metrics-traces
  - fde/debugging-at-a-customer
---

## In brief

During an incident the job is to stop the harm, often by undoing the last change. Finding the root of it comes after. Clear roles keep five capable people from working against each other.

## How it works

Say out loud that it is an incident, early. Google's system, based on the Incident Command System, separates the person in charge from the people changing things, and from communication and planning.

| Role | Does |
|---|---|
| Commander | Holds the picture, assigns work, decides |
| Operations | The only ones changing the system |
| Communication | Tells users and leaders what is known |
| Planning | Tracks tasks, handovers and follow-ups |

One person can hold several roles in a small incident. Keep one written timeline with times.

Save this as `timeline.mjs`:

```js
// Minutes from the first harm to noticing it and to stopping it.
export function measure(events) {
  const at = (kind) => {
    const times = events.filter((e) => e.kind === kind).map((e) => Date.parse(e.time));
    return times.length ? Math.min(...times) : null;
  };
  const minutes = (from, to) => (from === null || to === null ? null : (to - from) / 60_000);
  return { toDetect: minutes(at('harm'), at('detected')), toMitigate: minutes(at('harm'), at('mitigated')) };
}
```

Save this as `timeline-check.mjs`:

```js
import { measure } from './timeline.mjs';

console.log(measure([
  { time: '2026-12-01T10:12:00Z', kind: 'detected' },
  { time: '2026-12-01T10:00:00Z', kind: 'harm' },
  { time: '2026-12-01T10:30:00Z', kind: 'mitigated' },
]));
console.log(measure([{ time: '2026-12-01T10:00:00Z', kind: 'harm' }]));
```

It prints:

```text
{ toDetect: 12, toMitigate: 30 }
{ toDetect: null, toMitigate: null }
```

Afterwards write a blameless review: what happened, the contributing causes and actions with owners. Do not indict a person or team for acting on what they knew.

## Where it breaks in production

### Debugging while users wait

A rollback was available for an hour. Undo first, then study.

### Everyone changes things

Two fixes land at once and neither can be judged.

### Silence

Leaders interrupt the responders for news. Post updates at a promised time, even with nothing new.

### Actions that never happen

The same failure returns. Give each action an owner and a date, and look at them again.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Declare early | Help arrives in time | Some false alarms |
| Roll back | Usually fast | Loses other changes, may not apply to data |
| Fix forward | Keeps the good changes | Slower and riskier under pressure |
| Review every incident | Learning | Time, so set a threshold |

## Interview questions

### You are on call and errors spike after a release. (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Tell the team, roll back, confirm the errors fall and then investigate with the evidence you saved.

**Follow-ups**

- The release changed the database. Now what?

**Red flags**

- Debugging in production first.

</details>

### What goes in an incident review? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Impact, timeline, how it was found, contributing causes, what helped and what hurt, and actions with owners.

**Follow-ups**

- How do you write about a mistake a person made?

**Red flags**

- "Root cause: human error."

</details>

### Incidents keep recurring across teams. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Read the reviews together, find the shared cause, such as untested rollbacks or no limits between services, fund it as work with an owner and track whether that class falls.

**Follow-ups**

- How do you argue for it against features?

**Red flags**

- Adding an approval step to everything.

</details>

## Practise

**Exercise.** Write a timeline and a half page review for a made-up outage caused by an expired certificate. Then add `toAcknowledge` to `measure`: the minutes from detected to acknowledged, or null when either is missing.

**Expected result.** The actions prevent the class of failure, for example an alert before any certificate expires, and name an owner. Detected at 10:12 and acknowledged at 10:15 gives 3.
