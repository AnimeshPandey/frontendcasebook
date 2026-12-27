---
title: "Forward deployed engineer: the job and the interviews"
description: "What forward deployed engineering posts ask for, how the work runs from discovery to production, and how to prepare for the interviews."
order: 1
checked: 2026-12-27
sources:
  - name: "Anthropic job post, Forward Deployed Engineer"
    url: https://job-boards.greenhouse.io/anthropic/jobs/5302966008
  - name: "OpenAI job post, Forward Deployed Engineer (FDE), San Francisco"
    url: https://jobs.ashbyhq.com/openai/967f94aa-1706-4dba-ac89-bfbc2c38b688
  - name: "Palantir job post, Forward Deployed Software Engineer, New York"
    url: https://jobs.lever.co/palantir/dab396d4-2f14-4796-aac0-0d82883dccf0
  - name: "OpenAI interview guide"
    url: https://openai.com/interview-guide/
  - name: "Anthropic job board feed (used for the counts)"
    url: https://boards-api.greenhouse.io/v1/boards/anthropic/jobs?content=true
  - name: "OpenAI job board feed (used for the counts)"
    url: https://api.ashbyhq.com/posting-api/job-board/openai
  - name: "Palantir job board feed (used for the counts)"
    url: https://api.lever.co/v0/postings/palantir?mode=json
cases: [evals-regression-golden, human-approval-gate-deploy, agent-loop-plan-act-observe]
related: [ai/rag-pipeline]
---

## In brief

A forward deployed engineer (FDE) builds software inside a customer's problem, with the customer's data and systems, until it is running and used. The title is closely tied to Palantir, whose postings call it Forward Deployed Software Engineer, and AI labs now hire for it too.

From the frontend you already bring two things the job needs: turning a vague request into something a person can click, and hearing what users mean. What is usually new is owning the whole path, including data you did not design and systems you cannot change.

## How it works

