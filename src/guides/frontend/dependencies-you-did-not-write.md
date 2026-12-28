---
title: "Dependencies you did not write"
description: "Install scripts, fresh releases, lockfiles, script tags from other hosts and publishing without long lived tokens: the frontend side of supply chain risk."
order: 13
checked: 2026-12-28
sources:
  - name: "pnpm, Mitigating supply chain attacks"
    url: https://pnpm.io/supply-chain-security
  - name: "npm, npm ci"
    url: https://docs.npmjs.com/cli/v11/commands/npm-ci
  - name: "npm, package-lock.json"
    url: https://docs.npmjs.com/cli/v11/configuring-npm/package-lock-json
  - name: "npm, Trusted publishing"
    url: https://docs.npmjs.com/trusted-publishers
  - name: "MDN, Subresource Integrity"
    url: https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Subresource_Integrity
cases: [supply-chain-dependency]
book: [74-supply-chain-and-third-party-scripts, 66-dependency-graph-health]
related: [frontend/content-security-policy-rollout]
---

## In brief

Most of the code you ship, you did not write. It can run on a developer machine or a build server while it installs, and in your user's browser after. Decide what may run at each of those three moments.

## How it works

### While installing

A dependency can declare scripts that run during install. pnpm does not run them unless `allowBuilds` sets the package to `true`, and can wait before taking a new release: `minimumReleaseAge` is a number of minutes and defaults to one day. Delay works because bad releases are usually noticed quickly.

### In the build

Commit the lockfile and install with `npm ci` or its equivalent in CI. It fails when the lockfile and `package.json` disagree, instead of quietly resolving something new.

### In the browser

A script tag that points at another host runs with your page's powers. Self host where you can. Where you cannot, add an `integrity` hash and `crossorigin="anonymous"`, which the other host must allow with CORS. The browser then refuses a changed file, so you must update the hash on purpose.

### When you publish

Trusted publishing lets a named CI workflow publish to npm with a short lived token it gets through OIDC. Then disallow token publishing and revoke the old tokens, so there is no long lived publish token to steal.

## Where it breaks in production

- A transitive package adds an install script in a patch release and nobody reads the diff of a lockfile.
- CI runs `npm install`, so the build that passed review is not the build that shipped.
- A tag manager loads further scripts that no hash or review covers.
- An abandoned package is taken over, and the automated update is merged because tests pass.
- A token with publish rights sits in a CI variable that every job can read.

## Trade-offs

- Waiting before upgrading delays security fixes too. Keep a way to take one urgent fix early.
- Integrity hashes break when a vendor updates in place. That is the point, and it needs an owner.
- Fewer dependencies means more code you must maintain yourself.

## Interview questions

### What is a lockfile for? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It records the exact versions and integrity of the whole tree, so every machine installs the same thing. It only helps if CI installs from it and fails when it does not match.

**Follow-ups**

- Why not delete it to fix a conflict?

**Red flags**

- Ignoring the lockfile in git.

</details>

### A package you use was compromised this morning. What do you check? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Whether any lockfile or built bundle holds the bad version, whether its install script ran on developer or CI machines, and which secrets those machines could reach. Then pin a good version, rotate what was exposed and redeploy.

**Follow-ups**

- How would you have delayed the install?

**Red flags**

- Only bumping the version and moving on.

</details>

### How would you reduce supply chain risk across many frontend repositories? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Shared defaults: scripts off unless listed, a release delay, frozen installs, scoped and short lived publish credentials, an inventory of third party browser scripts with an owner each, and a rehearsed way to find and replace one package everywhere.

**Follow-ups**

- What would you measure?

**Red flags**

- Buying a scanner and treating its silence as safety.

</details>

## Practise

**Exercise.** List what can run code on your machine when you install. Save as `installs.mjs` in a project with a `package-lock.json` and run `node installs.mjs`.

```js
// Which packages in this lockfile can run code while installing?
import { readFileSync } from 'node:fs';

const lock = JSON.parse(readFileSync(process.argv[2] ?? 'package-lock.json', 'utf8'));
const all = Object.entries(lock.packages).filter(([path]) => path);
const scripted = all.filter(([, p]) => p.hasInstallScript);

console.log(`${all.length} packages, ${scripted.length} with install scripts`);
for (const [path, p] of scripted) console.log(`  ${path.replace(/^.*node_modules\//, '')}@${p.version}${p.dev ? ' (dev)' : ''}`);
```

**Expected result.** A count of packages, then the few with install scripts, each with its version. On the project that builds this site it is 2 of 267: `esbuild` and `fsevents`. For each name, know why it needs to run code. Other lockfile formats record this differently.
