---
title: "Deciding which browsers to support"
description: "Turn the question of browser support into a written target, using Baseline, your own traffic, browserslist and feature detection."
order: 33
checked: 2026-12-28
sources:
  - name: "web.dev, Baseline"
    url: https://web.dev/baseline
  - name: "browserslist, README"
    url: https://github.com/browserslist/browserslist
  - name: "MDN, @supports"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@supports
cases: []
book: [49-deployment-skew-and-versioning]
related: [frontend/what-a-green-build-misses, frontend/debugging-on-a-real-phone]
---

## In brief

"Supported" needs a definition, or every new feature becomes an argument and every bug report a surprise. Write down which browsers you test, which get a simpler experience, and when the list is reviewed.

## How it works

### Baseline as the shared word

Baseline sorts web features by support in a core set of browsers: Chrome, Edge, Firefox and Safari, on desktop and phones. A feature is **newly available** when all of them support it. It becomes **widely available** 30 months after that date. Before both, its availability is limited.

### Make the build follow it

Tools that read browserslist can take the same words. Put this in `package.json`:

```json
{ "browserslist": ["baseline widely available"] }
```

`npx browserslist` prints the versions it means today. The list moves as time passes, so look at what changed when you update the data.

A browserslist target changes how your syntax and CSS are compiled, in tools that use it. It does not add missing APIs by itself.

### Detect the feature, not the browser

```css
.card:focus-within { outline: 2px solid; }

@supports selector(:has(a)) {
  /* Only for a link reached by keyboard, not for every focus inside the card. */
  .card:focus-within { outline: none; }
  .card:has(a:focus-visible) { outline: 2px solid; }
}
```

```js
if ('startViewTransition' in document) {
  document.startViewTransition(update);
} else {
  update();
}
```

`update` is your function that changes the page. The page works in both branches, and one of them looks nicer.

### Your own numbers

Baseline does not know your users. Look at your traffic by browser and version, and at what the visitors you cannot afford to lose are using. An internal tool on managed laptops and a public checkout need different lines.

## Where it breaks in production

### An old phone in the field

Some phones stop getting updates. A syntax error from one newer operator leaves a blank page, because the whole file fails to parse. Compile for your target and test on the oldest version you claim.

### A dependency ships newer syntax

Your code is compiled, and a package in `node_modules` is not. Check the built files, not the source.

### Only Chrome was tested

"Works for me" covers one engine. Run the main paths in Chromium, Firefox and WebKit in CI, and on one real iPhone before a large release.

## Trade-offs

A lower target means more transforms and fallbacks, so more bytes for everyone. A higher one drops some visitors, who often cannot upgrade. "Widely available" is a safe default for a public site. Using a newly available feature is fine when the page still works without it. Review the target on a date, twice a year is enough for most teams.

## Interview questions

### Can we use this new CSS feature? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Check its Baseline status and our browser numbers. If the page works without it, use it behind @supports. If it is needed to finish a task, wait or provide a fallback.

**Follow-ups**

- What does @supports do in a browser that lacks the selector?
- Who do you tell?

**Red flags**

- "It works on my machine."
- Sniffing the user agent string.

</details>

### Support says the page is blank for one customer. Where do you look? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Their browser and version first. A blank page from a script usually means a parse error or a missing API early in start up. Reproduce on that version, then fix the target or add a fallback, and add it to the test list if they are supported.

**Follow-ups**

- Your error tracker shows nothing. Why might that be?
- They are below your target. What do you show?

**Red flags**

- Asking them to use another browser as the only answer.
- No record of which versions are supported.

</details>

### Write our support policy. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A named target such as Baseline widely available, two tiers (full and works with less), the engines tested in CI, the owner, the review date and what happens to a browser below the line. Fit it on one page, so people read it.

**Follow-ups**

- A large customer needs an older version. What does it cost?
- How do you drop a browser without surprising anyone?

**Red flags**

- A list of version numbers nobody updates.
- "All browsers."

</details>

## Practise

**Exercise.** Add the `browserslist` line above to a project of yours, run `npx browserslist` and note the oldest Safari. Then find which Safari your build tool compiles for. Some tools, such as Vite, have their own target setting and do not read this line.

**Expected result.** You can say whether the two match.
