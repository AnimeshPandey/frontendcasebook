---
title: "Session replay without recording secrets"
description: "Replay tools copy your page to a server. What the defaults keep, what masking misses, and how to check with a planted secret."
order: 19
checked: 2026-12-28
sources:
  - name: "rrweb, Guide"
    url: https://github.com/rrweb-io/rrweb/blob/master/guide.md
  - name: "Sentry, Session Replay privacy"
    url: https://docs.sentry.io/platforms/javascript/session-replay/privacy/
  - name: "Sentry, Protecting user privacy in Session Replay"
    url: https://docs.sentry.io/security-legal-pii/scrubbing/protecting-user-privacy/
cases: [secrets-in-client-bundle]
book: [76-privacy-and-consent-architecture]
related: [frontend/production-debugging, frontend/analytics-you-can-trust]
---

## In brief

A replay tool records the page and the changes to it, so that someone can watch what a user saw. That is a copy of personal data leaving the browser. Know what your tool keeps before you turn it on.

## How it works

### What is recorded

Not a video. The tool sends the page structure, text, attributes and then every change and input. Anything in the markup can be in the recording, whether or not it shows on screen.

### Defaults differ

- **rrweb** (`@rrweb/record`) masks password fields by default. Its `maskAllInputs` option is off by default, and page text is recorded.
- **Sentry Session Replay** masks all text with asterisks and blocks media elements by default, in the browser, before sending.

### Three controls

- **Mask** replaces text or typed values with asterisks.
- **Block** leaves a box of the same size where the element was.
- **Ignore** stops input events from a field being recorded. A value already in the field is still in the page snapshot unless you mask or block it.

### What we measured

On a test page with `@rrweb/record` 2.4.2 and planted strings, with all inputs and all text masked, the recording still held a token in a link, a `data-` attribute, a `title`, image `alt` text and the value of a hidden input. Blocking those elements removed them. A password stayed masked after a Show button turned the field into plain text.

## Where it breaks in production

- A customer's name sits in `alt`, `title` or `aria-label`.
- A reset token or an email address is in a link or the page address. URLs are stored by default.
- A new field ships without the masking class. An allow list fails safe, a block list does not.
- Sentry records console lines and request addresses by default. Request and response bodies are captured only for addresses somebody allows, often to debug one ticket.
- An avatar drawn as a CSS background image is not a media element, so a rule that blocks images misses it.
- The recording starts before the consent choice.

## Trade-offs

- Masking everything is safe and makes some replays useless. Unmask named, harmless parts.
- Sampling only sessions with an error sends less data and misses the confusion that raised no error.
- A replay tool answers "what did they do". Events and error reports are often enough and carry less.
- Whether you may record at all is a legal question. Ask the people who own privacy before you ship.

## Interview questions

### What is in a session replay? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** The page structure and text, then the changes and the inputs, enough to draw it again. It is data about the person, not a video.

**Follow-ups**

- Is a masked password sent?
- Where are recordings stored?

**Red flags**

- Saying it is only a screen video, so nothing sensitive is in it.

</details>

### You turned on input masking. What can still leak? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Page text, attributes such as alt and title and data attributes, links and URLs, hidden inputs, network bodies and console output, depending on the tool. I would plant strings on a test page and search the outgoing events.

**Follow-ups**

- How would you test it in CI?
- What does blocking do that masking does not?

**Red flags**

- Trusting the option name without looking at the payload.

</details>

### Support wants full replays of a checkout. How do you decide? (staff)

<details>
<summary>Answer</summary>

**Strong answer.** Ask what question they need answered. Record with everything masked, unmask only named labels and buttons, sample errors, set a short retention, limit who can watch, and get privacy sign off. A test with planted data guards each release.

**Follow-ups**

- Who can delete one person's recordings?
- What would make you turn it off?

**Red flags**

- Switching off masking to make debugging easier.

</details>

## Practise

**Exercise.** Plant secrets on a page, record it and search what would be sent. It needs `npm i playwright @rrweb/record` and `npx playwright install chromium`. Save as `replay.cjs` and run `node replay.cjs`.

```js
const { chromium } = require('playwright');
const http = require('http');
const PAGE = `<!doctype html><title>t</title>
<p>Signed in as secret1-text@example.test</p>
<a href="/reset?token=secret2-href">Reset</a>
<div data-customer="secret3-dataattr" title="secret4-title">row</div>
<img alt="secret5-alt" src="data:," width="10" height="10">
<label>Email <input id="email" type="email"></label>
<label>Password <input id="pw" type="password"></label>
<button id="show" type="button">Show</button>
<label>Notes <textarea id="notes"></textarea></label>
<input type="hidden" value="secret6-hidden">
<input id="pre" value="secret7-prefilled">
<script>show.onclick = () => { pw.type = 'text'; };</script>`;
const SECRETS = ['secret1-text','secret2-href','secret3-dataattr','secret4-title','secret5-alt','secret6-hidden','secret7-prefilled','typed8-email','typed9-password','typed10-notes','typed11-shown'];
(async () => {
  const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(PAGE); }).listen(0);
  const browser = await chromium.launch();
  for (const [name, options] of [['defaults', {}], ['maskAllInputs', { maskAllInputs: true }], ['inputs and all text', { maskAllInputs: true, maskTextSelector: '*' }], ['plus blockSelector', { maskAllInputs: true, maskTextSelector: '*', blockSelector: 'a, [data-customer], img, input[type=hidden]' }]]) {
    const page = await browser.newPage();
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.addScriptTag({ path: require.resolve('@rrweb/record').replace(/record\.cjs$/, 'record.umd.cjs') });
    await page.evaluate((o) => { window.events = []; (window.rrweb?.record || window.rrwebRecord.record || window.rrwebRecord)({ ...o, emit: (e) => window.events.push(e) }); }, options);
    await page.fill('#email', 'typed8-email@example.test');
    await page.fill('#pw', 'typed9-password');
    await page.fill('#notes', 'typed10-notes');
    await page.click('#show');
    await page.fill('#pw', 'typed11-shown');
    await page.waitForTimeout(300);
    const json = await page.evaluate(() => JSON.stringify(window.events));
    console.log(name.padEnd(22), 'recorded:', SECRETS.filter((s) => json.includes(s)).join(' ') || 'none');
    await page.close();
  }
  await browser.close(); server.close();
})();
```

**Expected result.** With version 2.4.2 each row lists fewer strings than the one before. The defaults keep page text and typed email and notes. Masking all inputs and text still leaves the link token, the data attribute, the title, the alt text and the hidden value. Only the last row prints `none`. Run it again after you upgrade.
