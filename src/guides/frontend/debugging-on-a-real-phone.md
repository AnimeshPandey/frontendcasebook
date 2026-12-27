---
title: "Debugging on a real phone"
description: "Open your laptop developer tools on an Android or iOS page, reach a local server safely, and collect what the phone sees when you cannot attach a cable."
order: 10
checked: 2026-12-28
sources:
  - name: "Chrome DevTools, Remote debug Android devices"
    url: https://developer.chrome.com/docs/devtools/remote-debugging
  - name: "Chrome DevTools, Access local servers"
    url: https://developer.chrome.com/docs/devtools/remote-debugging/local-server
  - name: "Apple Developer, Inspecting iOS and iPadOS"
    url: https://developer.apple.com/documentation/safari-developer-tools/inspecting-ios
  - name: "Apple Developer, Enabling features for web developers"
    url: https://developer.apple.com/documentation/safari-developer-tools/enabling-developer-features
  - name: "Chrome DevTools, Simulate mobile devices with device mode"
    url: https://developer.chrome.com/docs/devtools/device-mode
  - name: "MDN, Secure contexts"
    url: https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts
cases: [keyboard-covers-the-input, viewport-units-mobile, video-will-not-autoplay]
related: [frontend/production-debugging]
---

## In brief

A narrow desktop window is not a phone. The keyboard, autoplay rules, touch, memory and the browser engine differ. Attach developer tools to the real device, and when you cannot, have the page report what it sees.

## How it works

### Android

Turn on developer options and USB debugging, connect the cable and open `chrome://inspect#devices` in Chrome on the computer. Each tab on the phone can be inspected with the full tools.

### iPhone and iPad

On the device, open Settings, then Apps, Safari, Advanced, and turn on Web Inspector. On the Mac, open Safari Settings, then Advanced, and turn on Show features for web developers. Connect the device and accept the trust prompt if it shows one. It appears in the Develop menu, with its open pages under it. This needs a Mac.

### Reaching your own server

Opening `http://192.168.x.x` from the phone is not a secure context, so service workers, the clipboard API and more are missing and you chase a bug that is not there. On Android, port forwarding in `chrome://inspect` makes a chosen `localhost` port on the phone reach your computer, which counts as secure. Elsewhere use a tunnel with https that you trust.

### When there is no cable

Ask for the facts the bug needs: viewport and visible height, pointer type, the error text. Send them from the page to a log you control. Ask before collecting anything about a real user.

## Where it breaks in production

- It works in the simulator. A simulator runs on your computer's processor and memory, so it cannot show how slow the real device is.
- The bug is only in an in app browser, which has its own limits and usually no inspector, unless the app turns one on. Ask which app opened the link.
- Every browser on iOS in most regions uses WebKit, so trying another browser proves little.
- The phone has a cached old build. Check the version the page reports.
- A power or data saving mode on the phone can change how timers, media and loading behave.

## Trade-offs

- A device lab costs money and finds what emulation cannot. Keep at least one low cost Android phone and one iPhone.
- Remote services give many devices and are slower to work with.
- A debug panel in the page works anywhere and must never ship turned on.

## Interview questions

### The page is fine in device mode and broken on an iPhone. Why might that be? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Device mode imitates things such as screen size, pixel ratio, touch, the user agent and a slower network or processor. The engine is still the desktop one. The real phone has WebKit, a real keyboard and its own media rules.

**Follow-ups**

- What would you do first?

**Red flags**

- Trusting the emulator over the report.

</details>

### A feature works on your laptop and is missing when you open the laptop from the phone. What do you check? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Whether the phone page is a secure context. A plain http address on the local network is not, and several APIs are then unavailable.

**Follow-ups**

- How do you get a secure local address on Android?

**Red flags**

- Adding a polyfill before checking why the API is missing.

</details>

### A customer reports a layout bug on a device you do not have. What do you do? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Get the browser, version, app and a screenshot or recording. Match the engine and viewport on a remote device service. If it still hides, ship a narrow, consented report of the values involved, and remove it after.

**Follow-ups**

- What would you never collect?

**Red flags**

- Guessing a fix and asking them to try it in production.

</details>

## Practise

**Exercise.** A tiny server that prints what your phone sees. Use it only on a network you trust, since anyone on it can reach the port. Save as `phone-report.mjs`, run `node phone-report.mjs`, open the address on the phone and tap the field.

```js
import { createServer } from 'node:http';

const page = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Phone report</title><label>Tap here to open the keyboard <input></label>
<script>
const send = (why) => fetch('/report', { method: 'POST', body: JSON.stringify({
  why, width: innerWidth, visible: Math.round(visualViewport.height), layout: innerHeight,
  touch: matchMedia('(pointer: coarse)').matches, dpr: devicePixelRatio }) });
addEventListener('error', (e) => send('error: ' + e.message));
visualViewport.addEventListener('resize', () => send('resize'));
send('load');
</script>`;

createServer((req, res) => {
  if (req.method !== 'POST') return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page);
  let body = '';
  req.on('data', (chunk) => { body += chunk; if (body.length > 2000) req.destroy(); });
  req.on('end', () => { console.log(body); res.writeHead(204).end(); });
}).listen(8790, () => console.log('open http://<your computer address>:8790 on the phone'));
```

**Expected result.** A line with `why: load` appears in your terminal with `touch: true`. When the keyboard opens you get a `resize` line: compare `visible` with `layout`. On many phones `visible` gets much smaller while `layout` does not. Stop the server when you are done.
