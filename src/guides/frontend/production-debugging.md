---
title: "Debugging what only breaks in production"
description: "Read a minified stack trace, look around a live page without deploying, and set up error reports that answer the next question. With code you can run."
order: 4
checked: 2026-12-28
sources:
  - name: "Node.js documentation, module.SourceMap"
    url: https://nodejs.org/api/module.html#class-modulesourcemap
  - name: "Chrome DevTools, Debug your original code with source maps"
    url: https://developer.chrome.com/docs/devtools/javascript/source-maps
  - name: "Chrome DevTools, Override web content and HTTP response headers locally"
    url: https://developer.chrome.com/docs/devtools/overrides
  - name: "Chrome DevTools, Pause your code with breakpoints"
    url: https://developer.chrome.com/docs/devtools/javascript/breakpoints
  - name: "Chrome DevTools, Request conditions"
    url: https://developer.chrome.com/docs/devtools/request-conditions
  - name: "Chrome DevTools, Fix memory problems"
    url: https://developer.chrome.com/docs/devtools/memory-problems
  - name: "MDN, Window error event"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Window/error_event
  - name: "MDN, Window unhandledrejection event"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Window/unhandledrejection_event
cases: [source-maps-production, deploy-skew-chunk-404, weakmap-dom-metadata]
book: [19-memory-leaks]
related: [frontend/debugging-round]
---

## In brief

Production differs from your laptop in a short list of ways: the code is minified, the data is real, old builds stay open in tabs, devices are slower and nobody is watching the console. Work down that list. Get from the error to a line of your source, look at the live page without changing it for anyone else, and record what the next report will need.

## How it works

### From a minified position to your source

A production stack trace points at a line and column in a built file. A source map for that exact build turns the position back into your file. Keep the maps of every release, and keep them private if your source is.

Node can do the lookup with no packages. Its `module.SourceMap` class is marked experimental. Save this as `where.mjs`.

```js
// node where.mjs cart.min.js.map 1 48
// Line and column are the ones a stack trace shows, counted from 1.
import { readFileSync } from 'node:fs';
import { SourceMap } from 'node:module';

const [file, line, column] = process.argv.slice(2);
const map = new SourceMap(JSON.parse(readFileSync(file, 'utf8')));
const at = map.findOrigin(Number(line), Number(column));
console.log(`${at.fileName}:${at.lineNumber}:${at.columnNumber}`);
```

`findOrigin` takes positions counted from 1, as error stacks show them. `findEntry` counts from 0. Mixing them up gives a wrong answer with no error. On a one line minified file it can point at a different function.

In the browser, DevTools loads source maps by itself when the built file names one, and shows your original files in the Sources panel.

### Look at the live page without deploying

- **Logpoints.** Right click a line number and choose "Add logpoint". The message is logged without pausing and without editing the code, so timing stays close to normal.
- **Local overrides.** DevTools saves a copy of a file to a folder you choose and serves your copy on reload, only to you. Try the fix on the real page with real data. You edit the built file, since source mapped originals cannot be overridden. The browser cache is disabled while overrides are on, so a caching bug will look different.
- **Block or throttle a request.** Block a tag or slow one script and see whether the fault follows it. Closing DevTools turns this off.

### Make the next report answer the next question

Two events catch what your own `try` does not. `error` fires for errors thrown synchronously, such as inside an event handler. A rejected promise with no handler fires `unhandledrejection` instead, so you need both. Rejections from a cross-origin script loaded without CORS do not fire it.

Send with each report: the release id, the route, the browser, and the few facts that separate your explanations. Leave out what a person typed, tokens and full URLs with private query strings.

## Where it breaks in production

### The map is from another build

Positions decode to a sensible looking line that has nothing to do with the error. Put the release id in the built file and in the report, and store maps under it.

### The tab is older than the deploy

The person has had the page open since last week. Their chunk names no longer exist, or their code calls an endpoint that changed shape. Check the release id in the report before reading the code of `main`.

### It grows until the tab dies

No error, only a tab that gets slower. In DevTools, take a heap snapshot, repeat the action several times, take another and compare. Elements removed from the page that script still references show up as detached.

### The report is only "it is broken"

Ask what they saw, what they expected and at what time. The time and an account id let you find their errors and requests, if you record them.

## Trade-offs

Public source maps make debugging easy for you and publish your source to everyone. Session replay shows what the person did, and it can capture what they typed unless it is masked, so decide what it may record before you turn it on. Sampling keeps cost down and can drop the one report you need; sample successes harder than failures. Each log added for one bug stays until somebody removes it.

## Interview questions

### An error report says a function is not defined at line 1, column 48213 of a minified file. What do you do? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Find which release the report came from, take the source map built with it and decode the position. Then reproduce with that release before changing anything.

**Follow-ups**

- What if no map was kept?
- Why might the decoded line look unrelated?

**Red flags**

- Decoding with a map from today's build.
- Guessing from the minified variable names.

</details>

### Customers see a fault you cannot reproduce, and you cannot deploy until tomorrow. How do you investigate? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Compare who sees it with who does not: release, browser, data size, permissions. Open the production page and add logpoints, then try a candidate fix with local overrides. Use the same account shape if you are allowed to.

**Follow-ups**

- What can local overrides not show you?
- What would make you turn the feature off now?

**Red flags**

- Asking the customer to try another browser and closing the ticket.
- Editing production data to make the error stop.

</details>

### Design error reporting for a frontend that releases ten times a day. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Every report carries a release id. The build uploads maps to the error store and does not serve them. Group by the decoded function and message, since minified positions change with every release. Alert on a new group or a jump in a release, not on a total count. Sample, strip private data in the browser, and give each group an owner.

**Follow-ups**

- How do you keep a noisy extension from hiding real errors?
- How do you know the reporting itself still works?

**Red flags**

- One alert per error.
- Sending form values or tokens "for context".

</details>

## Practise

**Exercise.** This is a built cart that throws. Save it as `cart.min.js`:

```js
function r(t){return t.reduce((o,e)=>o+e.price.amount*e.qty,0)}function n(t){return`Total: ${r(t.items)}`}export{n as checkout,r as total};
```

Save its source map as `cart.min.js.map`:

```json
{"version":3,"sources":["cart.js"],"mappings":"AAAO,SAASA,EAAMC,EAAO,CAC3B,OAAOA,EAAM,OAAO,CAACC,EAAKC,IAASD,EAAMC,EAAK,MAAM,OAASA,EAAK,IAAK,CAAC,CAC1E,CACO,SAASC,EAASC,EAAM,CAC7B,MAAO,UAAUL,EAAMK,EAAK,KAAK,CAAC,EACpC","names":["total","items","sum","item","checkout","cart"]}
```

Save this as `crash.mjs` and run `node crash.mjs`. Then give the line and column it prints to `where.mjs`.

```js
import { checkout } from './cart.min.js';

try {
  checkout({ items: [{ qty: 1 }] });
} catch (error) {
  console.log(error.message);
  console.log(error.stack.split('\n')[1].trim().replace(/file:.*\//, ''));
}
```

**Expected result.** The crash is at `cart.min.js:1:48`, and `node where.mjs cart.min.js.map 1 48` prints `cart.js:2:55`. Line 2, column 55 of the source is where `.amount` is read from a price that is not there.
