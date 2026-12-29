---
title: "TypeScript: narrowing and boundaries"
description: "Types are erased when the code runs. Check outside data as unknown, narrow it, and let never catch the case you forgot."
order: 44
checked: 2026-12-29
sources:
  - name: "TypeScript Handbook, Narrowing"
    url: https://www.typescriptlang.org/docs/handbook/2/narrowing.html
  - name: "TypeScript 4.9, the satisfies operator"
    url: https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-9.html
cases: [typescript-strict-gradual, the-date-that-arrived-as-text, the-error-reply-saved-as-data]
book: [145-narrowing-and-discriminated-unions, 147-types-at-the-runtime-boundary]
related: [frontend/typescript-generics-and-inference, frontend/dates-and-time-zones]
---

## In brief

TypeScript checks your code before it runs and then removes the types. A reply from a server, a value from storage or a message from another window has whatever shape it has. Treat it as `unknown`, look at it, and only then give it a type.

## How it works

### Narrowing

Inside an `if`, TypeScript knows what the test proved. `typeof`, `instanceof`, `in`, equality and truthiness all narrow. Truthiness also removes `0` and `""`, which are often real values.

### Discriminated unions

Give each shape a field with its own literal value, such as `status`. Testing that field picks the shape. In the `default` branch nothing should be left, so assigning the value to `never` compiles only while every case is handled.

### Predicates and casts

A function returning `value is Result` tells the compiler what a true answer means. The compiler believes it, so the body has to be right. `as Result` checks nothing at run time at all.

### satisfies

`satisfies` checks that a value fits a type and keeps the more exact type it already had. An annotation would widen it.

## Where it breaks in production

- `const user = (await response.json()) as User` compiles, and fails far away when a field is missing.
- A type predicate checks one field and promises the whole type.
- A new status is added to the server and the client falls through to a blank screen, because no `never` check asked for it.
- `if (count)` hides a real zero.
- A `Date` typed field arrives from JSON as a string.

## Trade-offs

- A hand written guard costs nothing to install and drifts from the type. A schema library keeps one definition for both, and adds code to the bundle.
- Validating every reply finds contract breaks early. It costs time on large lists, so validate at the boundary once, not in every component.
- `as` is sometimes honest, after a check the compiler cannot follow. Keep it next to the check.

## Interview questions

### What is the difference between unknown and any? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** `any` turns checking off for that value and spreads to what you read from it. `unknown` accepts any value and lets you do nothing with it until you narrow it.

**Follow-ups**

- Where does `any` enter a typed project?
- What does `JSON.parse` return?

**Red flags**

- Saying they are the same but one is stricter, with no example.

</details>

### The API type says a field is a string, and production crashes on it. How is that possible? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** The type describes what we expect. Nothing checked the reply. Validate it where it enters, decide what to show when it does not fit, and report it.

**Follow-ups**

- Where exactly would you validate?
- What should an old client do with a new field?

**Red flags**

- Adding `!` or `as` until the error goes away.

</details>

### How do you make adding a new variant a compile error everywhere it matters? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Model it as a discriminated union and end each switch with a `never` assignment. For lookups, type the table with `satisfies Record<Status, ...>` so a missing key is an error.

**Follow-ups**

- What about a variant the server sends before the client knows it?
- How does this work across packages?

**Red flags**

- A `default` that silently returns an empty string.

</details>

## Practise

**Exercise.** Run this, then add a third `status` to `Result` and run the type check again. It needs `npm i typescript`. Save as `narrow.ts` and run `npx tsc --strict --noEmit --target es2022 --module nodenext narrow.ts`, then `node narrow.ts` with Node 24.

```ts
type Saved = { status: 'saved'; id: string };
type Failed = { status: 'failed'; reason: string };
type Result = Saved | Failed;

// Data from outside the program is unknown until you have looked at it.
function isResult(value: unknown): value is Result {
  if (typeof value !== 'object' || value === null || !('status' in value)) return false;
  if (value.status === 'saved') return 'id' in value && typeof value.id === 'string';
  if (value.status === 'failed') return 'reason' in value && typeof value.reason === 'string';
  return false;
}

function message(result: Result): string {
  switch (result.status) {
    case 'saved':
      return `Saved as ${result.id}`;
    case 'failed':
      return `Not saved: ${result.reason}`;
    default: {
      // Adding a third status makes this line a type error.
      const unhandled: never = result;
      return unhandled;
    }
  }
}

function read(body: string): string {
  const value: unknown = JSON.parse(body);
  return isResult(value) ? message(value) : 'Unexpected reply';
}

console.log(read('{"status":"saved","id":"n1"}'));
console.log(read('{"status":"failed","reason":"too long"}'));
console.log(read('{"status":"saved"}'));
console.log(read('null'));
```

**Expected result.** It prints `Saved as n1`, `Not saved: too long` and `Unexpected reply` twice. With a third status, the type check fails on the `never` line.
