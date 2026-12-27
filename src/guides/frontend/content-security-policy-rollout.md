---
title: "Rolling out a content security policy without breaking the site"
description: "Start in report only, move to nonces or hashes, then enforce. What a strict policy stops, what it does not, and how to read the reports."
order: 9
checked: 2026-12-28
sources:
  - name: "web.dev, Mitigate cross-site scripting with a strict CSP"
    url: https://web.dev/articles/strict-csp
  - name: "MDN, Content Security Policy"
    url: https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP
  - name: "MDN, Trusted Types API"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Trusted_Types_API
cases: [csp-inline-script, xss-innerhtml-trap]
book: [24-csp-and-trusted-types, 141-security-headers-as-code]
related: [frontend/production-debugging]
---

## In brief

A content security policy tells the browser which scripts it may run. It is a second lock: the first is not letting untrusted text become markup. Roll it out as a release, with a report only stage, because the first version will block something real.

## How it works

### A strict policy

A list of allowed hosts is weak: anything an allowed host serves can run. web.dev recommends trusting scripts by a nonce or a hash instead:

```text
script-src 'nonce-{RANDOM}' 'strict-dynamic';
object-src 'none';
base-uri 'none';
```

The server makes a new random nonce for every response and puts it on each script tag it wrote. `strict-dynamic` lets those scripts load others. For a static site, use hashes, since there is no per request nonce. With `strict-dynamic`, a plain script tag with a `src` is then blocked. Load those files from a hashed inline script, or give the tag a matching `integrity` value and check that your browsers support it.

### Report only first

Send `Content-Security-Policy-Report-Only` with the new policy. Nothing is blocked and violations are reported. Name a collector with `Reporting-Endpoints` and point `report-to` at it. Also send `report-uri` for now, because older browsers do not support `report-to`. A meta tag cannot do report only, so this needs a header.

### Then enforce

Fix what your own code does: inline event handlers, `javascript:` links, scripts added as strings. Then switch the header name, keeping the reporting.

### Trusted Types

`require-trusted-types-for 'script'` makes risky sinks such as `innerHTML` refuse plain strings where the browser supports it. Code must pass values through a policy you wrote, which gives review one place to look.

## Where it breaks in production

- Reports include noise from browser extensions and malware, and the real one can be lost among them. Group by blocked address and by your own file.
- The nonce is cached with the page, so every visitor gets the same one and it protects nothing.
- A tag manager is given `strict-dynamic` trust and can then load anything.
- The policy is enforced on Friday and a payment or chat frame stops loading for some users.
- Someone adds `unsafe-inline` to fix one button, and the header still looks like security.

## Trade-offs

- Nonces need a server that renders each page. Hashes suit static sites and must be rebuilt when a script changes.
- A strict policy limits some third party tools. Decide which ones are worth a weaker page.
- Report only for longer finds more rare pages and delays protection.

## Interview questions

### What does a content security policy protect against, and what not? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It limits which scripts run and what the page can load, so injected markup is much less likely to run code. It does not fix the injection, stop data being shown to the wrong user or protect the server.

**Follow-ups**

- Why is escaping output still needed?

**Red flags**

- Saying CSP prevents XSS completely.

</details>

### Why is an allow list of hosts weak? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Anything served by an allowed host runs, including old libraries and endpoints that echo input. A nonce or hash trusts the particular script you wrote.

**Follow-ups**

- What does strict-dynamic change?

**Red flags**

- Adding more hosts until the errors stop.

</details>

### How would you add a policy to a large site that has none? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Inventory scripts, send a strict report only header, collect and group reports, fix first party causes, decide on each third party, then enforce on a small share of traffic or one section and widen. Keep reporting on and alert on a jump.

**Follow-ups**

- How do you handle a cached static page?
- Who owns a new violation?

**Red flags**

- Enforcing on day one.
- Never leaving report only.

</details>

## Practise

**Exercise.** A check for the common weaknesses in a script policy. Save as `csp.mjs` and run `node csp.mjs`. Then add `'unsafe-inline'` to the strict policy and run it again.

```js
// What a script policy still allows. A teaching check, not a full CSP parser.
export function review(policy) {
  const d = new Map(policy.split(';').map((p) => p.trim().split(/\s+/)).filter((p) => p[0]).map(([k, ...v]) => [k.toLowerCase(), v]));
  const script = d.get('script-src') ?? d.get('default-src');
  if (!script) return ['no script-src or default-src: any script runs'];
  const trusted = script.some((v) => /^'(nonce-|sha(256|384|512)-)/.test(v));
  const found = [];
  if (script.includes("'unsafe-inline'") && !trusted) found.push('inline script runs, including injected script');
  const hosts = script.some((v) => v === "'self'" || !v.startsWith("'"));
  if (!trusted || (hosts && !script.includes("'strict-dynamic'"))) found.push('allows by host, so anything on an allowed host can run');
  if ((d.get('object-src') ?? d.get('default-src'))?.[0] !== "'none'") found.push("set object-src 'none'");
  if (!["'none'", "'self'"].includes(d.get('base-uri')?.[0])) found.push("set base-uri 'none' (or 'self')");
  return found;
}

const old = "script-src 'self' 'unsafe-inline' https://cdn.example.com";
const strict = "script-src 'nonce-r4nd0m' 'strict-dynamic'; object-src 'none'; base-uri 'none'";
console.log('old:', review(old));
console.log('strict:', review(strict));
```

**Expected result.** The old policy gets four findings and the strict one an empty list. Adding `'unsafe-inline'` still gives an empty list, because a browser that understands nonces ignores it. Your own header deserves the same reading in the browser console and in a fuller evaluator.
