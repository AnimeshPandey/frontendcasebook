---
title: "Debugging round: reproduce, narrow, prove"
description: "A method for the live debugging interview, with git bisect on a small repository you can run, and how to say what you are doing as you go."
order: 3
checked: 2026-12-27
sources:
  - name: "Git documentation, git-bisect"
    url: https://git-scm.com/docs/git-bisect
  - name: "Chrome DevTools, Fix memory problems"
    url: https://developer.chrome.com/docs/devtools/memory-problems
  - name: "MDN, debugger statement"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/debugger
cases: [closure-stale-state, stale-closure-use-effect, playwright-trace-debug]
book: [19-memory-leaks]
related: [frontend/code-review-round]
---

## In brief

A debugging round watches how you search. Guessing at fixes and reloading can work, and it shows nothing. Say what you expect, check one thing, and say what the result rules out.

## How it works

1. **Reproduce.** Get exact steps and the expected result. If it only happens sometimes, find what differs: timing, data, browser, account.
2. **Narrow.** Cut the space in half: is the data wrong when it arrives or after? Does it happen with the cache off? Did it work last week?
3. **Form one idea and test it.** A breakpoint or a `debugger` statement where the value should be right. Change one thing at a time.
4. **Fix the cause and keep the test.** A test that fails before the change is the proof.

When the answer to "did it work before" is yes, let git do the search. [`git bisect`](https://git-scm.com/docs/git-bisect) does a binary search through the commits, and `git bisect run` drives it with a script: exit code 0 means good, 1 to 127 except 125 means bad, 125 means skip this commit, and 128 or higher stops the bisect.

This script makes ten commits, breaks a total in one of them and finds it. Save it as `bisect.sh` in an empty folder and run `sh bisect.sh`.

```sh
#!/bin/sh
# Ten commits, one of them breaks a total. git bisect finds it.
set -e
rm -rf shop && git init -q shop && cd shop
git config user.name demo && git config user.email demo@example.test
printf 'export const total = (xs) => xs.reduce((a, b) => a + b, 0);\n' > total.mjs
for n in 1 2 3 4 5 6 7 8 9 10; do
  echo "change $n" >> notes.txt
  [ "$n" = 7 ] && printf 'export const total = (xs) => xs.reduce((a, b) => a + b);\n' > total.mjs
  git add -A && git commit -qm "change $n"
done
cat > ../check.mjs <<'JS'
import { pathToFileURL } from 'node:url';
const { total } = await import(pathToFileURL(process.cwd() + '/total.mjs').href);
process.exit(total([]) === 0 && total([1, 2]) === 3 ? 0 : 1);
JS
git bisect start HEAD HEAD~9 > /dev/null
git bisect run node ../check.mjs 2>&1 | grep -E "is the first bad commit|^    change|could be any of|^[0-9a-f]{40}"
```

The last lines of the output name the commit, `change 7`. The hash differs on your machine.

## Where it breaks in production

### The fix that hides the bug

Wrapping the line in `try` or adding `?.` stops the error and keeps the wrong data. Ask why the value was missing before you allow it to be missing.

### The bug that needs time

A page that gets slower over an hour is often holding on to things. In Chrome, take a heap snapshot, do the action several times, take another and compare. Look for [detached DOM nodes](https://developer.chrome.com/docs/devtools/memory-problems): elements removed from the page that script still references.

### It only happens in production

Differences to check in order: minified code, so load source maps; real data; caching and an older build still open in a tab; slower devices. Add logging that would answer the next question, not logging of everything.

## Trade-offs

A breakpoint shows one moment in detail and changes timing, so it can make a race disappear. Logging keeps the timing closer and needs you to guess what to print. A recorded trace shows both, at the price of setting up the recording. Bisecting is fast and needs a reliable yes or no check; with a flaky one it confidently names the wrong commit.

## Interview questions

### A button does nothing when clicked. Where do you start? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Check whether the handler runs at all, with a breakpoint or the event listeners panel. If it does not, look for something on top of the button, a disabled state or a listener bound before the element existed. If it does, follow the value from there.

**Follow-ups**

- How do you find an overlay you cannot see?
- What if it fails only on phones?

**Red flags**

- Reinstalling dependencies first.
- Changing several things at once.

</details>

### A bug appeared somewhere in the last two hundred commits. How long will finding it take? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A binary search needs about eight checks for two hundred commits. Write the check as a script and use `git bisect run`, skipping commits that do not build.

**Follow-ups**

- What if the check is flaky?
- What if the cause is a server change?

**Red flags**

- Reading all two hundred diffs.
- Trusting a result from a check you did not try on a known good commit.

</details>

### Users report a bug you cannot reproduce. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Collect what differs: version, browser, account size, network, steps. Add the smallest logging that separates your two best explanations, behind a flag, and watch. Meanwhile make the failure safe for the user.

**Follow-ups**

- What would you not log?
- When do you stop looking?

**Red flags**

- Closing it as not reproducible at once.
- Shipping a guess as a fix with no way to tell if it worked.

</details>

## Practise

**Exercise.** Make `change 6` in `bisect.sh` write a syntax error into `total.mjs`, make the check script exit with 125 when the module cannot be imported, and run it again.

**Expected result.** Bisect skips the commit that does not load and then cannot separate it from the next one. It prints two hashes and says the first bad commit could be any of them. Run `git -C shop log --all --oneline` to see that they are `change 6` and `change 7`. Keeping every commit able to run is what lets bisect name one.
