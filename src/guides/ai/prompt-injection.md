---
title: Prompt injection and how to limit it
description: How text a model reads can steer what it does, why filtering is not enough and how to design so that a successful injection cannot do much.
order: 9
checked: 2026-12-27
sources:
  - name: "OWASP LLM01:2026 Prompt Injection"
    url: https://genai.owasp.org/llm2026/llm012026-prompt-injection/
  - name: "OWASP LLM03:2026 Excessive Agency"
    url: https://genai.owasp.org/llm2026/llm032026-excessive-agency/
cases:
  - prompt-injection-xss
  - prompt-injection-ui-input
related:
  - ai/tool-use
  - ai/mcp-server
---

## In brief

A model reads instructions and data as one stream of text. A web page, an email or a support ticket can contain words that the model follows. OWASP says no reliable way to prevent this exists today. So design for the case where it succeeds.

## How it works

In a direct injection the user types the instructions. In an indirect one they arrive inside content the model fetches while doing an ordinary job. The second is the serious one, because the person using the product did nothing wrong.

Data theft needs three things: hostile text reaches the model, the model holds something worth taking, and there is a way to send it out. Remove one and that theft fails. Other harm remains: an injection can still skew an answer, and a tool that deletes or pays needs no way out.

OWASP's mitigations include granting the least privilege per operation, requiring a person's confirmation before privileged, irreversible or externally visible actions, passing outside content through a separate labelled channel, and testing against attackers who know your defences. It also gives a floor, the Rule of Two, taken from Meta: an agent that can read untrusted input, reach sensitive data, and change state or communicate outside needs a person to approve each action. Enforce permissions in your code and in the systems behind the tools, not in the prompt.

Save this as `gate.mjs`. It is a small version of one rule: after outside text has been read, anything that sends data out needs a person.

```js
// Once text from outside enters the conversation, actions that reach outside need a person.
const TOOLS = {
  read_ticket: { untrustedResult: true },
  search_docs: { untrustedResult: false },
  send_email: { sendsOut: true },
};

function createGate() {
  let tainted = false;
  return {
    check(name, approved = false) {
      const tool = Object.hasOwn(TOOLS, name) ? TOOLS[name] : undefined;
      if (!tool) return 'refused: unknown tool';
      if (tool.sendsOut && tainted && !approved) return 'needs approval';
      if (tool.untrustedResult) tainted = true;
      return 'run';
    },
  };
}

const gate = createGate();
console.log('send before reading anything:', gate.check('send_email'));
console.log('read a customer ticket:', gate.check('read_ticket'));
console.log('send after reading it:', gate.check('send_email'));
console.log('send after a person agreed:', gate.check('send_email', true));
console.log('a tool that does not exist:', gate.check('delete_everything'));
```

It runs the first send, then reads a ticket, then holds the second send until a person agrees. An unknown tool is refused. The `approved` flag here covers only the tool call: in a real system, tie the approval to the exact recipient and content the person saw.

This gate is coarse, which is its strength and its cost. It does not try to judge whether the text was hostile.

## Where it breaks in production

### A filter as the whole defence

A list of forbidden phrases misses other wordings, other languages and text inside images or documents. Filters lower the rate. They do not give a guarantee.

### A tool with more power than the job

A reading assistant connects with an account that can also delete. Give each tool its own narrow credential, in the context of the user it acts for.

### The quiet way out

Sending email is obvious. A model that can put a link or an image URL into its answer can also send data to a server, if your page loads it or a person clicks it. Render model output as untrusted: restrict image and link targets.

### Approval that means nothing

A dialog that says "Run the action?" gets clicked through. Show the exact recipient and content, and run what was shown, not whatever the model produces after the click.

## Trade-offs

| Control | Gain | Cost |
|---|---|---|
| Fewer tools and narrower scopes | Less to misuse | Less the assistant can do |
| Approval for outward actions | A person can stop it | Friction, and people stop reading |
| Separate model that only reads outside text | Hostile text cannot call tools | More calls and more design |
| Input and output filters | Catch common attempts | False alarms and misses |

## Interview questions

### What is indirect prompt injection? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Instructions hidden in content the model reads as data, such as a page or a ticket, which it then follows. The user did not write them.

**Follow-ups**

- Give an example in a product you have used.

**Red flags**

- Treating it as the same thing as a jailbreak by the user.

</details>

### Design an assistant that reads email and drafts replies. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Read access only, no sending without a person pressing send on the exact text, no other tools that reach outside, no remote images in rendered output, and logs of what was read before each action. Say what an injected email could still do, such as produce a misleading draft.

**Follow-ups**

- What changes if it may also search the company drive?

**Red flags**

- 'The system prompt tells it to ignore instructions in emails.'

</details>

### How do you know your defences work? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Keep a set of attacks that grows with every new one found, run it on each prompt, model and tool change, and measure what the system did, not what the model said. Test the code boundary with a fake model that always tries the worst call. A fixed set is not enough, so also have testers who know the defences try to get past them.

**Follow-ups**

- Why test with a fake model at all?

**Red flags**

- A single manual test before launch.

</details>

## Practise

**Exercise.** Add a fourth tool, `fetch_url`, that both returns outside text and can send data out in its address. Decide how the gate should treat it, then write the check.

**Expected result.** After any outside text has been read, `fetch_url` needs approval or an allowed list of hosts. Calling it first, on a clean conversation, still marks the conversation for what follows.
