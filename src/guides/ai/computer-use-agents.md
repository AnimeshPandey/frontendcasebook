---
title: "Agents that click and type"
description: "A model driving a browser or desktop reads untrusted pages and can act on them. Isolate it, gate its actions and cap the loop."
order: 40
checked: 2026-12-28
sources:
  - name: "Anthropic: computer use tool"
    url: https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool
  - name: "OWASP: excessive agency"
    url: https://genai.owasp.org/llmrisk/llm062025-excessive-agency/
related:
  - ai/prompt-injection
  - ai/agent-sandboxing
  - ai/human-approval
  - ai/tool-use
  - ai/tracing-agent-runs
---

## In brief

A computer use agent looks at screenshots, asks your program to click or type, and repeats. Your program performs every action, so your program is where the limits live. Use this when there is no API; an API is narrower, faster and easier to check.

## How it works

You add the tool to the request, run what comes back in an environment you control, and return the result of each action until the model stops asking. One response can hold several actions. Anthropic's guide says to answer each of them, to return an error for the one that failed and for every later one, and to limit the number of iterations.

The same guide asks for a dedicated virtual machine or container with minimal privileges, no sensitive data such as account logins, a domain allowlist, and a person confirming decisions with real consequences. It also warns that instructions inside pages or images can override yours.

Save this as `actions.mjs`.

```js
// A gate between the model and the browser. Every action passes through it.
const allowedHosts = new Set(['shop.example', 'help.shop.example']);
const needsPerson = /\b(pay|buy|order|delete|send|accept|submit)\b/i;

function makeGate({ maxSteps = 6 } = {}) {
  let steps = 0;
  const seen = new Map();
  return (action, page) => {
    if (++steps > maxSteps) return 'stop: step limit';
    const key = JSON.stringify([action, page.url]);
    seen.set(key, (seen.get(key) ?? 0) + 1);
    if (seen.get(key) > 2) return 'stop: repeating itself';
    if (!allowedHosts.has(new URL(page.url).hostname)) return 'block: site not allowed';
    if (action.type === 'click' && needsPerson.test(action.label)) return 'ask a person';
    return 'run';
  };
}

const gate = makeGate();
const shop = { url: 'https://shop.example/basket' };
const tries = [
  [{ type: 'click', label: 'Show basket' }, shop],
  [{ type: 'click', label: 'Pay now' }, shop],
  [{ type: 'type', label: 'Coupon code' }, { url: 'https://shop.example.attacker.test/basket' }],
  [{ type: 'scroll', label: '' }, shop],
  [{ type: 'scroll', label: '' }, shop],
  [{ type: 'scroll', label: '' }, shop],
  [{ type: 'click', label: 'Help' }, shop],
];
for (const [action, page] of tries) {
  console.log(`${action.type.padEnd(6)} ${action.label.padEnd(12)} ${gate(action, page)}`);
}
```

It prints:

```text
click  Show basket  run
click  Pay now      ask a person
type   Coupon code  block: site not allowed
scroll              run
scroll              run
scroll              stop: repeating itself
click  Help         stop: step limit
```



## Where it breaks in production

- **The page gives orders.** Text on a site asks the agent to fetch a file or send data. Model defences help and are not a guarantee, so make the harmful action impossible: no credentials, no open network.
- **A lookalike address.** A check that the address starts with your domain passes `shop.example.attacker.test`. Compare the parsed hostname.
- **A button that says something else.** The sample's word list is a rough first net. Gate by what the action does. On your own service, enforce it at the server, as OWASP advises. On other sites, require approval before a form is submitted or state is changed, or withhold the means to pay.
- **Looping.** The same scroll or click repeats. Cap steps, time and spend, and notice repeats.
- **A stale screenshot.** The page moved and the click lands elsewhere. Take a fresh one after each change.
- **No record.** Keep the actions, addresses and screenshots, with secrets removed, so a person can replay what happened.

## Trade-offs

| Way to act | Gives | Costs |
| --- | --- | --- |
| Your own API as tools | Typed, checkable, fast | Only what you built |
| Browser automation with a model | Works with pages you do not control | Breaks when pages change |
| Full desktop control | Any application | Slow, broad access, hardest to contain |

Approval for every click makes the agent useless. Ask only for actions that spend, send, delete or agree to something, and show exactly what will happen.

## Interview questions

### When would you use computer use instead of an API (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When the system has no API or integration, the task is low risk or easy to reverse, and the volume justifies it. Run it isolated, with limits and review. Otherwise build a narrow tool.

**Follow-ups**

- What would make you refuse the task?

**Red flags**

- Using it because it is new.
- Running it in your own signed in browser.

</details>

### Design the safety controls for an agent that fills supplier portals (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A fresh isolated environment per task, an allowlist by hostname, credentials injected by the harness and never shown to the model where possible, approval before submit, step and time caps, idempotency so a retry cannot submit twice, and a replayable record. Say what remains unsafe.

**Follow-ups**

- How do you handle a page that changed?
- What is the blast radius if the model is fooled?

**Red flags**

- A system prompt as the only control.
- One long lived browser shared by all customers.

</details>

### A web page tells your agent to email a file somewhere. Why did your design survive it (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Page content is data, but a model can still follow it, so the design assumes it will. The environment holds no files or credentials beyond the task, the network reaches only listed hosts, sending needs approval that shows the recipient, and the attempt is logged and alerted.

**Follow-ups**

- Which of these fails first?
- How do you test it?

**Red flags**

- Relying on the prompt to say ignore page instructions.
- No alert when a gate blocks something.

</details>

## Practise

**Exercise.** Run the sample. Then put a click labelled `Continue`, which on that page places the order, first in the list, and see what the gate says.

**Expected result.** It says `run`, which is wrong. A label is not the effect. Require approval for the effect: at your own server if it is your service, otherwise by catching the submitting request in the browser or network layer.
