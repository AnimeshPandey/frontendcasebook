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

The best control is a list of allowed hosts, when the job permits one. When users may give any public address, check the addresses the name resolves to, not only the text.

Save this as `guard.mjs`:

```js
import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

// IPv4: refuse private and special ranges.
const special4 = new BlockList();
for (const [net, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]]) special4.addSubnet(net, bits, 'ipv4');
special4.addAddress('168.63.129.16'); // Azure platform address

// IPv6: allow only global addresses, then refuse the special blocks inside them.
const global6 = new BlockList();
global6.addSubnet('2000::', 3, 'ipv6');
const special6 = new BlockList();
for (const [net, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]) special6.addSubnet(net, bits, 'ipv6');

const isBad = ({ address, family }) =>
  family === 4 ? special4.check(address) : !global6.check(address, 'ipv6') || special6.check(address, 'ipv6');

export async function allowed(address) {
  let url;
  try { url = new URL(address); } catch { return 'not a URL'; }
  if (url.protocol !== 'https:') return 'not https';
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const found = isIP(host) ? [{ address: host, family: isIP(host) }] : await lookup(host, { all: true }).catch(() => []);
  if (found.length === 0) return 'does not resolve';
  const bad = found.find(isBad);
  return bad ? `blocked address ${bad.address}` : 'ok';
}

for (const address of ['http://example.com/', 'https://169.254.169.254/latest/meta-data/', 'https://localhost/admin', 'https://2130706433/', 'https://[::ffff:10.0.0.1]/', 'https://[::1]/', 'https://93.184.216.34/'])
  console.log(address.padEnd(46), await allowed(address));
```

It refuses plain HTTP, the metadata address, `localhost`, the loopback address written as the number `2130706433` and private addresses carried inside IPv6, and accepts one public address. The URL parser turns the number into `127.0.0.1`, which is why checks on the raw text fail.

The IPv6 rule is an allow rule on purpose. There are several ways to carry an IPv4 address inside an IPv6 one, and a list of them is easy to leave short. This function is still a first layer, not the whole defence:

- A name can answer with a public address for your check and a private one for the request. Give `https.request` your own `lookup` function that runs the block check on the addresses it returns. Node does not call it when the host is already an IP address, so keep the first check too.
- Turn off automatic redirects, or run the same check on every hop.
- A block list misses what nobody listed. Also restrict outbound traffic in the network, and on AWS require the session based metadata service (IMDSv2). A network can also use its own NAT64 prefix inside global address space, which this code cannot know about.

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

**Exercise.** The function accepts any port and waits as long as the name lookup takes. Allow only the default HTTPS port, and give up on a lookup after two seconds. Pass the resolver in, so that a test can use one that never answers.

**Expected result.** `https://93.184.216.34:22/` is refused and the same address with no port is accepted. A resolver that never answers gives a refusal after the limit and does not hang the request.
