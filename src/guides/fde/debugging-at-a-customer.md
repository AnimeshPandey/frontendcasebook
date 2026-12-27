---
title: Debugging at a customer
description: Finding a fault in a system you cannot see fully, taking evidence off site safely and telling the customer what you know.
order: 4
checked: 2026-12-27
sources:
  - name: "Google SRE book: Effective troubleshooting"
    url: https://sre.google/sre-book/effective-troubleshooting/
  - name: "Chrome DevTools: Network features (HAR export)"
    url: https://developer.chrome.com/docs/devtools/network/reference
  - name: "curl: manual (write-out timings)"
    url: https://curl.se/docs/manpage.html
related:
  - fde/connecting-customer-systems
  - fde/discovery-and-scoping
  - backend/webhooks-and-outbox
---

## In brief

A forward deployed engineer is often asked why it is broken while the customer watches, with partial access, no local copy and rules about what may leave the building. Method matters more than speed: say what you know, what you are testing and when you will report next.

## How it works

The Google SRE book describes troubleshooting as forming a theory from what you observe and testing it, and suggests splitting a system in half when walking through it step by step is too slow. At a customer that looks like this:

1. State the problem as one sentence with who, what, since when and how often.
2. Stop the harm first if you can: turn the feature off, route around it.
3. Ask what changed: a release, a certificate, a proxy rule, data.
4. Cut the path in half. Does the request reach your server? Does your server reach their system?
5. Write down each test and its result, including the ones that found nothing.

For one slow or failing call, `curl -w` shows where the time goes. Each timing is counted from the start:

```bash
curl -s -o /dev/null -w '%{time_namelookup} %{time_connect} %{time_appconnect} %{time_pretransfer} %{time_starttransfer} %{time_total}\n' https://example.com/
```

A large gap between `time_pretransfer` and `time_starttransfer` points at the other side working. A large gap after `time_starttransfer` points at the response still arriving. Earlier gaps are name lookup, connection and TLS.

A browser HAR export helps too. Chrome's default export leaves out cookie and authorization headers, but addresses and bodies can still hold personal data, so treat it as sensitive.

### Taking logs off site

Ask before anything leaves. Then remove what you do not need, on their machine. Save this as `redact.mjs`:

```js
// Run on the customer's machine before a log leaves it.
import { createHmac } from 'node:crypto';

export function redactor(secret) {
  const tag = (kind, value) => `<${kind}:${createHmac('sha256', secret).update(value).digest('hex').slice(0, 8)}>`;
  const rules = [
    [/(authorization:\s*(?:bearer|basic)\s+)\S+/gi, (m, keep) => `${keep}<removed>`],
    [/((?:set-)?cookie:\s*).*/gi, (m, keep) => `${keep}<removed>`],
    [/\beyJ[\w-]+(?:\.[\w-]*){2,4}/g, () => '<removed-token>'],
    [/([?&](?:token|key|secret|password|code)=)[^&\s"]+/gi, (m, keep) => `${keep}<removed>`],
    // bounded lengths keep this fast on very long lines
    [/[\p{L}\p{N}._%+'-]{1,64}@[\p{L}\p{N}-]{1,63}(?:\.[\p{L}\p{N}-]{1,63}){1,8}/gu, (m) => {
      const quote = m.match(/^'*/)[0]; // a quote around the address is not part of it
      return quote + tag('email', m.slice(quote.length).toLowerCase());
    }],
    [/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, (m) => tag('ip', m)],
  ];
  return (line) => rules.reduce((out, [pattern, replace]) => out.replace(pattern, replace), line);
}
```

Save this as `redact-check.mjs`:

```js
import { redactor } from './redact.mjs';

const redact = redactor('a secret that stays with the customer');
for (const line of [
  'POST /login?code=abc123&x=1 from 10.2.3.4 user=Asha@example.com 500',
  'retry from 10.2.3.4 user=asha@example.com 500',
  'Authorization: Bearer sk-live-123456',
  'Set-Cookie: session=abc; HttpOnly',
]) console.log(redact(line));
```

The first two lines of output carry the same tag for the same address and the same person, so you can still follow one user through the log. That also means records can be linked, so the output is still sensitive. The other two lines come out as `Authorization: Bearer <removed>` and `Set-Cookie: <removed>`.

A list of patterns removes only what it lists. This one is deliberately small: it reads plain header lines, a few names in a query string, email addresses, tokens that start `eyJ` and IPv4 addresses. It misses JSON logs, form bodies, IPv6 and most secret names. Read a sample of its output before any of it leaves. For logs you control, choose which fields may leave and drop the rest.

## Where it breaks in production

### You change two things at once

The fault goes away and nobody knows why, so it comes back. One change, one observation.

### The first theory wins

A certificate expired last month, so it must be the certificate. Look for the evidence that would prove the theory wrong.

### Access you should not keep

A shared admin password on a chat thread outlives the incident. Ask for named, limited, time boxed access, and hand it back.

### Silence

The customer assumes nothing is happening. Say what you will check and when you will write, then write, even if the news is that you have nothing yet.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Debug in their environment | The real fault is there | Slow, restricted, risky |
| Reproduce on your side | Safe and fast to change | May not reproduce |
| Ship extra logging | Evidence next time | A release, and the fault must recur |
| Roll back first | Harm stops now | The cause is still unknown |

## Interview questions

### It works for you and fails for the customer. Where do you start? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Get the exact request, time and error. Compare what differs: version, configuration, data, network path, identity. Change one thing at a time.

**Follow-ups**

- What do you ask them to send you?

**Red flags**

- ‘It works on my machine.’

</details>

### Role play: the customer says the whole integration is down and their director is asking. Go. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Acknowledge, scope it with two or three questions, say what you will check first and give a time for the next update. Then do it. Do not guess a cause or promise a fix time you cannot know.

**Follow-ups**

- The director asks whose fault it is. What do you say?

**Red flags**

- Arguing about blame while it is still broken.

</details>

### The same class of failure happens at three customers. What do you do? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Fix each one, then take it back to the product: a check at setup, a clearer error, a health page, a runbook. Show how often it happens and what it costs, so it can be weighed against other work.

**Follow-ups**

- What goes in the write up that the customer sees?

**Red flags**

- Keeping a private script that only you know.

</details>

## Practise

**Exercise.** Run these four lines through `redact` and then make it safe: `email=asha%40example.com`, `?api_key=abc123`, `Authorization: ApiKey abc123` and `{"password":"hunter2"}`.

**Expected result.** The version above lets all four through unchanged. Your fix should catch each one and have a test for it. Then write down one more input that still gets through.
