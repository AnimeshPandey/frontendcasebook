---
title: Shipping into a network with no internet
description: "Private and air gapped installs: everything your product fetches at build and run time, how it gets in and how to find what you missed."
order: 8
checked: 2026-12-27
sources:
  - name: "Docker: docker image save"
    url: https://docs.docker.com/reference/cli/docker/image/save/
  - name: "Docker: docker image load"
    url: https://docs.docker.com/reference/cli/docker/image/load/
  - name: "Docker: docker image push"
    url: https://docs.docker.com/reference/cli/docker/image/push/
  - name: "Kubernetes: Images"
    url: https://kubernetes.io/docs/concepts/containers/images/
  - name: "npm: npm ci"
    url: https://docs.npmjs.com/cli/v11/commands/npm-ci
  - name: "MDN: Content-Security-Policy connect-src"
    url: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/connect-src
related:
  - fde/connecting-customer-systems
  - fde/debugging-at-a-customer
  - ai/latency-and-cost
---

## In brief

Some customers run your product where nothing can reach the internet. Your product probably calls out in places you forgot: a font, an error tracker, a licence check, a model. In their network those calls hang or fail, often only on one screen.

## How it works

Make a list of everything the product needs from outside: container images, packages, models, fonts, scripts, time, certificates and every host it calls. Then either carry each item in, replace it with the customer's own service or turn the feature off with a clear message.

Build outside and move finished artefacts. `docker image save` writes images to a tar archive that can be carried across. Inside, `docker image load` reads it, and you tag each image and push it to the customer's registry. Point the deployment at that registry and at exact versions. Building inside needs a package mirror, a committed lock file and `npm ci`, which stops if the lock file and `package.json` disagree.

Then look for calls you missed. Save this as `outside.mjs`:

```js
// Hosts named in built files that are not on the customer's list.
export function outsideHosts(files, allowed) {
  const found = new Map();
  for (const [path, text] of Object.entries(files)) {
    // with or without a scheme, and looking past any name@ in front of the host
    for (const [, host] of text.matchAll(/(?:(?:https?|wss?):|(?<=["'`(=]))\/\/(?:[^\/\s"'`@]*@)?([a-z0-9.-]+)/gi)) {
      const name = host.toLowerCase();
      if (!allowed.includes(name)) found.set(name, (found.get(name) ?? new Set()).add(path));
    }
  }
  return [...found].map(([host, paths]) => `${host} in ${[...paths].join(', ')}`);
}
```

Save this as `outside-check.mjs`:

```js
import { outsideHosts } from './outside.mjs';

const built = {
  'app.js': 'fetch("https://api.customer.internal/v1"); const t = "wss://events.vendor.example/live";',
  'app.css': '@import url(//fonts.vendor.example/inter.css);',
  'report.js': 'const host = ["errors", "vendor", "example"].join("."); send("https://" + host)',
};
console.log(outsideHosts(built, ['api.customer.internal']));
```

It prints:

```text
[
  'events.vendor.example in app.js',
  'fonts.vendor.example in app.css'
]
```

It missed the error tracker, because that address is assembled at run time. It also misses addresses written with escaped slashes. A scan of the files is a first pass. The real test is to run the product with outbound traffic blocked and read what it tried to reach. In the browser, the Content Security Policy directive `connect-src 'self'` blocks other destinations for requests made by script. Fonts, styles and images need their own directives.

## Where it breaks in production

### A dependency phones home

Libraries send telemetry or check for updates. Some packages also download a program in an install script, which a package mirror does not serve. Block traffic in a test environment and watch, and write down the setting that turns each one off.

### The upgrade path was never planned

The first install is done by hand and the second takes weeks. Ship versions as one bundle with images, migrations and a checklist, and rehearse upgrading from the version they have.

### Nobody can send you logs

Ask what may leave the network before you need it. Make the product produce a support bundle with secrets removed that the customer can read before sending.

### Certificates and clocks

Private certificate authorities and drifting clocks break TLS and tokens. Make the trusted authority configurable.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Carry artefacts in | Reproducible and reviewable | Large transfers and a slow loop |
| Mirror registries inside | Faster updates | Someone must run and scan the mirror |
| Turn features off | Ships sooner | The product is weaker and may disappoint |
| One build for all | One thing to test | Configuration must cover every difference |

## Interview questions

### What breaks when you remove the internet? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Anything fetched while building or running: packages, images, fonts, scripts from other sites, analytics, licence and update checks and hosted APIs including models.

**Follow-ups**

- How would you find them all?

**Red flags**

- ‘It is just a Docker image.’

</details>

### A page hangs for 30 seconds at the customer and nowhere else. Why might that be? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A request to a host they cannot reach is waiting for a timeout. Check the network panel for pending requests, then remove or replace that dependency and set short timeouts.

**Follow-ups**

- What if it happens on the server?

**Red flags**

- Raising the timeout.

</details>

### The customer wants your AI feature with no external model. What do you tell them? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask what the feature must do and on which hardware. A model they host is possible and needs capacity, updates and evaluation on their data. Show the measured difference in quality on a test set before promising anything, and agree who owns the hardware.

**Follow-ups**

- How do you update the model next quarter?

**Red flags**

- Promising the same quality without measuring.

</details>

## Practise

**Exercise.** Take any front end build you have and run `outsideHosts` over its output folder. Then load it with all other hosts blocked.

**Expected result.** A list of hosts from each method, and a note explaining every difference between them.
