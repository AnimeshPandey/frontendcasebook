---
title: Discovery and scoping
description: Turning "we want an AI assistant" into one problem, a number to move and a first slice small enough to finish.
order: 2
checked: 2026-12-27
sources:
  - name: "GOV.UK Service Manual: How the discovery phase works"
    url: https://www.gov.uk/service-manual/agile-delivery/how-the-discovery-phase-works
  - name: "GOV.UK Service Manual: How the alpha phase works"
    url: https://www.gov.uk/service-manual/agile-delivery/how-the-alpha-phase-works
  - name: "Google SRE Book: Service Level Objectives"
    url: https://sre.google/sre-book/service-level-objectives/
cases: []
book:
  - 47-api-styles-and-bff
related:
  - fde/the-role-and-the-interview-loop
  - fde/connecting-customer-systems
  - ai/evals
---

## In brief

Customers arrive with a solution: a chatbot, a dashboard, an agent. Discovery is the work of finding the problem under it, who has it, what it costs today and what would show that you fixed it. Scoping is choosing the smallest thing worth finishing. A frontend engineer has done a small version of this every time a ticket said "add a button" and the real need was something else.

## How it works

**Restate it as a problem.** The UK government's service manual gives a clean example of the move: "We need to build an interactive map to show people where our contact centres are" becomes "How can we make it easier for people to find their nearest contact centre if they need to book a face-to-face appointment?". It also says to agree what is not part of the problem, and not to start building the service during discovery.

**Watch the work.** Ask to sit with the person who does the task. Ask for the last three times it happened, not how it usually goes. Collect the real documents, including the ugly ones.

**Find the number and its baseline.** Minutes per claim, percentage of tickets reopened, days to onboard. Measure it now, or you cannot show a change later.

**Name the constraints.** Where data may live, who approves a release, which systems cannot change, when the budget ends. Separate the hard ones from the ones that are only habit.

**Test the riskiest assumption first.** The manual calls the next phase alpha: try ideas with prototypes that are only as complex as the test needs, and expect to throw the code away. Pick the assumption that would end the project if false. For an AI project it is often "the model can do this on their documents", which you can test with a few dozen real examples before building any screen.

**Write one page.**

```text
Problem     Claims handlers retype details from emailed forms. About [n] a day.
User        The handler, not the manager who asked.
Today       [measured] minutes per claim, [measured] per cent sent back.
Success     Half the typing time, with no rise in claims sent back.
First slice One form type, one team, suggestions the handler confirms.
Not doing   Automatic approval. Other form types. The customer portal.
Risk        Handwritten forms may not read well. Test 50 this week.
We need     Sample forms, one handler for an hour a day, access to the claims API.
Decide      On Friday of week 3: continue, change or stop.
```

The brackets are deliberate. A number you have not measured is a question, so write it as one.

## Where it breaks in production

### The sponsor is not the user

The person paying describes the process as designed. The person doing it has a spreadsheet, two workarounds and a reason you have not heard. Talk to both, and show each what the other said.

### A demo becomes the scope

A prototype that answers five chosen questions is taken as proof. Show it on inputs they choose, say what it cannot do, and agree how accuracy will be measured before anyone quotes a figure.

### Success nobody defined

"Make it useful" cannot fail and cannot succeed. A target needs a measure, a baseline, a level and a time. The SRE book makes a related point for services: an objective is a target value for something you actually measure, and it warns against absolute targets.

### Scope that grows by one more thing

Each request is small. Keep the "not doing" list on the page, and when something moves in, ask out loud what moves out.

### Nobody can say stop

If no date and no person decides, a pilot runs for a year. Put the decision, its date and its owner on the page.

## Trade-offs

| Choice | Gains | Costs |
|---|---|---|
| Two weeks of discovery | The right problem | Looks slow to a sponsor in a hurry |
| Build on day two | Something to react to, early trust | You may anchor everyone on the wrong thing |
| One user group first | A finished result | Others feel left out |
| Human confirms each output | Safe to start, gives you labelled data | Smaller time saving |
| Fully automatic | Large saving if it works | Needs evals, monitoring and a way back |

## Interview questions

### A customer says "we want a chatbot for our support team". What do you do first? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask what is going wrong today and for whom, then watch agents handle real tickets. Find what takes the time: searching, writing, switching tools or waiting. Propose a measure with its baseline and a small first slice, which may not be a chatbot at all.

**Follow-ups**

- They insist on a chatbot. Now what?
- What would make you advise against the project?

**Red flags**

- Naming a model and a vector database in the first minute.

</details>

### You have two weeks and a prototype to show. What do you cut? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Keep the path that tests the riskiest assumption on real data. Cut login, settings, every other user type, polish and automation of anything I can do by hand for a demo. Say which parts are faked, and what it would take to make each real.

**Follow-ups**

- The riskiest part fails on day eight. What do you show?
- Who decides what happens after?

**Red flags**

- A polished interface over a hard problem nobody has tried.

</details>

### Halfway through, the customer asks for a second feature that doubles the work. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Find out why now, because it may replace the first one. Show what it displaces and what date moves, offer a smaller version, and let the named decision owner choose. Write the choice down. Do not silently absorb it and miss both.

**Follow-ups**

- Your own sales team already said yes.
- The first feature no longer matters to them.

**Red flags**

- "Sure", or a flat no with no options.

</details>

### The data they promised does not exist in the form described. It is week two. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Tell the sponsor the same day, with examples. Say what can still be tested, what it would take to get the data, and whether the goal still holds. Offer a narrower scope that uses what exists. It is better to change or stop now than to present results from data that will not be there in production.

**Follow-ups**

- Could you generate the data?
- How do you find this in week one next time?

**Red flags**

- Building on a hand cleaned sample and not saying so.

</details>

### Tell me how you would decide whether a pilot succeeded. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** From the page agreed at the start: the measure, baseline, target and date. Compare like with like, count the errors and their cost as well as the time saved, include the people who stopped using it, and say how confident the sample size lets me be. Recommend continue, change or stop.

**Follow-ups**

- Users love it and the number did not move.
- The number moved and users hate it.

**Red flags**

- Counting messages sent as success.

</details>

## Practise

**Exercise.** An invented shipping firm says: "We want AI to handle delayed shipment emails." Write the one page for it, then list the five questions you would ask before trusting any line of your own page. Give a friend the sponsor's role and have them refuse to give you a baseline.

**Expected result.** The page names one user, one kind of email and one measure, and says what you are not doing. It has at least one bracket for a number you do not have. When refused a baseline you propose a cheap way to get one, such as timing twenty emails, and do not agree a target without it.
