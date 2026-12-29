---
title: Customer networks
description: Proxies, private certificates, DNS and firewalls. Finding which layer a connection stops at, in a network you did not build.
order: 24
checked: 2026-12-29
sources:
  - name: "Node.js: DNS, lookup and resolve"
    url: https://nodejs.org/docs/latest-v24.x/api/dns.html
  - name: "Node.js: command line options (proxy and extra certificates)"
    url: https://nodejs.org/docs/latest-v24.x/api/cli.html
  - name: "Node.js: TLS"
    url: https://nodejs.org/docs/latest-v24.x/api/tls.html
  - name: "Node.js: net, connecting to names with several addresses"
    url: https://nodejs.org/docs/latest-v24.x/api/net.html
  - name: "RFC 9293: Transmission Control Protocol"
    url: https://www.rfc-editor.org/rfc/rfc9293.html
  - name: "curl: manual (proxy options and variables)"
    url: https://curl.se/docs/manpage.html
  - name: "nginx: proxy module"
    url: https://nginx.org/en/docs/http/ngx_http_proxy_module.html
related:
  - fde/debugging-at-a-customer
  - fde/deploying-into-a-customers-cloud
  - fde/air-gapped-deployment
---

## In brief

Software that works on your machine meets four things in a customer's network: their names, their routes, their certificates and the machines in between. A forward deployed engineer needs to say which one is failing, with evidence, to a network team that has its own queue.

## How it works

A connection is built in layers, and each can fail by itself.

| Layer | Question | A typical failure | Who can fix it |
|---|---|---|---|
| Name | Does the host resolve, and to what? | An internal name that only their DNS knows | Their network team |
| Route | Can you open a connection to that address? | A firewall that drops or refuses | Their network or security team |
| Proxy | Must you go through one? | Your client ignores it | You |
| Certificate | Do you trust who signed it? | A private authority | You, with their certificate |
| Path | Does the response reach you as it was sent? | Buffering, idle timeouts, a size limit | Them, with your help |

### Names

Internal hosts often resolve only inside the company. Node has two ways of asking. `dns.lookup()` uses the operating system, so it sees the hosts file and whatever the machine is configured with, and it is what `net` and `fetch` rely on. `dns.resolve4()` and its relatives always send a query to a DNS server. When the two disagree, the difference is your finding.

### Routes and proxies

A refused connection means something answered and said no, or nothing is listening there. Silence until a timeout usually means packets are being dropped. Many networks allow outbound traffic only through a proxy, and Node reads `HTTPS_PROXY` only when `NODE_USE_ENV_PROXY=1` or `--use-env-proxy` is set. That setting covers `fetch` and the `http` and `https` modules, not a database driver or a raw socket.

### Certificates

Internal services are often signed by the company's own authority, and a proxy that inspects TLS signs with one too. Give Node the authority with `NODE_EXTRA_CA_CERTS`, read once at launch. Do not switch checking off. Some services also ask your client for a certificate (mutual TLS); then they must issue you one. The probe below judges only their certificate, so such a service can still show as trusted and then refuse you.

### A probe you can leave behind

This walks one connection and stops at the layer that fails. Save it as `probe.mjs` and run `node probe.mjs host port`. It reads the certificate even when Node would refuse it, so it can tell you who signed it, and it sends no request or other application data on that socket.

```js
// Walk one connection a layer at a time and say where it stops.
import { lookup } from 'node:dns/promises';
import net from 'node:net';
import tls from 'node:tls';

const wait = (socket, event, ms) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Object.assign(new Error('timed out'), { code: 'TIMEOUT' })), ms);
    socket.once(event, () => resolve(clearTimeout(timer)));
    socket.once('error', (error) => reject(error, clearTimeout(timer)));
  });

export async function probe(target, port = 443, { ms = 5000 } = {}) {
  const host = target.replace(/^\[|\]$/g, ''); // an IPv6 address may arrive in brackets
  const steps = [];
  try {
    const { address } = await lookup(host);
    steps.push(`name: ${address}`);
    const plain = net.connect(port, address);
    try {
      await wait(plain, 'connect', ms);
    } finally {
      plain.destroy();
    }
    steps.push('tcp: connected');
    // Read the certificate even when it would be refused. Nothing is sent on this socket.
    const servername = net.isIP(host) ? undefined : host;
    const secure = tls.connect({ host: address, port, servername, rejectUnauthorized: false });
    try {
      await wait(secure, 'secureConnect', ms);
      const { CN, O } = secure.getPeerCertificate().issuer;
      const issuer = CN ?? O;
      const verdict = secure.authorized ? 'trusted' : `refused (${secure.authorizationError})`;
      steps.push(`tls: ${verdict}, issued by ${issuer}`);
    } finally {
      secure.destroy();
    }
  } catch (error) {
    steps.push(`stopped: ${error.code}`);
  }
  return steps;
}

if (process.argv[1]?.endsWith('probe.mjs')) {
  const [host, port] = process.argv.slice(2);
  console.log(host ? (await probe(host, Number(port || 443))).join('\n') : 'usage: node probe.mjs host [port]');
}
```

