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

A coding agent can misread you and not know it. Write down what must be true when it finishes. Choose a command that fails until that is true. Then keep that command out of the agent’s reach.

## How it works

‘Add a health check’ invites a handler that returns 200 whatever happens. Compare: ‘Add `GET /health` that answers 503 when the database does not respond. Do not touch authentication. `health.test.mjs` must pass.’ The second names the outcome, the boundary and the proof.

Facts that every task needs, such as how to run the tests, belong in a file the agent reads each time. `AGENTS.md` is one convention, and the nearest file to the edited code wins. The check can be anything that passes or fails by itself: a test, a type check, a build or a script that compares output with a saved file. When the agent reports back, read the command it ran and what that command printed.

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

It sees only the files you list, so list the test runner settings, `package.json`, fixtures and this script too. It helps only if the agent cannot rewrite the hashes: keep them where it has no write access, or compare the files with the main branch in CI, and fail the job when the list is not empty.

## Where it breaks in production

### The request is a wish

"Make it faster" has no end. Give the measure, the input and the number to beat.

### The check tests the easy case

An agent can satisfy one example by writing for that example. Keep some cases it has not seen and vary the input.

### The instructions file grows

A rule added after every mistake soon makes a file nobody can follow. Review it like code and remove what no longer earns its place.

### Nobody limits the damage

A check covers what it tests, not what else changed. Limit what the agent can reach, review the diff and require approval for actions that cannot be undone.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Ask for the check in the task | Nothing to set up | Nothing forces it to run |
| A hook that blocks finishing | Runs every time | Needs a fast check, and a tool may cap how long it blocks |
| A second agent reviews | Reads the change without the first one’s assumptions | More time and tokens |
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
