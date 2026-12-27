---
title: "Reviewing a design document"
description: "Read a proposal for what is missing: the problem, the other options, the failure path and the way back."
order: 11
checked: 2026-12-28
sources:
  - name: "Kubernetes: enhancement proposal template"
    url: https://github.com/kubernetes/enhancements/blob/master/keps/NNNN-kep-template/README.md
  - name: "Rust RFC template"
    url: https://github.com/rust-lang/rfcs/blob/master/0000-template.md
  - name: "PEP 1: PEP Purpose and Guidelines"
    url: https://peps.python.org/pep-0001/
  - name: "Google engineering practices: the standard of code review"
    url: https://google.github.io/eng-practices/review/reviewer/standard.html
related:
  - fde/project-deep-dive
  - backend/api-design
  - backend/sagas
---

## In brief

Staff work often hands you someone else's proposal, and an interview may too. The weak review argues about wording. The strong one finds what the document does not say and what happens when the plan fails.

## How it works

Read once for the problem, once for the plan and once for failure. Public proposal templates are good checklists.

| Ask | Where the question comes from |
|---|---|
| What problem, and how will we know it worked? | Kubernetes asks for goals, Rust for motivation |
| How can it fail? | Kubernetes asks for risks and how to reduce them |
| What is out of scope? | Kubernetes proposals list non goals |
| What else was considered? | Rust asks for alternatives, Python for rejected ideas |
| What are the drawbacks? | Rust has a section for them |
| How is it tested and rolled back? | Kubernetes asks for a test plan and whether it can be turned off again |
| What is still unknown? | Rust asks for unresolved questions |

Sort your comments. Say which ones block, which are suggestions and which are questions. Google's guide to code review says technical facts and data overrule opinions and preferences. Back a comment with a fact where you can.

Here is a short proposal, invented for practice.

> We will move orders to the new database on Friday night. A script copies the table, then we switch the app to the new one. It is faster, so this is safe. Testing will happen after release.

Marks worth making: no measure for "faster", nothing about writes that arrive during the copy, no check that the copy is complete, no way back once new orders land, testing after release, and no owner for Friday night.

## Where it breaks in production

### Style comments first

Twenty small notes bury the one that loses data.

### Approval by silence

Nobody objected because nobody read it. Name the reviewers and what each is checking.

### No decision recorded

The thread ends and the same debate returns in a month. Write what was decided and why.

### Review as a gate only

The author hides the draft until it is finished. Ask to see the problem statement first.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Short document early | Cheap to change | Many open questions |
| Full document later | Fewer surprises | Hard to change course |
| Meeting | Fast back and forth | Loud voices, no record |
| Written comments | Time to think | Slower |

## Interview questions

### What do you look for first? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The problem and how success is measured. A good plan for the wrong problem is the costliest mistake.

**Follow-ups**

- The problem section is one line. What now?

**Red flags**

- Starting with naming.

</details>

### You think the whole approach is wrong. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Check that you understand the constraints, say the risk with an example, offer the other approach with its own costs and talk soon, before more work rests on it.

**Follow-ups**

- The author disagrees. Who decides?

**Red flags**

- A wall of comments and no alternative.

</details>

### Your team's reviews are slow and shallow. Fix it. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Find where time goes, ask for shorter documents earlier, name reviewers by concern, set a response time and record decisions. Then look at which incidents a review could have caught.

**Follow-ups**

- How do you know it improved?

**Red flags**

- A longer template as the only change.

</details>

## Practise

**Exercise.** Rewrite the Friday proposal so that each mark above is answered in one or two sentences.

**Expected result.** A plan with a measure, a way to keep the copies in step, a check before switching, a way back, tests before release and a named owner.
