---
title: "Errors people can recover from, and errors you never hear about"
description: "try does not catch a later callback, fetch resolves on a 404, and error boundaries skip event handlers. Know what reaches you before you design recovery."
order: 63
checked: 2026-12-29
sources:
  - name: "MDN, Window: error event"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Window/error_event
  - name: "MDN, Window: unhandledrejection event"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Window/unhandledrejection_event
  - name: "MDN, fetch()"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Window/fetch
  - name: "React, Component: error boundaries"
    url: https://react.dev/reference/react/Component
cases: [error-boundary-recovery, promise-chain-errors, the-error-reply-saved-as-data, idempotency-retry]
book: []
related: [frontend/production-debugging, frontend/alerts-and-error-budgets]
---

## In brief

Handling an error has two jobs: tell the person what they can do next, and tell you that it happened. Both start with knowing which mechanism sees which failure, because no single one sees them all.

## How it works

### What a try block sees

It sees what throws while the block is running, including an awaited rejection. It does not see a callback that runs later, or a promise nobody awaits.

### What the window sees

An uncaught error from a script or an event handler fires `error`. A rejected promise with no handler fires `unhandledrejection`. A failed image or script fires `error` on the element, which reaches a window listener only if it listens in the capture phase.

### Requests

`fetch` rejects when no response arrives, for example when the network fails or the request is blocked. A 404 or 500 is a response, so it resolves. Check `response.ok`.

### Components

A React error boundary shows a fallback when rendering below it throws. It does not catch errors in event handlers, in server rendering, in most asynchronous callbacks, or in itself. Handle those where they happen.

## Where it breaks in production

- An error page from a proxy is parsed as data and saved over the real record.
- A click handler fails inside a `then`, nothing is shown and the button stays disabled.
- One boundary wraps the whole app, so a broken chart blanks the page.
- The error tracker sees only `Script error.` for a script from another origin that was loaded without `crossorigin` and CORS.
- A retry repeats a payment because the first request had in fact succeeded.

## Trade-offs

- Many small boundaries keep more of the page working and need more fallbacks designed.
- Retrying hides brief failures. Retrying writes is safe only when the server can tell a repeat.
- Reporting everything gives the full picture and buries the failures that matter.

## Interview questions

### Why does `try { setTimeout(run) } catch {}` not catch an error in `run`? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** The `try` block has finished by the time the timer calls `run`. The catch has to be inside the callback. To hand the error to the outer code, pass it to the `reject` of a promise and await that promise. A throw in the callback does not reject the promise by itself.

**Follow-ups**

- Does `await` change this?
- Where does the error go?

**Red flags**

- Says `catch` catches everything written inside it.
- Adds a second outer `try`.

</details>

### A form says Saved although the server returned 500. Why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** `fetch` resolved, and the code did not check `response.ok` or the status. Treat a non success status as a failure, keep what the person typed, and say what they can do.

**Follow-ups**

- What if the body is not JSON?
- When would you retry?

**Red flags**

- Puts a `catch` on the fetch and stops there.
- Shows the raw server message.

</details>

### Design error handling for a checkout. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Decide for each failure what the person can do. Keep their input. Use an idempotency key so a repeat does not charge twice. Say when the outcome is unknown and how to check it. Report with enough context to reproduce, without card or personal data, and alert on the rate.

**Follow-ups**

- What does the person see on a timeout?
- What goes in the report?

**Red flags**

- Says show a toast.
- Logs the whole request body.

</details>

## Practise

**Exercise.** Four failures and two listeners. Predict which of them appear in the log, and whether the `catch` runs. It needs `npm i playwright` and `npx playwright install chromium`. Save as `errors.cjs` and run `node errors.cjs`.

```js
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.route('http://shop.test/**', (route) =>
    route.request().url() === 'http://shop.test/'
      ? route.fulfill({ contentType: 'text/html', body: '<body></body>' })
      : route.fulfill({ status: 404, body: 'no' }));
  await page.goto('http://shop.test/');

  const log = await page.evaluate(async () => {
    const log = [];
    const onError = (event) => log.push(event.message ?? `${event.target.tagName} did not load`);
    window.addEventListener('error', onError, true); // true: see load errors too
    window.addEventListener('unhandledrejection', (event) => log.push(`rejection: ${event.reason.message}`));

    try {
      setTimeout(() => { throw new Error('in a timer'); });
    } catch {
      log.push('caught');
    }
    Promise.reject(new Error('nobody waits'));
    document.body.append(Object.assign(new Image(), { src: '/missing.png' }));
    const response = await fetch('/missing');
    log.push(`fetch resolved with ${response.status}`);
    await new Promise((done) => setTimeout(done, 200));
    return log;
  });
  console.log(log.sort().join('\n'));
  await browser.close();
})();
```

**Expected result.** The `catch` never runs. The log has the timer error (the wording differs between browsers), `IMG did not load`, `rejection: nobody waits`, and `fetch resolved with 404`.