The postings describe one loop. OpenAI's lists [discovery, technical scoping, system design, build and production rollout](https://jobs.ashbyhq.com/openai/967f94aa-1706-4dba-ac89-bfbc2c38b688), measured by adoption and effect on the customer's work. Anthropic's asks for [production applications built inside customer systems](https://job-boards.greenhouse.io/anthropic/jobs/5302966008), plus artifacts such as MCP servers and agent skills. Palantir's describes working [side by side with customers](https://jobs.lever.co/palantir/dab396d4-2f14-4796-aac0-0d82883dccf0) on business-critical data, and owning projects end to end.

In order, the work looks like this:

1. **Discovery.** Watch the work being done. Find who does it, how often, what it costs when it goes wrong, and where the data lives.
2. **Scoping.** Pick one workflow. Write down what counts as success and what you will not build.
3. **Prototype.** Something real users can try, on real data, in days.
4. **Production.** Sign-in, permissions, logging, evals, a way to roll back, and someone who owns it after you.
5. **Feed it back.** Turn what you built by hand into a pattern, a tool or a product change.

### What the postings ask for

On 27 December 2026 the public job feeds of Anthropic, OpenAI and Palantir held 101 engineering openings with "forward deployed" in the title, leaving out managers, strategists and other non-building roles. Counting identical descriptions once leaves 94. Many are still near copies of one another for different cities or teams, most of all at OpenAI, so read the columns as postings and not as different jobs. This table counts how many of the 94 use each term.

| Term in the description | All 94 | Anthropic, of 7 | OpenAI, of 32 | Palantir, of 55 |
|---|---|---|---|---|
| Travel | 87 | 7 | 32 | 48 |
| Python | 81 | 7 | 21 | 53 |
| TypeScript or JavaScript | 78 | 7 | 20 | 51 |
| React, frontend or full stack | 68 | 0 | 23 | 45 |
| Production | 55 | 7 | 32 | 16 |
| Cloud, AWS, GCP or Azure | 52 | 0 | 6 | 46 |
| Evals or evaluation | 34 | 6 | 26 | 2 |
| Prototype | 34 | 2 | 23 | 9 |
| Agents | 13 | 7 | 4 | 2 |
| MCP | 5 | 5 | 0 | 0 |
| RAG or retrieval augmented | 0 | 0 | 0 | 0 |

Read it with care. A word match cannot tell "required" from "nice to have", the Palantir group includes internships and government roles with different wording, and postings close. Still, two things stand out. OpenAI's postings name production and evals far more often than agents or MCP, while all seven of Anthropic's name agents. And travel is normal: the posts linked above mention about 25% (Anthropic), up to 50% (OpenAI) and up to 25% (Palantir).

## Where it breaks in production

These are the failure points to plan for, and the ones an interviewer is likely to press on.

- **Nobody owns the data.** The demo ran on a spreadsheet someone exported once. Production needs a feed, a permission model and a person who answers when it changes. Ask for both in week one.
- **Success was never written down.** "Saves time" cannot be checked. "Median handling time of this ticket type, measured from the ticket system" can.
- **The prototype becomes the product.** A demo with a shared key and no logging gets users before it gets an owner. Say what it is not, in writing, the day you show it.
- **Quality is judged by anecdote.** One bad answer in a steering meeting outweighs a hundred good ones unless you have a test set and a number to show.
- **Every customer gets a fork.** The third copy of the same integration is a product gap. Report it as one.
- **You become the support desk.** Plan the handover when you scope the work, with a named owner on their side.

## Trade-offs

| Choice | For | Against |
|---|---|---|
| Ship the rough version this week | Real feedback early, trust from the users | Shortcuts that may stay |
| Build it properly first | Fewer surprises at launch | Months can pass before anyone learns it was the wrong thing |
| Custom code for this customer | Fits their process exactly | You or someone maintains it forever |
| Bend their process to the product | Cheap to run and upgrade | Users may not adopt it |
| Do it for them | Fast | Nothing is left behind when you leave |
| Teach their engineers | It survives you | Slower, and needs their time |

## Interview questions

OpenAI's [interview guide](https://openai.com/interview-guide/) describes the company's process as a whole, not rounds for this role: a skills assessment that may be pair coding, a take-home or a technical test, then about four to six hours of final interviews, with rules on AI tools that differ by interview. So prepare for the work described in the postings. These four questions are written for this page.

### A hospital group says it wants "AI to cut paperwork". What do you do in your first week? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Narrow it before building. Sit with the people doing the paperwork, list the documents and count how often each is produced. Pick one with high volume, a low cost of error and data you can reach. Agree on a measure and a baseline, then name the security and privacy constraints that decide where the system can run. End the week with a one-page scope and a rough prototype on sample data.

**Follow-ups**

- The most painful document is also the riskiest. Which do you start with?
- Who has to say yes before you see real records?

**Red flags**

- Proposing an architecture before asking what the paperwork is.
- No mention of privacy with health data.

</details>

### The demo works on ten documents and they want it live on Monday. What do you check? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Who may see what, where secrets live, what gets logged, and what happens when a dependency is down. Then quality on a larger sample chosen to include the ugly inputs, a limit on cost and rate, a human check on any action that cannot be undone, and a switch to turn it off. Offer a limited rollout to a named group on Monday with those in place, and say plainly what is not ready.

**Follow-ups**

- The customer refuses the limited rollout. What now?
- Which single item would you never ship without?

**Red flags**

- "Sure, we can harden it later."
- A flat no with no smaller thing to offer.

</details>

### Explain to a finance director why the assistant sometimes answers differently. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Use their terms. The model writes each answer fresh, choosing among likely next words, so wording varies. What matters is whether the facts and figures hold, and you protect those by making it quote the source, keeping calculations in ordinary code, and testing a fixed set of questions every time anything changes. Offer to show that test report.

**Follow-ups**

- Can you make it answer the same way every time?
- What would you say after it gave a wrong number?

**Red flags**

- Talking about temperature and tokens without answering the worry.
- Promising it will never be wrong.

</details>

### Two customers ask for nearly the same custom feature. What do you do? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Write down where they match and where they differ. Deliver the first one so the shared part has a clean boundary, and take the pattern to the product team with both cases as evidence. Be open with each customer about what is standard and what is theirs, and never move one customer's data or confidential process into another's build.

**Follow-ups**

- The product team says no. What do you do then?
- How do you keep the two copies from drifting apart?

**Red flags**

- Copying the code across without thinking about who owns it.
- Building a general framework before either customer has the feature.

</details>

## Practise

**Exercise.** Make up a customer: a freight company whose staff retype delivery notes into a billing system. Write one page: the workflow today, who does it, the data and who owns it, the measure and its baseline, what you will build in three days, what you will not build, and what could stop you. Then explain it aloud in two minutes to someone who does not write code.

**Expected result.** Every success measure can be checked with data that exists. The page names an owner for the data and one for the system after you leave. If you cannot fill either name, or the listener cannot say back what you will build, the note is not done.
