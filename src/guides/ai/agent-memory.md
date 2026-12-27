---
title: "Agent memory: what to keep, where and for how long"
description: "Memory is your application's data: scoped to one person, checked on the way in, able to expire and easy to delete."
order: 17
checked: 2026-12-27
sources:
  - name: "Claude docs: Memory tool"
    url: https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
  - name: "OWASP: Path traversal"
    url: https://community.owasp.org/attacks/Path_Traversal
related:
  - ai/context-and-caching
  - ai/prompt-injection
  - backend/authorization-and-multi-tenancy
---

## In brief

A model call keeps nothing by itself. What an agent "remembers" is something your application stored and put back in front of it. That makes it a database with an unusual writer.

## How it works

The context window holds what the model can see now. Memory is what survives after the window is gone: notes, preferences, what was tried. An agent asks to write and read, and your code does it. Claude's memory tool works this way: the model requests file operations and the application carries them out on storage it controls.

So the rules are yours. Save this as `memory.mjs`:

```js
import { posix } from 'node:path';

// One person's notes, under /memories only, with a size cap and an age limit.
export function createMemory({ maxChars = 200, ttlMs = Infinity, now = Date.now } = {}) {
  const notes = new Map();
  const known = (user) => {
    if (typeof user !== 'string' || !user) throw new Error('no user');
    return user;
  };
  const keyFor = (user, path) => {
    const full = posix.normalize(path);
    if (!full.startsWith('/memories/')) throw new Error(`refused path: ${path}`);
    return JSON.stringify([known(user), full]);
  };
  return {
    write(user, path, text, source) {
      if (typeof text !== 'string' || text.length > maxChars) throw new Error('only short text is kept');
      notes.set(keyFor(user, path), { text, source, at: now() });
    },
    read(user, path) {
      const key = keyFor(user, path);
      const note = notes.get(key);
      if (!note) return null;
      if (now() - note.at >= ttlMs) {
        notes.delete(key);
        return null;
      }
      return { text: note.text, source: note.source };
    },
    forget(user) {
      known(user);
      for (const key of notes.keys()) if (JSON.parse(key)[0] === user) notes.delete(key);
    },
  };
}
```

Save this as `memory-check.mjs`:

```js
import { createMemory } from './memory.mjs';

let clock = 0;
const memory = createMemory({ ttlMs: 100, now: () => clock });
memory.write('ana', '/memories/prefs.md', 'Prefers metric units', 'said in chat');
console.log(memory.read('ana', '/memories/prefs.md').text);
console.log(memory.read('ben', '/memories/prefs.md'));
for (const path of ['/memories/../secrets', '/memories-other/x']) {
  try {
    memory.read('ana', path);
  } catch (error) {
    console.log(error.message);
  }
}
clock = 500;
console.log(memory.read('ana', '/memories/prefs.md'));
```

It prints:

```text
Prefers metric units
null
refused path: /memories/../secrets
refused path: /memories-other/x
null
```

The user id comes from your signed in session, never from the model or its arguments. This sample leaves out tenants and a total limit, and deletes an old note only when it is read. If your storage is a real file system, also resolve links and decode nothing after the check.

## Where it breaks in production

### A planted instruction comes back

A web page told the agent to remember to send reports elsewhere. It does so next week. Record where each note came from, treat notes as data and ask before saving anything that changes what the agent does.

### One person's notes reach another

Memory keyed by conversation or by workspace leaks between people. Key it by the person, and by the tenant.

### It only grows

Old and contradicting notes crowd the window and mislead. Cap sizes, expire, and merge.

### Deletion is forgotten

A person asks to be forgotten and the notes remain in a search index or a backup. Know every copy.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Files the agent writes | Flexible and readable | Hard to query and to keep tidy |
| Typed fields you define | Checkable and small | Only what you thought of |
| Search over past messages | Nothing to curate | Finds stale and private things |
| Ask before saving | Trust | Interruptions |

## Interview questions

### How is memory different from a long context window? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The window is what one request carries. Memory is stored outside and brought back when needed, so it survives the session and you choose what returns.

**Follow-ups**

- What decides what gets loaded?

**Red flags**

- Saying the model learns from the conversation.

</details>

### What would you refuse to store? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Secrets, payment and identity numbers, anything sensitive the person did not ask you to keep, and instructions that came from content the agent read. Check in code before writing, because asking the model nicely is not a control.

**Follow-ups**

- How would a user see and correct what is stored?

**Red flags**

- Storing everything to be safe.

</details>

### Design memory for a support agent used by many companies. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Separate by tenant and person in the key and in access rules, keep shared company knowledge apart from personal notes, record source and time on each note, expire, show and delete on request, and test that a planted instruction and another tenant's data never come back.

**Follow-ups**

- How do you know memory is helping at all?

**Red flags**

- One vector index for everyone, filtered in the prompt.

</details>

## Practise

**Exercise.** Add a `list(user)` that returns each note's path, source and age, and never another person's.

**Expected result.** After writes by two people, each list shows only that person's notes, and expired notes are absent.
