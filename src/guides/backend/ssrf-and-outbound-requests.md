---
title: Server side request forgery and outbound requests
description: What happens when your server fetches an address a user chose, how to check it and why checking once is not enough.
order: 13
checked: 2026-12-27
sources:
  - name: "OWASP: SSRF Prevention Cheat Sheet"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
  - name: "OWASP API7:2023 Server Side Request Forgery"
    url: https://api-security.owasp.org/editions/2023/en/0xa7-server-side-request-forgery/
  - name: "Node.js 24: net.BlockList"
    url: https://nodejs.org/docs/latest-v24.x/api/net.html
related:
  - backend/authorization-and-multi-tenancy
  - ai/tool-use
---

## In brief

A link preview, an image import, a webhook address or an agent's fetch tool makes your server send a request to a place someone else picked. Your server can reach things the user cannot, such as internal services and the cloud metadata address. That is server side request forgery.

## How it works

The best control is a list of allowed hosts, when the job permits one. When users may give any public address, check the address your server would actually connect to, not only the text.

Save this as `guard.mjs`:

```js
import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

const blocked = new BlockList();
for (const [net, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.168.0.0', 16], ['224.0.0.0', 4], ['240.0.0.0', 4]]) blocked.addSubnet(net, bits, 'ipv4');
for (const [net, bits] of [['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]]) blocked.addSubnet(net, bits, 'ipv6');

export async function allowed(address) {
  let url;
  try { url = new URL(address); } catch { return 'not a URL'; }
  if (url.protocol !== 'https:') return 'not https';
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const found = isIP(host) ? [{ address: host, family: isIP(host) }] : await lookup(host, { all: true }).catch(() => []);
  if (found.length === 0) return 'does not resolve';
  const bad = found.find((ip) => blocked.check(ip.address, ip.family === 6 ? 'ipv6' : 'ipv4'));
  return bad ? `blocked address ${bad.address}` : 'ok';
}

for (const address of ['http://example.com/', 'https://169.254.169.254/latest/meta-data/', 'https://localhost/admin', 'https://2130706433/', 'https://[::ffff:10.0.0.1]/', 'https://[::1]/', 'https://93.184.216.34/'])
  console.log(address.padEnd(46), await allowed(address));
```

It refuses plain HTTP, the metadata address, `localhost`, the loopback address written as the number `2130706433` and a private address dressed as IPv6, and accepts one public address. The URL parser turns the number into `127.0.0.1`, which is why checks on the raw text fail.

This function is a first layer, not the whole defence:

- A name can answer with a public address for your check and a private one for the request. Connect to the address you checked, for example by giving `http.request` your own `lookup` function.
- Turn off automatic redirects, or run the same check on every hop.
- A block list misses what nobody listed. Also restrict outbound traffic in the network, and on AWS require the session based metadata service (IMDSv2).

## Where it breaks in production

### The response comes back

Returning the fetched body or its error message turns a blind request into a way to read internal pages. Return only what the feature needs.

### Webhooks

The customer chooses the address and your server posts to it, repeatedly. Check it when saved and again when sent.

### An agent with a fetch tool

The address may come from text the model read, not from the user. Apply the same checks, and treat the fetched text as untrusted input.

### No limits

A slow or endless response ties up the worker. Set a time limit, a size limit and a concurrency limit.

## Trade-offs

| Control | Gain | Cost |
|---|---|---|
| Allow list of hosts | Strong and simple | Cannot serve arbitrary addresses |
| Address checks in code | Works for user chosen links | Easy to get partly right |
| Separate fetch service with no internal access | A mistake reaches nothing | Another service to run |
| Egress proxy | One place for policy and logs | Must be impossible to go around |

## Interview questions

### What is SSRF? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The attacker makes the server request something on their behalf, using the server’s network position. Give the metadata address as an example of what is at risk.

**Follow-ups**

- Which features of a product you know could have it?

**Red flags**

- Confusing it with cross site request forgery.

</details>

### Make a link preview feature safe. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** HTTPS only, resolve and check the address, connect to that address, no redirects without rechecking, time and size limits, a fetcher that cannot reach internal services, and return only the title and image you parsed.

**Follow-ups**

- What about the preview image?

**Red flags**

- Blocking the word localhost.

</details>

### Your agent platform lets customers connect any tool address. What is your design? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Treat every address as hostile: a proxy outside the private network does all outbound calls, with per customer allow lists, address checks at connect time, no platform credentials attached, limits and logs. Then test it with names that change their answer.

**Follow-ups**

- How do customers connect a tool inside their own private network?

**Red flags**

- Trusting an address because it was accepted when it was saved.

</details>

## Practise

**Exercise.** Add `100.100.100.200` and the address `https://[64:ff9b::a9fe:a9fe]/` to the list of tests. Find out which the function accepts and why, then decide what to add.

**Expected result.** The first is already refused, because it falls in `100.64.0.0/10`. The second is accepted: it is a NAT64 form of `169.254.169.254`, and no listed range covers it. Block the `64:ff9b::/96` range, and note that this is why an allow list is safer.
