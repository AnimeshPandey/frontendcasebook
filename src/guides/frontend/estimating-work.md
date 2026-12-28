---
title: "Estimating without pretending to know"
description: "Why plans run late, how to estimate from what happened before, and how to say how unsure you are without hiding it."
order: 23
checked: 2026-12-28
sources:
  - name: "Buehler, Griffin and Ross, Exploring the planning fallacy"
    url: https://web.mit.edu/curhan/www/docs/Articles/biases/67_J_Personality_and_Social_Psychology_366,_1994.pdf
  - name: "Flyvbjerg, From Nobel Prize to project management"
    url: https://arxiv.org/abs/1302.3642
  - name: "DORA, Working in small batches"
    url: https://dora.dev/capabilities/working-in-small-batches/
cases: []
book: [84-decision-frameworks-and-adrs, 85-tech-debt-and-roi]
related: [frontend/design-docs-and-decisions, frontend/agreeing-an-api-contract, frontend/releasing-safely]
---

## In brief

People picture the work going to plan and set aside how long similar work took. Use the record, split the work, and give a range with its reasons.

## How it works

### Why a single number runs late

In a 1994 study, psychology students finishing an honours thesis were asked when they would hand it in. Their average best guess was 33.9 days. The average real time was 55.5 days, counting the 33 of 37 who had finished when the records stopped. Only 29.7% finished by their own guess. Fewer than half finished even by the date they gave for everything going as poorly as it could.

In a later study from the same paper, only recalling past deadlines did not help. People who also had to connect that past to the task in hand lost the optimism on average. Their single guesses were still no more accurate.

### Look at similar work first

Flyvbjerg calls this reference class forecasting: take past projects like this one, see what happened to them, and place yours among them. For a team, that can be the last ten changes of the same kind, counted from first commit to live.

```js
// Days from start to live for the last ten tasks of this kind (made up).
const days = [2, 3, 3, 4, 5, 5, 6, 9, 14, 21];
const at = (share) => [...days].sort((a, b) => a - b)[Math.ceil(share * days.length) - 1];
console.log(`half were done within ${at(0.5)} days, 9 in 10 within ${at(0.9)} days`);
```

It prints `half were done within 5 days, 9 in 10 within 14 days`. The second number is the honest one to plan a dependency on.

### Split until each part is known

Break the work into pieces that can each ship or be checked. A piece you cannot describe does not get an estimate. It gets a short, fixed time to find out, and the estimate comes after.

### Say the range and what moves it

"Three to eight days. Three if the API returns what its schema says. Eight if the stored dates need converting. I will know which by Tuesday."

## Where it breaks in production

- The range is dropped on the way up and the low number becomes a promise.
- Review, waiting, release and the fixes after release are left out. Measure to live, not to "code done".
- The record comes from a different kind of work.
- Each person adds a private margin, so nobody can tell what is known.
- New facts arrive and the old date is kept.

## Trade-offs

- A reference class needs a record. In the first month you have none, so write down dates now.
- Small pieces give early feedback, which DORA links with better delivery. Splitting and integrating also costs time.
- A wide range is honest and hard to plan around. Say what would narrow it and when.

## Interview questions

### You said two days and it has been four. What do you say? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Say it as soon as you see it, with what was found, what is left and a new range. Ask whether the scope or the date should move.

**Follow-ups**

- When should you have spoken?
- What would you record for next time?

**Red flags**

- Working late in silence to hit the first number.

</details>

### How do you estimate something you have never done? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Find the parts that resemble work you have done and use their record. Put a time limit on finding out the unknown parts, and estimate after that.

**Follow-ups**

- What goes into the time limit?
- What if the answer is still unclear?

**Red flags**

- A confident number with nothing behind it.

</details>

### A manager asks for one date. What do you give? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** A date you expect to meet most of the time, with what it assumes, and the earlier date it could be if the risks do not happen. Offer what can be cut to protect it.

**Follow-ups**

- Which risk would you check first?
- What do you do when an assumption fails?

**Red flags**

- The most hopeful case presented as the plan.

</details>

### A migration must be planned for next quarter and much of it is unknown. How? (staff)

<details>
<summary>Answer</summary>

**Strong answer.** Spend a fixed, early slice on the riskiest part, move one real screen end to end, and use that to size the rest. Commit to a checkpoint and a decision, not to a final date on day one.

**Follow-ups**

- What would make you stop at the checkpoint?
- How do you report progress?

**Red flags**

- A detailed quarter plan built before any code was moved.

</details>

## Practise

**Exercise.** List your last ten finished tasks of one kind with the day you started and the day each went live. Put the durations in the script above.

**Expected result.** Two numbers: the time half of them took, and the time nine in ten took. Compare both with what you would have guessed for the next one.
