---
title: "Hand a system over and leave"
description: "A handover is done when the customer has run it without you: named owners, practised recovery, alerts they understand and access you removed."
order: 19
checked: 2026-12-28
sources:
  - name: "Google SRE book: the engagement model"
    url: https://sre.google/sre-book/evolving-sre-engagement-model/
  - name: "Google SRE book: being on call"
    url: https://sre.google/sre-book/being-on-call/
related:
  - fde/pilot-to-production
  - fde/field-work-into-product
  - fde/debugging-at-a-customer
  - backend/incidents
  - fde/deploying-into-a-customers-cloud
---

## In brief

If only you can fix it, you have not delivered it. Plan the exit at the start: who will own it, what they must be able to do and when your access ends.

## How it works

Borrow from how operations teams accept services. The Google SRE book describes a Production Readiness Review before a team takes a service on, followed by training the people who will run it.

Write a short runbook for each alert: what it means, how to check and what to do. Then have the new owner perform the important tasks while you watch and keep quiet: restore a backup, roll back a release, rotate a key, handle a test alert. Each gap they hit is a gap in your documents.

Finish by removing your access, listing open problems with owners and agreeing how to reach you, and until when.

Save this as `handover.mjs`.

```js
// Made up list for one handover. "vendor" is us, who will leave.
const duties = [
  { what: 'restore from backup', owner: 'dana@customer.example', practised: true },
  { what: 'roll back a release', owner: 'lee@vendor.example', practised: true },
  { what: 'rotate the model API key', owner: 'sam@customer.example', practised: false },
  { what: 'answer the night alert', owner: '', practised: false },
];

const gaps = duties.flatMap(({ what, owner, practised }) => {
  if (!owner) return [`${what}: nobody owns it`];
  if (owner.endsWith('@vendor.example')) return [`${what}: still owned by us`];
  if (!practised) return [`${what}: owner has never done it`];
  return [];
});

console.log(gaps.join('\n'));
console.log(gaps.length ? `not ready, ${gaps.length} gaps` : 'ready');
```

It prints:

```text
roll back a release: still owned by us
rotate the model API key: owner has never done it
answer the night alert: nobody owns it
not ready, 3 gaps
```



## Where it breaks in production

- **A document nobody has used.** It reads well and fails at the first step.
- **One owner.** They go on leave. Name a second.
- **Alerts without actions.** People learn to ignore them.
- **Your accounts in the path.** A scheduled job runs under your login and stops when it is removed.
- **Knowledge in chat.** Why a setting is odd is known to nobody afterwards. Record decisions.
- **Support with no end.** You are still paged months later, and they never learned.

## Trade-offs

| Way out | Gives | Costs |
| --- | --- | --- |
| One handover day | Cheap | Little is retained |
| Shadow, then reverse shadow | They practise with you present | Weeks of both teams' time |
| Keep operating it for them | Stable for now | Your team becomes their operations |

If they cannot staff it, say so early and price the alternative. Handing over to nobody is not a handover.

## Interview questions

### How do you know a handover is complete (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The named owners have done the critical tasks themselves, alerts reach them and have runbooks, your access and accounts are gone from the system, open issues have owners, and the sponsor has agreed the date support ends.

**Follow-ups**

- Which task do you insist they practise?

**Red flags**

- We sent the documentation.

</details>

### The customer has nobody who can own what you built (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Raise it with the sponsor as a delivery risk, with options: a managed service with a price, training a named person with a date, or a simpler design they can run. Do not leave quietly and do not stay by default.

**Follow-ups**

- When should you have found this out?

**Red flags**

- Staying on indefinitely without agreement.

</details>

### What goes in a runbook for one alert (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** What fired and why it matters, how to confirm it, the steps to reduce harm, how to verify recovery and whom to call next, with commands that were run.

**Follow-ups**

- How do you keep it current?

**Red flags**

- A general description of the system.

</details>

## Practise

**Exercise.** Run the sample. Fix the three gaps in the data and run it again.

**Expected result.** With an owner from the customer who has practised each duty, it prints an empty line and then `ready`.
