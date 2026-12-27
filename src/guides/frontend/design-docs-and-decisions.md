---
title: "Design documents and decision records"
description: "When to write one, what goes in it, how to get it reviewed, and a small check that stops a decision record from saying only the good news."
order: 5
checked: 2026-12-28
sources:
  - name: "Michael Nygard, Documenting Architecture Decisions"
    url: https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions
  - name: "Martin Fowler, Architecture Decision Record"
    url: https://martinfowler.com/bliki/ArchitectureDecisionRecord.html
  - name: "Design Docs at Google"
    url: https://www.industrialempathy.com/posts/design-docs-at-google/
  - name: "MADR, a decision record template"
    url: https://adr.github.io/madr/
cases: [design-system-major-version, micro-frontend-boundary-drift]
book: [84-decision-frameworks-and-adrs]
related: [frontend/code-review-round]
---

## In brief

A design document argues for an approach before it is built. A decision record is a short note of one decision, kept with the code, for the person who asks "why is it like this?" two years later. Write the first when the answer is not obvious. Write the second when undoing the choice would be expensive.

## How it works

### The design document

[Google's habit](https://www.industrialempathy.com/posts/design-docs-at-google/), as one of its engineers describes it, is an informal document with no fixed shape that puts the trade-offs first. These parts cover most frontend work:

- **Context.** What is true today, in facts.
- **Goals and non-goals.** A non-goal is something that could reasonably be a goal and is left out on purpose. "Offline editing is not part of this" saves a week of argument.
- **The proposal.** The shape of it: who owns which state, what the interface to the server looks like, what happens when it fails.
- **Alternatives.** What else would have worked, and what each one costs.
- **Risks and rollout.** How you find out it is wrong, and how you go back.

The same article says when to skip it: if the solution is clear and there are no trade-offs to discuss, write the code.

### The decision record

[Michael Nygard's format](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions) has a title, a status, the context, the decision and its consequences, on one or two pages. Records are numbered and kept in the repository. A reversed decision is not edited away: the old record is marked superseded and points to the new one. Consequences include the bad ones.

```markdown
# 7. Keep form drafts in IndexedDB

Status: accepted

## Context

Support reports lost answers when a tab is closed. The longest form takes
fifteen minutes. Drafts hold addresses, so they must be removable.

## Decision

We will save a draft per form in IndexedDB, one second after typing stops,
and delete it on submit or after seven days.

## Consequences

- Good: a closed tab no longer loses work.
- Bad: personal data now sits on the device, so sign-out must clear it.
- Bad: two open tabs can overwrite each other's draft.
```

## Where it breaks in production

### The document arrives after the code

Reviewers can then only approve or block a finished thing. Send a page early, with the question you are unsure of at the top.

### Nobody disagreed, and nobody read it

A long document sent to everyone gets silence. Ask two or three named people, give a date and say what you want from each.

### The record says only why it is good

The next team cannot tell whether the costs were seen or missed. List what gets harder and what would make you change your mind.

### It is edited until it matches what happened

History is lost and the reasons with it. Change the status and write a new record.

## Trade-offs

Writing costs days that could go on building, and pays when several people or teams must agree, or when the choice is hard to undo. A prototype answers "can it work" faster than a document. A document answers "should we, and what else did we consider" better than a prototype. Many teams do both: a day of prototype, then one page.

## Interview questions

### What is in a decision record, and why keep old ones? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A title, a status, the context, the decision and the consequences. Old records stay so a later reader knows what was decided, why, and what replaced it.

**Follow-ups**

- What would make you write one for a library choice?
- Where do you keep them?

**Red flags**

- Describing a wiki page that is rewritten in place.

</details>

### Two senior engineers disagree in the comments of your design document. What do you do? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Move it out of the comments: write both positions so each person agrees with their own, name the fact that would settle it, and get that fact with a measurement or a small prototype. If it is taste, the person who owns the area decides and the record says so.

**Follow-ups**

- What if there is no time to measure?
- How do you write the loser's concern down?

**Red flags**

- Waiting until one of them gives up.
- Choosing by seniority and recording no reason.

</details>

### Tell me about a decision you made that turned out wrong. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A real case: what you knew then, what you chose and why, the signal that showed it was wrong, what it cost and what you changed, both in the system and in how you decide.

**Follow-ups**

- What would have shown it earlier?
- Who did you tell, and when?

**Red flags**

- A story where someone else was wrong.
- No signal and no change, only hindsight.

</details>

## Practise

**Exercise.** Save the record above as `0007.md` and this as `check-adr.mjs`, then run `node check-adr.mjs 0007.md`.

```js
// Fails a decision record that is missing a part or lists no downside.
import { readFileSync } from 'node:fs';

const text = readFileSync(process.argv[2], 'utf8');
const problems = [];
for (const part of ['Context', 'Decision', 'Consequences']) {
  if (!new RegExp(`^## ${part}\\s*$`, 'm').test(text)) problems.push(`no "${part}" section`);
}
if (!/^Status: (proposed|accepted|deprecated|superseded by \d+)\s*$/m.test(text)) problems.push('no valid status');
if (!/^- Bad:/m.test(text)) problems.push('no downside listed');

console.log(problems.length ? problems.join('\n') : 'ok');
process.exitCode = problems.length ? 1 : 0;
```

**Expected result.** It prints `ok`. Delete the two "Bad" lines and it prints `no downside listed`. A check cannot tell whether the downsides are the real ones. That is what the reviewers are for. You can draft a record with the [decision record builder](/tools/adr/).
