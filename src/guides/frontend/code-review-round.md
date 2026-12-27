---
title: "Code review round: a diff with four bugs"
description: "Practise the code review interview on a short diff with a stale response, an injection, stacked listeners and no keyboard access, then rank what you find."
order: 2
checked: 2026-12-27
sources:
  - name: "Google Engineering Practices, What to look for in a code review"
    url: https://google.github.io/eng-practices/review/reviewer/looking-for.html
  - name: "Google Engineering Practices, How to write code review comments"
    url: https://google.github.io/eng-practices/review/reviewer/comments.html
  - name: "MDN, Element.innerHTML"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Element/innerHTML
cases: [xss-innerhtml-trap, fetch-race-abort, event-delegation-one-listener]
book: [22-xss-safe-html]
related: [frontend/autocomplete-round]
---

## In brief

In a review round you are handed a change and asked what you would say. The score is rarely the number of remarks. It is whether you find the ones that hurt users, say them in order and suggest a fix without rewriting the author's work.

## How it works

Read the description first and say what the change is meant to do. Then go in passes: does it do that, what happens with bad or slow input, who cannot use it, and only then naming and style. Google's review guide puts [design and functionality first](https://google.github.io/eng-practices/review/reviewer/looking-for.html) and asks that style preferences be [marked as minor](https://google.github.io/eng-practices/review/reviewer/looking-for.html#style), for example with `Nit:`.

Here is the change. It loads a person's friends and opens a profile on click. Find the problems before reading on.

```js
export function showFriends(root, api) {
  return async function load(userId) {
    const friends = await api.friends(userId);
    root.innerHTML = friends.map((f) => `<div class="friend" data-id="${f.id}">${f.name}</div>`).join('');
    root.addEventListener('click', (event) => {
      const row = event.target.closest('.friend');
      if (row) api.open(row.dataset.id);
    });
  };
}
```

Four of them matter, roughly in this order.

1. **A name can run script.** `f.name` goes into [`innerHTML`](https://developer.mozilla.org/en-US/docs/Web/API/Element/innerHTML), so whoever chooses a name chooses markup.
2. **An old load can overwrite a new one.** Nothing checks that the answer belongs to the latest `userId`.
3. **Listeners stack.** Each load adds another, so after two loads one click opens the profile twice.
4. **No keyboard.** A plain `div` is not in the tab order and does not respond to Enter, so only a pointer can open a profile.

Then the missing states: nothing handles a rejected request or an empty list.

A version that fixes them:

```js
export function showFriends(root, api) {
  let latest = 0;
  // One listener for the life of the list, not one per load.
  root.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-id]');
    if (button) api.open(button.dataset.id);
  });
  return async function load(userId) {
    const mine = ++latest;
    root.textContent = 'Loading friends';
    let friends;
    try {
      friends = await api.friends(userId);
    } catch {
      if (mine === latest) root.textContent = 'Friends did not load. Try again.';
      return;
    }
    if (mine !== latest) return; // a newer load has started
    if (!friends.length) {
      root.textContent = 'No friends yet.';
      return;
    }
    const list = document.createElement('ul');
    for (const friend of friends) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.id = friend.id;
      button.textContent = friend.name; // text, never markup
      const item = document.createElement('li');
      item.append(button);
      list.append(item);
    }
    root.replaceChildren(list);
  };
}
```

## Where it breaks in production

### Show the bug, not only the opinion

A comment with a failing case ends the argument. Loading `old` and then `new`, and answering `new` first, the original shows the friend from `old`, runs the handler hidden in the name, and calls `open` twice for one click. The fixed version shows the name as text, keeps the newer answer and calls `open` once. Both were run in Chromium.

### Reviewing only the lines in the diff

The stacked listener is visible only if you ask what happens the second time. Read the callers: how often is `load` called, and can two calls overlap?

### A wall of equal comments

Twelve remarks with no order hide the injection among the semicolons. Say which must change before merge, which should, and which are taste.

## Trade-offs

Blocking a change protects users and costs the author time, so block for correctness, security and access, and let taste go. Suggesting a rewrite can teach and can also take the work away from its author. In an interview, offer the small fix first and name the larger design change as a follow-up.

## Interview questions

### What do you look at first in a review? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** What the change is for, then whether it does that, including the unhappy paths. Style comes last and is better left to a formatter.

**Follow-ups**

- What do you do when you do not understand the code?
- How big is too big to review?

**Red flags**

- Starting with formatting.
- Approving because the tests pass.

</details>

### A teammate disagrees that the injection matters because names are validated on the server. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask where the validation is and whether every path that writes a name goes through it, including imports and old rows. Use `textContent` anyway: it is no harder, and the page then does not depend on a promise made elsewhere.

**Follow-ups**

- When would you accept HTML from the server?
- What would a Content Security Policy add?

**Red flags**

- Accepting it on trust.
- Proposing escaping by hand with a regular expression.

</details>

### The same mistake shows up in many reviews. What do you do? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Make it hard to write: a lint rule against `innerHTML` with a dynamic value, a shared list component, a short note with an example. Reviews are a poor place to catch what a tool can.

**Follow-ups**

- How do you introduce a rule to a large codebase with existing violations?
- How do you know it worked?

**Red flags**

- Reminding people more often.
- A rule with no way to make a justified exception.

</details>

## Practise

**Exercise.** Write your review of the first version as four comments, each with the problem, how to see it and a suggested change. Then add one test for the stale load.

**Expected result.** The comments are ordered injection, stale answer, stacked listeners, keyboard. The test fails on the first version because the older friend list wins, and passes on the second.
