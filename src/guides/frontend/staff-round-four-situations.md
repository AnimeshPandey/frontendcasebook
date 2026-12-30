---
title: "Staff round: four situations, worked"
description: "Worked answers to a design disagreement, a migration plan, an incident review and a proposal, with what the follow-up is testing."
order: 92
checked: 2026-12-30
sources:
  - name: "Google, the standard of code review"
    url: https://google.github.io/eng-practices/review/reviewer/standard.html
  - name: "Amazon, leadership principles"
    url: https://www.amazon.jobs/content/en/our-workplace/leadership-principles
  - name: "Software Engineering at Google, deprecation"
    url: https://abseil.io/resources/swe-book/html/ch15.html
  - name: "Google SRE, postmortem culture"
    url: https://sre.google/sre-book/postmortem-culture/
  - name: "Michael Nygard, documenting architecture decisions"
    url: https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions
  - name: "Rust, RFC template"
    url: https://github.com/rust-lang/rfcs/blob/master/0000-template.md
related: [frontend/the-behavioural-round, frontend/design-docs-and-decisions, frontend/migrating-without-a-big-bang]
---

## In brief

At senior and staff level, leadership questions ask how you reach a decision with other people and what it cost. The four answers below are made up to show a shape. Use your own stories in a real interview.

## How it works

### A design disagreement

> "A colleague wanted styles written in JavaScript and I wanted CSS files. We were arguing taste, so I asked what would change our minds: load time on our slowest page, and how often styles leaked between components. We built one screen both ways over two days. The CSS files painted the slowest page about 300 ms sooner and leaked no more, so we took them. We gave up typed style values, which my colleague cared about, and they wrote a lint rule to win some of that back. A year later new screens still follow the record."

Google's review guide puts the same order of authority in one line: "Technical facts and data overrule opinions and personal preferences." Amazon's principle for what happens next is to challenge, then commit once the decision is made.

**The follow-up** is "what if the numbers had gone the other way?" It tests whether you meant to be persuaded. Say what you would have done.

### A migration plan

> "Six teams used our own state store, and only one person understood it. I did not ask for a rewrite. We put one interface in front of it, moved the smallest team first, and wrote a codemod from what they taught us. A lint rule stopped new uses. Each team had a date they agreed to, and our team did the last two moves ourselves. The old store was deleted nine months later, which was three months late."

The Google book on software engineering warns that marking something deprecated and waiting rarely moves anyone: "Hope is not a strategy." Someone has to do the moving and the deleting.

**The follow-up** is "one team refused". It tests whether you can find their reason, change the plan if it is good, and escalate plainly if it is not.

### An incident review

> "A release broke checkout for forty minutes. I ran the review. The person who shipped it had followed our process. The process let a change to a shared form reach production with no test of checkout, and our alert watched errors on the server, which saw none. We added one end to end test of paying, an alert on completed orders, and a way to switch the feature off without a release. I checked the three actions a month later."

Google's guidance for blameless reviews is to find contributing causes "without indicting any individual or team". A review that ends at "be more careful" has found nothing.

**The follow-up** is "which action would you drop if you could only keep two?" It tests whether you can rank by what would have caught it or shortened it.

### A proposal

> "I proposed one component library for four products. The first page said what it cost: two people for two quarters, and slower feature work in the first. It listed what we would not do, and the case against: the products might diverge and the library become a bottleneck. We agreed to build three components first, and to go further only if at least three of the four products used them within six months. Two did. We stopped there and kept the three."

A proposal template such as Rust's asks for drawbacks, alternatives and open questions, and a decision record asks for every consequence, "not just the 'positive' ones". Answer those before someone else asks.

**The follow-up** is "how did you know to stop?" It tests whether you set the test before you were attached to the answer.

## Where it breaks in production

- **No cost.** A story where nothing was given up sounds invented or forgotten.
- **All "we".** The interviewer cannot tell what you did.
- **A villain.** If the other person was simply wrong, you have not shown you understood them.
- **No ending.** Say what happened later, including what you still regret.

## Trade-offs

A written process helps a large group and slows a small one. A short message to two people can replace a proposal. Say why the size of your process fitted the size of the risk.

## Interview questions

### Tell me about a time you disagreed with a decision that went ahead anyway. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** State the decision, your objection and its evidence, who you told, and that you then helped it succeed. Say how it turned out, even if you were wrong.

**Follow-ups**

- Would you raise it the same way again?
- When would you not commit?

**Red flags**

- Quiet non-compliance presented as principle.

</details>

### How would you move twenty teams off an old library? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Find who uses it and what the move is worth. Make the new way easier than the old, stop new uses, move a pilot, turn what you learn into a codemod and guide, set dates with owners, and budget your own team to do moves. Say how you will know it is finished.

**Follow-ups**

- What if funding is cut half way?
- How do you handle the one hard user?

**Red flags**

- A plan made of an announcement and a deadline.

</details>

### Your team caused an outage. A director asks who is responsible. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Answer that your team owns it and you will bring the causes and actions by a date. Keep the review about how the system let it happen. If there is a conduct problem, it is handled privately and separately.

**Follow-ups**

- How do you keep the actions from being forgotten?

**Red flags**

- Naming a junior engineer.
- Promising it will never happen again.

</details>

### Your proposal is rejected. What do you do? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask what would have to be true for a yes. If the objection is right, drop it and say so. If it is timing, record the decision and the trigger for looking again.

**Follow-ups**

- Tell me about one you dropped.

**Red flags**

- Building it anyway on the side.

</details>

## Practise

**Exercise.** Write your own answer to one of the four in under 200 words. Give it to someone and ask them to push with one follow-up.

**Expected result.** Your answer names what you decided, what it cost and how it ended. The follow-up is answered with a fact from the same story, not a general principle.
