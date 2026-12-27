---
title: "The project deep dive: talk about one thing you built"
description: "Prepare one project so that any follow-up lands: your part, the choice, the other options, the evidence and the mistake."
order: 7
checked: 2026-12-28
sources:
  - name: "OpenAI interview guide"
    url: https://openai.com/interview-guide/
  - name: "Google SRE Book: Postmortem culture"
    url: https://sre.google/sre-book/postmortem-culture/
  - name: "Rust RFC template"
    url: https://github.com/rust-lang/rfcs/blob/master/0000-template.md
related:
  - fde/design-doc-review
  - fde/case-round
  - fde/the-role-and-the-interview-loop
---

## In brief

Some interviews go deep on one project of yours, and the first answer matters less than the fifth follow-up. OpenAI's guide does not name such a round. It does ask to see how you consider and solve problems, and a real project shows that well.

## How it works

Choose a project where you made decisions that could have gone another way. Then write one page.

| Part | What to write |
|---|---|
| Problem | Who was hurt and how you knew |
| Your part | What you decided or built, said as "I" |
| Options | At least two you did not take, and why |
| Evidence | What you measured before and after |
| Trouble | What went wrong and what you changed |
| Next time | What you would do differently |

Design proposals such as Rust's ask authors to set out drawbacks and alternatives. Answer those two before you are asked.

For trouble, borrow the blameless postmortem: describe the causes that let it happen, without naming a person as the fault. It shows judgement, and many teams expect it at work.

Keep confidential things confidential. Say what you cannot share and describe the shape of the problem instead.

## Where it breaks in production

### "We" all the way down

The listener cannot tell what you did.

### A result with no before

"It got much faster" invites "from what?". If you did not measure, say so and say how you judged it.

### No rejected option

A choice with no alternative sounds like the only thing you knew.

### The blame story

The failure was another team's. The interviewer now wonders what you will say about this team.

## Trade-offs

| Project | Good for | Risk |
|---|---|---|
| Large and recent | Scope and influence | Your part may look small |
| Small and all yours | Depth | May not show senior reach |
| A failure | Judgement | Needs a clear change you made |
| Old | Well rehearsed | Details and tools have moved |

## Interview questions

### Which part was yours? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Name the decisions and code that were yours, and credit others by role for theirs.

**Follow-ups**

- What would have happened without you?

**Red flags**

- Taking credit for the whole team's work.

</details>

### Why not the obvious alternative? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Say what you chose, state the alternative fairly, give the constraint that ruled it out and say what would change your mind.

**Follow-ups**

- Is that constraint still true today?

**Red flags**

- Calling the alternative foolish.

</details>

### Someone senior disagreed. What did you do? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Say their concern in their terms, what evidence you gathered, how the decision was made and what you did afterwards, including if it went against you.

**Follow-ups**

- Were they right about anything?

**Red flags**

- Going around them, or a story where you never lose.

</details>

## Practise

**Exercise.** Write the page for one project. Record yourself answering "why not the alternative?" and "what went wrong?" in two minutes each. Play them back.

**Expected result.** Each answer names your own action in the first two sentences, gives one piece of evidence and ends without a long wind down.
