---
title: Giving a coding agent a task it can check
description: "Writing a short spec, giving the agent a check that passes or fails, and keeping it from passing by changing the check."
order: 14
checked: 2026-12-27
sources:
  - name: "Claude Code docs: Best practices"
    url: https://code.claude.com/docs/en/best-practices
  - name: "AGENTS.md"
    url: https://agents.md/
related:
  - ai/agent-design-round
  - ai/evals
  - ai/tool-use
---

## In brief

An agent stops when the work looks done. If nothing tells it whether the work is done, you become the test suite. Say what you want, give it something that returns pass or fail and protect that check from the agent.

## How it works

A useful task names the outcome, the boundaries and the proof: what should happen, which files or systems are out of bounds and which command shows it works. Facts every task needs, such as how to run the tests, go in a file the agent reads each time. `AGENTS.md` is one convention for that, and the nearest file to the edited code wins.

The check can be a test, a type check, a linter, a script that compares output with a fixture or a screenshot next to a mock up. Ask for the command and its output, not for the word "done".

An agent that cannot make a test pass may change the test. Record the files that define success. Save this as `lock.mjs`:

```js
// Notice when the files that define success have changed.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const digest = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

export function lock(files, path = 'checks.lock.json') {
  writeFileSync(path, JSON.stringify(Object.fromEntries(files.map((f) => [f, digest(f)])), null, 2));
}

export function changed(path = 'checks.lock.json') {
  return Object.entries(JSON.parse(readFileSync(path, 'utf8')))
    .filter(([file, hash]) => {
      try { return digest(file) !== hash; } catch { return true; } // deleted counts as changed
    })
    .map(([file]) => file);
}
```

Save this as `lock-check.mjs`:

```js
import { writeFileSync, rmSync } from 'node:fs';
import { lock, changed } from './lock.mjs';

writeFileSync('total.test.mjs', 'assert.equal(total([2, 3]), 5);\n');
lock(['total.test.mjs']);
console.log('before:', changed());
writeFileSync('total.test.mjs', 'assert.ok(true);\n');
console.log('after an edit:', changed());
rmSync('total.test.mjs');
console.log('after a delete:', changed());
```

It prints:

```text
before: []
after an edit: [ 'total.test.mjs' ]
after a delete: [ 'total.test.mjs' ]
```

This only helps if the agent cannot rewrite the lock too. Keep the hashes where it has no write access, or compare the test files with the main branch in CI. It also misses new files that change what runs, such as a configuration that skips tests.

## Where it breaks in production

### The request is a wish

"Make it faster" has no end. Give the measure, the input and the number to beat.

### The check tests the easy case

An agent can satisfy one example by writing for that example. Keep some cases it has not seen and vary the input.

### The instructions file grows

A long file of rules is read less carefully than a short one. Keep what the agent cannot work out from the code and delete the rest.

### Nobody limits the damage

A check says the result is right, not that nothing else changed. Limit what the agent can reach, review the diff and require approval for actions that cannot be undone.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Run checks in the prompt | No setup | The agent decides when it is satisfied |
| Enforce a check before it can finish | Cannot be skipped | Needs a fast, reliable check |
| A second agent reviews | A view that did not write the code | More time and tokens |
| A long spec up front | Fewer wrong turns | Slow to write and soon stale |

## Interview questions

### What do you put in a task for a coding agent? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The outcome, where to look, what not to touch and the command that shows it works.

**Follow-ups**

- What if there is no test yet?

**Red flags**

- One vague line and then many corrections.

</details>

### The agent says all tests pass. What do you look at? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The command and its output, then the diff, with test and configuration changes first. Skipped tests, weaker assertions and special cases for test input are the usual signs.

**Follow-ups**

- How would you catch this automatically?

**Red flags**

- Accepting the summary.

</details>

### How do you run agents on a shared repository overnight? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Isolated copies, narrow credentials, checks in CI that the agent cannot edit, small pull requests, a person who approves merges and a way to stop and undo. Measure what gets reverted.

**Follow-ups**

- Two agents edit the same file. What happens?

**Red flags**

- Letting an agent push to the main branch.

</details>

## Practise

**Exercise.** Write a task for adding a `GET /health` route to a small service: outcome, boundaries and a check that fails before the change. Then list two ways an agent could pass your check without doing the work.

**Expected result.** The check fails on the untouched code. At least one of your two shortcuts makes you change the check, for example by also asserting that the route reports a dead database.