It goes direct, not through a proxy. Behind a mandatory proxy it stops at `tcp`, which is itself the answer to whether a direct route exists. It tries only the first address a name resolves to, where `net.connect` given a name tries them in turn.

## Where it breaks in production

### The name has two addresses

A name can resolve to both an IPv6 and an IPv4 address while the service listens on only one. Node 20 and later try them in turn when you connect by name, but a tool that takes the first address, this probe included, reports a refusal while the service is up. Read the address it printed before you believe the result.

### The test ran somewhere else

Your laptop on their guest network, a jump host and the production container can have three different routes. Run the probe from where the software runs.

### The proxy that reads TLS

When a proxy sits invisibly in the path, the certificate you see is the proxy's, and the issuer name usually says so. A proxy you have to configure is not seen by the probe at all, since it goes direct: use `curl -v -x` with the proxy address and read the issuer there. Ask their security team for that authority, or for an exception for this host.

### The connection that works until it is quiet

A proxy or load balancer closes connections that send nothing for a while. nginx waits 60 seconds by default for the next bytes from the application. Long polls, streams and slow queries need a heartbeat or an asynchronous design.

### The answer that arrives all at once

nginx buffers proxied responses by default, so a streamed reply can reach the user only when it is finished. Send `X-Accel-Buffering: no` on that response, and ask whether their configuration ignores it.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Go through their proxy | Fits their controls and logs | More to configure, and their limits apply |
| Ask for a direct firewall rule | Simpler at run time | A request, a wait and a rule to maintain |
| Deploy inside their network | Fewer hops | Updates and support get harder |
| Poll instead of holding a stream open | Survives short idle timeouts | Later answers and more requests |

## Interview questions

### Your service gets a timeout calling the customer's API. What do you check, in order? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** From the machine that runs the service: does the name resolve and to what, is a proxy required, does a connection open, does the TLS handshake finish, then does the request get a response. Stop at the first failure and write down the evidence.

**Follow-ups**

- The connection is refused. How is that different from a timeout?

**Red flags**

- Raising the timeout before knowing which layer is silent.

</details>

### It works with curl and fails in your Node service on the same host. Why might that be? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** They are different clients with different settings. curl follows the proxy variables; Node needs to be told. They may trust different certificate stores. The service may run as another user, in a container, with its own environment and DNS.

**Follow-ups**

- How would you prove which route each request took?

**Red flags**

- Turning off certificate checking to make them match.

</details>

### You are about to deploy into a network you have never seen. What do you ask for beforehand? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Which hosts must be reached, in both directions. Whether outbound traffic is proxied and inspected. Which authority signs internal certificates. How names resolve from the deployment. Idle and size limits on anything in front. Who approves a firewall change and how long it takes. Then run a probe early, before the software is ready.

**Follow-ups**

- The firewall request takes three weeks. What do you do meanwhile?

**Red flags**

- Finding out on installation day.

</details>

## Practise

**Exercise.** Make a self signed certificate, serve it, and probe it twice.

```bash
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj '/CN=Practice Root' -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1' -keyout key.pem -out cert.pem
```

In a second terminal, start the server and leave it running:

```bash
node -e "require('node:tls').createServer({key:require('fs').readFileSync('key.pem'),cert:require('fs').readFileSync('cert.pem')},s=>s.on('error',()=>{}).end()).listen(8443,'127.0.0.1')"
```

Then probe it without and with the certificate:

```bash
node probe.mjs 127.0.0.1 8443
```

```bash
NODE_EXTRA_CA_CERTS=cert.pem node probe.mjs 127.0.0.1 8443
```

**Expected result.** The first ends `tls: refused (DEPTH_ZERO_SELF_SIGNED_CERT), issued by Practice Root` and the second `tls: trusted, issued by Practice Root`. Now probe `localhost` on the same port. If it stops with `ECONNREFUSED`, look at the address it printed and explain why.
