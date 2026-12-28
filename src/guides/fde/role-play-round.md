---
title: "The customer role play round"
description: "An interviewer plays a customer and you run the meeting. Ask before you propose, separate what you heard from what you guessed, and handle a refusal well."
order: 14
checked: 2026-12-28
sources:
  - name: "GOV.UK service manual: using in depth interviews"
    url: https://www.gov.uk/service-manual/user-research/using-in-depth-interviews
  - name: "GOV.UK service manual: moderated usability testing"
    url: https://www.gov.uk/service-manual/user-research/using-moderated-usability-testing
  - name: "Anthropic: Forward Deployed Engineer job post"
    url: https://job-boards.greenhouse.io/anthropic/jobs/5302966008
related:
  - fde/the-role-and-the-interview-loop
  - fde/discovery-and-scoping
  - fde/decomposition-round
---

## In brief

A role play is one way an interview can test customer work: the interviewer is a customer with a problem, a doubt or a complaint. Companies differ, so ask your recruiter what to expect. Anthropic's job post for this role asks for skill in running discovery with customers. Whatever the script, show that you find out before you propose, that you can say no usefully and that the meeting ends with a next step.

## How it works

- **Open.** Agree what the time is for.
- **Ask open, neutral questions.** "Walk me through the last one that went wrong." The government research manual advises stories and real examples over how things should happen.
- **Follow up.** "What makes you say that?" Then stay quiet and listen.
- **Say it back.** Their problem in your words, and let them correct you.
- **Label your guesses.** What you heard and what you assumed are different lists.
- **Close.** One next step, an owner and a date.

Save this as `notes.mjs`.

```js
// Notes from a made up first call. Mark who each statement came from.
const notes = [
  { claim: 'Replies take two days', from: 'support lead' },
  { claim: 'The delay is writing the reply', from: 'me' },
  { claim: 'Order data is in one system', from: 'me' },
  { claim: 'Refunds over a limit need a manager', from: 'support lead' },
];

const toCheck = notes.filter((note) => note.from === 'me');

console.log(`${toCheck.length} of ${notes.length} statements are my own guesses. Check:`);
for (const note of toCheck) console.log(`- Guess: ${note.claim}. Ask them to show you the last case.`);
```

It prints:

```text
2 of 4 statements are my own guesses. Check:
- Guess: The delay is writing the reply. Ask them to show you the last case.
- Guess: Order data is in one system. Ask them to show you the last case.
```

Half of these notes are guesses. In a real call they could become a design without anyone noticing.

## Where it breaks in production

- **Solving at minute one.** The first problem stated is often not the real one.
- **Leading questions.** "So a chatbot would help?" gets a polite yes.
- **Arguing with the anger.** Acknowledge what happened, ask for the facts, say what you will do.
- **A flat no.** Say what you cannot do, why, and what you can do.
- **Inventing an answer.** A role play customer will sometimes ask something you cannot know. Say how you would find out.

## Trade-offs

| Stance | Gain | Cost |
|---|---|---|
| Ask a lot first | You solve the right problem | A busy customer loses patience |
| Propose early | Something concrete to react to | You may anchor on the wrong thing |
| Agree to the request | Keeps the meeting warm | A promise you cannot keep |
| Push back with a reason | Trust, if it is fair | Friction now |

## Interview questions

### The customer says: we want AI. What do you ask? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** What work is slow or goes wrong today, who does it, how often, and an example of the last time. Then what would make this worth doing.

**Follow-ups**

- They say: everything is slow.

**Red flags**

- Listing model features.

</details>

### They ask for a feature that does not exist and want a date. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Find out what they need it for. There may be another way today. If not, say you cannot give a date for it, what you will take back to the team and when they will hear.

**Follow-ups**

- A competitor says they have it.

**Red flags**

- Guessing a date.

</details>

### The customer is angry because the system sent a wrong answer to their client. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Take it seriously, get the example, say what you will do today to stop a repeat, such as turning the automatic send off, and when you will report the cause.

**Follow-ups**

- They want a promise that it never happens again.

**Red flags**

- Explaining that models are probabilistic and stopping there.

</details>

### Two people on the customer side want opposite things. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Make the disagreement visible without taking a side, find what each is measured on, ask who decides, and propose a test whose result both would accept.

**Follow-ups**

- The decision maker is not in the room.

**Red flags**

- Building both.

</details>

## Practise

**Exercise.** In `notes.mjs`, add a line `{ claim: 'Managers approve within an hour', from: 'me' }` and run it. Then say aloud what you would ask for each.

**Expected result.** Three of five statements are now guesses. Each becomes a prompt to look at a real case.
