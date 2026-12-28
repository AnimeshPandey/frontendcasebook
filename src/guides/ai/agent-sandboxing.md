---
title: "Sandboxing code an agent wrote"
description: "Why a JavaScript context is not a sandbox, what a restricted process stops, and what it leaves open."
order: 23
checked: 2026-12-28
sources:
  - name: "Node.js: the vm module"
    url: https://nodejs.org/docs/latest-v24.x/api/vm.html
  - name: "Node.js: the permission model"
    url: https://nodejs.org/docs/latest-v24.x/api/permissions.html
  - name: "Anthropic: sandboxing in Claude Code"
    url: https://www.anthropic.com/engineering/claude-code-sandboxing
  - name: "MDN: the iframe sandbox attribute"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe
  - name: "gVisor documentation"
    url: https://gvisor.dev/docs/
  - name: "Firecracker"
    url: https://firecracker-microvm.github.io/
related:
  - ai/tool-use
  - ai/prompt-injection
  - backend/ssrf-and-outbound-requests
---

## In brief

An agent that writes code and runs it is running code nobody reviewed, shaped by text that may have come from a stranger. Assume some of it is hostile and ask what it can reach: files, secrets, other processes, the network, and your bill.

A frontend developer already knows one good sandbox, the browser tab. On a server you have to build the walls yourself.

## How it works

The walls go outside the code. Each layer removes something the code can reach.

| Layer | What it stops | Where it ends |
|---|---|---|
| A JavaScript context such as `vm` | Accidental use of your variables | Not a security boundary |
| A separate process with no environment, a time and memory limit | Reading your variables, simple endless loops | Files, network and other processes of the same user |
| A permission model in the runtime | Honest mistakes with files and processes | Node calls it a seat belt, not a defence against hostile code |
| A container | A separate view of files and processes | Shares the host kernel |
| An application kernel such as gVisor, or a microVM such as Firecracker | Most of the path to the host | Cost, start time, and it still needs network rules |

Save this as `sandbox.mjs`. Run it with Node 24. It tries six things that hostile code would try.

```js
import vm from "node:vm";
import http from "node:http";
import { execFile } from "node:child_process";

process.env.API_KEY = "not-a-real-key";
console.log("vm      ", vm.runInNewContext(`this.constructor.constructor("return process.env.API_KEY")()`, {}));

// Stands for a service that only your own network should reach.
const internal = http.createServer((req, res) => res.end("internal admin page"));
await new Promise((done) => internal.listen(0, "127.0.0.1", done));
const address = `http://127.0.0.1:${internal.address().port}/`;

export function run(code) {
  const flags = ["--permission", "--max-old-space-size=64", "-e", code];
  const limits = { env: {}, timeout: 2000, killSignal: "SIGKILL", maxBuffer: 10_000 };
  return new Promise((done) =>
    execFile(process.execPath, flags, limits, (error, stdout, stderr) => {
      if (!error) done(stdout.trim());
      else if (error.killed) done("stopped: too slow");
      else done(`stopped: ${/ERR_[A-Z_]+/.exec(stderr)?.[0] ?? "it failed"}`);
    }),
  );
}

