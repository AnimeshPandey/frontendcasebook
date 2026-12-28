---
title: "Demos and explaining to non engineers"
description: "Start from the listener's task, show their own work, plan for failure on stage and say what the system cannot do in words they can act on."
order: 13
checked: 2026-12-28
sources:
  - name: "Google: Technical writing, audience"
    url: https://developers.google.com/tech-writing/one/audience
  - name: "Anthropic: Forward Deployed Engineer job post"
    url: https://job-boards.greenhouse.io/anthropic/jobs/5302966008
  - name: "Palantir: Forward Deployed Software Engineer job post"
    url: https://jobs.lever.co/palantir/dab396d4-2f14-4796-aac0-0d82883dccf0
related:
  - fde/discovery-and-scoping
  - fde/project-deep-dive
  - ai/human-approval
---

## In brief

Job posts for this role ask you to talk to people from engineers to executives. A good explanation starts from what the listener has to decide or do. A good demo shows that task, with safe data, and still works when the network or the model does not.

## How it works

- **Name the audience.** Google's writing course has a unit on this: their role, what they already know and what they need in order to act. It warns against the curse of knowledge, where you forget what it was like not to know.
- **One task, start to finish.** Show a day in their work, not a tour of features.
- **The result first.** What changes for them, then how.
- **Words they use.** "The draft waits for your approval" says more than "human in the loop".
- **The limit, out loud.** What it gets wrong, how often you measured it, and what happens then.

Save this as `demo.mjs`.

```js
// A demo written down as data, so that it can be checked before the room is full.
const steps = [
  { say: 'This is the inbox as your team sees it today.', needs: [], data: 'made up' },
  { say: 'The assistant drafts a reply.', needs: ['model'], data: 'made up', fallback: 'recorded answer' },
  { say: 'It looks up the order.', needs: ['their system'], data: 'real' },
  { say: 'A person approves before anything is sent.', needs: [], data: 'made up' },
];

const problems = steps.flatMap((step, i) => {
  const found = [];
  if (step.needs.length > 0 && !step.fallback) found.push(`no fallback if ${step.needs.join(', ')} fails`);
  if (!['made up', 'theirs, approved'].includes(step.data)) found.push('shows data you may not show');
  return found.map((problem) => `step ${i + 1}: ${problem}`);
});

console.log(problems.length === 0 ? 'ready' : problems.join('\n'));
```

It prints:

```text
step 3: no fallback if their system fails
step 3: shows data you may not show
```

Writing the demo as data shows the two faults before anyone else sees them.

## Where it breaks in production

- **A live dependency fails.** Have a recording or a saved answer, and say that you are using it.
- **Real data on screen.** Another customer's name in a list is a serious incident. Use made up records, or their own data with permission.
- **The model says something new.** The same prompt can give a different answer. Rehearse and fix what you can.
- **A question you cannot answer.** Say so, write it down, and give a date.
- **Applause for a mock.** If part is faked, say which part before they ask.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Live demo | Believable, takes questions | Can fail in front of them |
| Recording | Predictable | Looks arranged, cannot follow a question |
| Their data | Recognisable to them | Needs permission and care |
| Made up data | Safe to show anyone | Can hide the awkward cases |

## Interview questions

### Explain streaming to a manager. (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The answer appears as it is written, so people can start reading at once and stop it if it goes wrong. The total time is about the same.

**Follow-ups**

- They ask why it is not just faster.

**Red flags**

- Describing the protocol.

</details>

### You have ten minutes with an executive. How do you use them? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Two minutes on the problem in their numbers, five on one task from start to finish, then the limit, the cost and the decision you need from them.

**Follow-ups**

- They interrupt at minute two.

**Red flags**

- A feature tour and no request.

</details>

### The demo breaks in front of the customer. What do you do? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Say what happened in one sentence, switch to the fallback you prepared, carry on, and send the cause afterwards. Do not debug on screen while they wait.

**Follow-ups**

- There is no fallback.

**Red flags**

- Blaming their network without evidence.

</details>

### Sales promised something the system cannot do. You are in the room. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Do not agree and do not embarrass your colleague. Say what it does today with evidence, what would be needed for the rest and how you will find out, and settle it with sales straight after.

**Follow-ups**

- The customer asks you directly: yes or no?

**Red flags**

- Saying yes and sorting it out later.

</details>

## Practise

**Exercise.** In `demo.mjs`, give step 3 made up data and a fallback. Run it again.

**Expected result.** It prints `ready`. The check only covers what you wrote down, so rehearse as well.
