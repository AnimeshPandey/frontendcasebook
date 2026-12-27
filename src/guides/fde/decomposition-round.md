---
title: "Breaking a big problem into parts"
description: "Split a large, vague goal into pieces with inputs and outputs, then build the riskiest ready piece first."
order: 6
checked: 2026-12-28
sources:
  - name: "Google SRE Workbook: Non-Abstract Large System Design"
    url: https://sre.google/workbook/non-abstract-design/
  - name: "Kubernetes: enhancement proposal template"
    url: https://github.com/kubernetes/enhancements/blob/master/keps/NNNN-kep-template/README.md
related:
  - fde/case-round
  - coding/dependency-order
  - fde/pilot-to-production
---

## In brief

An interview may give you a goal far too big for an hour and ask how you would take it apart. We cite no company's description of such a round, so prepare the skill: parts with clear edges, an order and a reason for the order.

## How it works

Write the goal as one sentence with a measure. Then cut.

- Each part has an input, an output and one owner.
- Say what is out of scope. Kubernetes proposals list non goals next to goals for this reason.
- Mark how unsure you are about each part.
- Order by dependency, and among the parts you could start now, take the most uncertain one. It is the one most able to change the plan.

Google's workbook describes design as repeated passes: propose, look at what is weak, propose again. Say when you are making a pass, so a change of plan reads as method.

Save this as `order.mjs`.

```js
// Among the parts whose needs are met, take the riskiest first.
export function buildOrder(parts) {
  if (new Set(parts.map((p) => p.name)).size !== parts.length) throw new Error('two parts share a name');
  const done = new Set();
  const order = [];
  while (order.length < parts.length) {
    const ready = parts.filter((p) => !done.has(p.name) && p.needs.every((n) => done.has(n)));
    if (!ready.length) throw new Error('the parts depend on each other in a circle, or one is missing');
    const next = ready.reduce((best, p) => (p.risk > best.risk ? p : best));
    done.add(next.name);
    order.push(next.name);
  }
  return order;
}
```

Save this as `order-check.mjs`:

```js
import { buildOrder } from './order.mjs';

const parts = [
  { name: 'screen', needs: ['answer'], risk: 1 },
  { name: 'export', needs: [], risk: 3 },
  { name: 'clean', needs: ['export'], risk: 2 },
  { name: 'login', needs: [], risk: 1 },
  { name: 'answer', needs: ['clean'], risk: 3 },
];
console.log(buildOrder(parts).join(' > '));
```

It prints:

```text
export > clean > answer > screen > login
```

Parts with the same risk keep the order of the list. Getting data out of the customer's system comes first, because nothing else is real until it works. The login, which you have built before, can wait.

## Where it breaks in production

### Parts cut by technology

"Frontend, backend, database" gives three parts that all have to finish before anything can be shown. Cut by what a user can do.

### Hidden dependencies

Approval from a security team is a part too. Put it on the list with an owner.

### Easy work first

A week of polish hides that the export does not work. Probe the unknown early, even crudely.

### No edges

Two people build the same thing and nobody builds the join. Write each input and output down.

## Trade-offs

| Order by | Gain | Cost |
|---|---|---|
| Risk | Bad news early | Early weeks show little |
| Value | Something useful soon | A late surprise can undo it |
| Ease | Visible progress | Learns the least |

## Interview questions

### What makes a part a good part? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** You can say what goes in, what comes out and how you would check it without the rest.

**Follow-ups**

- How would you check this one on its own?

**Red flags**

- Parts named after layers only.

</details>

### You have six parts and one week. What do you do? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Pick a thin path through them that a user could try, replace some parts with a person or a file, and probe the riskiest one for real.

**Follow-ups**

- Which part would you fake, and how would you tell the customer?

**Red flags**

- Promising all six at lower quality without saying so.

</details>

### The interviewer changes a constraint halfway. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Say which parts and edges the change touches, keep what still holds and reorder. A plan with clear edges changes in one place.

**Follow-ups**

- What did your first cut make harder?

**Red flags**

- Starting again from nothing, or pretending nothing changed.

</details>

## Practise

**Exercise.** Break "help a hotel chain answer guest messages in any language" into at most eight parts with needs and risk, and run `buildOrder` on them. Then make `buildOrder` name the circle when there is one.

**Expected result.** An order you can defend part by part, and an error that lists the names in the loop. If the first part is not about data or access, look again at your risk numbers.
