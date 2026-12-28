---
title: "Design an online code judge"
description: "Running code from strangers: isolation layers, limits, a queue of workers and verdicts you can trust."
order: 24
checked: 2026-12-29
sources:
  - name: "Node.js: vm"
    url: https://nodejs.org/docs/latest-v24.x/api/vm.html
  - name: "gVisor: documentation"
    url: https://gvisor.dev/docs/
  - name: "Firecracker"
    url: https://firecracker-microvm.github.io/
  - name: "Linux kernel: cgroup v2"
    url: https://docs.kernel.org/admin-guide/cgroup-v2.html
related:
  - ai/agent-sandboxing
  - system-design/job-scheduler
  - backend/queues-and-delivery
---

## In brief

A code judge takes a program from a stranger, runs it against hidden cases and says whether it passed. The design is a queue and a pool of workers. The hard part of the job is that every submission must be treated as an attack.

Interviewers want to hear the isolation boundary by name, every limit it needs and what happens to a worker after a run.

## How it works

- **Intake.** The API stores the submission and puts a job on a queue. The reader gets an id at once and polls or subscribes for the verdict.
- **Workers.** A worker takes one job, builds a fresh environment, compiles, runs each case and compares the output.
- **Isolation.** A language level context is not a boundary. Node says its `vm` module is not a security mechanism. Use a container with a user space kernel such as gVisor, or a small virtual machine such as Firecracker.
- **Limits.** Processor time, wall clock time, memory, process count and output size. On Linux, control groups set memory and process limits.
- **Network and files.** No network. A small disk of its own, thrown away after the run.

Save this as `judge.mjs`.

```js
// A code judge's first idea is to run a submission with node:vm. See what that protects.
import vm from 'node:vm';

const run = (code) => {
  try {
    return String(vm.runInNewContext(code, {}, { timeout: 100 }));
  } catch (error) {
    return error.code ?? error.message;
  }
};

console.log('a normal answer:', run('[3, 1, 2].sort().join()'));
console.log('an endless loop:', run('while (true) {}'));
console.log('no process here:', run('typeof process'));

// The sandbox object came from the host, and so did its constructor.
console.log('through a constructor:', run('this.constructor.constructor("return typeof process")()'));
console.log('host Node version read:', run('this.constructor.constructor("return process.versions.node.length > 0")()'));
```

It prints:

```text
a normal answer: 1,2,3
an endless loop: ERR_SCRIPT_EXECUTION_TIMEOUT
no process here: undefined
through a constructor: object
host Node version read: true
```

The timeout stopped the synchronous loop and `process` looked absent. The last two lines walk back to the host through `this.constructor` and read it anyway.

## Where it breaks in production

- **Trusting the language sandbox.** The sample reaches the host process from inside a `vm` context through an object the host handed in.
- **Only one time limit.** A program that sleeps uses no processor time, and one that loops uses it all. Limit both.
- **A process bomb.** Without a process limit one submission can starve the machine.
- **Output without a cap.** An endless print fills the disk or the memory of the worker that collects it.
- **Reused environments.** Files or processes left behind let one user read or change another's run.
- **Expected answers inside the sandbox.** The program can read them. Send inputs in, and compare outputs outside.
- **Noisy neighbours.** Timing changes with load, so limits need room and time verdicts near the line need a rerun.

## Trade-offs

| Boundary | Gain | Cost |
|---|---|---|
| Language context | Instant | Not a security boundary |
| Container alone | Fast, familiar | Shares the host kernel |
| Container with gVisor | System calls handled outside the host kernel | Slower system calls, some gaps in compatibility |
| Small virtual machine | A kernel of its own | Needs virtualisation support and more memory |

Running the code in the reader's own browser costs the server nothing and suits practice. The reader can fake the result, so it cannot rank anyone.

## Interview questions

### Why not run JavaScript submissions with node:vm and a timeout? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The timeout stops a synchronous loop, but one queued as a microtask escapes it, and the module is not a security boundary. Code can walk from an object to the host's function constructor and reach the process. I run the code in a separate, isolated environment.

**Follow-ups**

- Would removing globals fix it?
- What does the timeout not cover?

**Red flags**

- Says vm is safe with an empty context.
- Filters the source text for banned words.

</details>

### Which limits does one run need, and what happens when each is hit? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Processor time, wall clock, memory, processes, output and disk, with no network. The supervisor outside the sandbox kills the whole group, records which limit ended it and returns that verdict, so a memory kill is not reported as a wrong answer.

**Follow-ups**

- Who measures the time?
- How do you pick the limit for a slower language?

**Red flags**

- Lets the submitted program report its own time.
- Has a timeout and nothing else.

</details>

### A contest starts and ten thousand submissions arrive in a minute. What gives? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The queue absorbs the burst and the reader sees a position. I keep a warm pool of environments sized from run time and arrival rate, give contest jobs priority over practice, cap one user's jobs in flight, and degrade by running the first cases first. I never loosen isolation to go faster.

**Follow-ups**

- How do you size the pool?
- How do you keep one user from filling the queue?

**Red flags**

- Runs submissions inside the API servers.
- Autoscales with no thought for start time.

</details>

## Practise

**Exercise.** In the sample, pass `Object.create(null)` as the context in place of `{}` and predict the last two lines. Then add a host function to it, `Object.assign(Object.create(null), { log: () => {} })`, and run `log.constructor("return typeof process")()`.

**Expected result.** With the empty null context both routes through `this.constructor` stop finding `process`. With one host function added, the call through `log.constructor` prints `object` again. Every host value you pass in is a way back, and a null context still is not safe: the error from a rejected `import()` is another.