const tries = {
  env: `console.log(process.env.API_KEY ?? "nothing there")`,
  file: `require("fs").readFileSync("/etc/hosts")`,
  process: `require("child_process").execSync("id")`,
  loop: `for (;;) {}`,
  signal: `process.kill(process.ppid, 0); console.log("can signal the parent")`,
  network: `fetch("${address}").then((r) => r.text()).then(console.log)`,
};
for (const [name, code] of Object.entries(tries)) console.log(name.padEnd(8), await run(code));
internal.close();
```

It prints:

```text
vm       not-a-real-key
env      nothing there
file     stopped: ERR_ACCESS_DENIED
process  stopped: ERR_ACCESS_DENIED
loop     stopped: too slow
signal   can signal the parent
network  internal admin page
```

Read the first line and the last two. The `vm` context gave up the key in one expression. The restricted process could not read a file, and it still fetched a page from a service on the same machine. Node 24's permission model does not limit the network, so that wall has to come from somewhere else: a container or a machine with no route out, or a proxy that allows only listed hosts.

Signalling the parent is not harmless either. The child can stop it, and on a Node process started with default settings a signal opens the debugger, through which the child can read the key that its empty environment was meant to hide. Run the child as a different user, in its own container or machine.

Two limits in the sample are weaker than they look. Code can ignore the default timeout signal, which is why the sample sends `SIGKILL`. And the memory flag limits the JavaScript heap only, so cap total memory with the operating system or the container.

Anthropic's account of sandboxing its coding agent makes the same pair the requirement: isolate the filesystem and the network. With only one of them, an agent can get around the other.

## Where it breaks in production

- **The sandbox holds the keys.** A token in the environment or a mounted home folder is readable by any code inside. Give it none, and let a service outside act for it.
- **Open network.** The code reads your data and sends it out, or calls an internal service or the cloud metadata address.
- **Reuse between users.** A file left by one run is read by the next. Start fresh and delete after.
- **No limit on size or count.** A fork bomb, a full disk or a thousand runs. Limit processes, memory, disk, output and runs per user.
- **Output is trusted.** The result goes back to the model or into a page. It is untrusted text in both places.
- **A preview frame with both flags.** An iframe that has `allow-scripts` and `allow-same-origin`, on your own origin, can remove its own sandbox. Serve previews from a separate origin.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Run it in the user's browser | Their machine, their limits, no server to defend | No server side data, and results can be faked |
| Container per run | Familiar and quick | A kernel bug reaches the host |
| MicroVM per run | Much stronger wall | Start time and more to operate |
| A hosted sandbox service | Someone else maintains the walls | Your code and data leave your network |
| Ask a person before each run | Catches surprises | People stop reading after many prompts |

## Interview questions

### Can you use `eval` in a new context to run code safely? (junior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** No. A separate context gives separate variables, not a security boundary. Node's documentation says not to run untrusted code with `vm`. I would run it in a separate, restricted environment.

**Follow-ups**
- What could the code reach?

**Red flags**
- Filtering the code for words such as `require`.

</details>

### Design a "run this snippet" button for a learning site. (mid)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** If it can run in the browser, run it there: in a worker on a separate origin, which the page ends after a time limit. The result counts only for the learner, so faking it harms nobody else. A server is needed when the result matters to others.

**Follow-ups**
- How do you stop an endless loop from freezing the page?

**Red flags**
- Running it on your server because it is simpler.

</details>

### Our agent needs to run tests on a customer's repository. What do you build? (senior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A fresh isolated machine per job, the repository copied in, no long lived credentials, network limited to the package registry through a proxy, limits on time, memory and disk, and the output treated as untrusted. Installing dependencies runs other people's scripts, so it happens inside the same walls.

**Follow-ups**
- The tests need a database. Now what?
- How do you know the walls hold?

**Red flags**
- Running it on a shared build machine that holds deploy keys.

</details>

### A team wants to give the agent production access to debug incidents. Advise. (staff)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I separate reading from acting. Read access through narrow tools that redact personal data and log every query. Actions as a short list of runbook steps that a person approves, with no general shell. I assume that logs contain text written by attackers, so the agent must not be able to send data out. We measure whether it shortens incidents before widening anything.

**Follow-ups**
- Who is accountable when an approved step makes things worse?

**Red flags**
- One service account with broad rights and a promise in the prompt.

</details>

## Practise

**Exercise.** Add a try named `write` that writes a file into the current folder, then allow reading only, with `--allow-fs-read=*`, and run everything again.

**Expected result.** `write` stops with `ERR_ACCESS_DENIED` both times. After the change `file` no longer stops: it prints an empty line, because the code read the file and printed nothing. Widening one permission for convenience opened every file the user can read.
