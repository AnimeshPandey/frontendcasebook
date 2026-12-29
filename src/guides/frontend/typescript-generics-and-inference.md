---
title: "TypeScript: generics and inference"
description: "How type arguments are inferred, how to limit them with keyof, NoInfer and const, and why some unsafe callbacks still compile."
order: 45
checked: 2026-12-29
sources:
  - name: "TypeScript Handbook, Generics"
    url: https://www.typescriptlang.org/docs/handbook/2/generics.html
  - name: "TypeScript 5.0, const type parameters"
    url: https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-0.html
  - name: "TypeScript 5.4, NoInfer"
    url: https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-4.html
  - name: "TSConfig, strictFunctionTypes"
    url: https://www.typescriptlang.org/tsconfig/strictFunctionTypes.html
  - name: "TypeScript Handbook, Conditional types"
    url: https://www.typescriptlang.org/docs/handbook/2/conditional-types.html
cases: [typescript-strict-gradual, three-tens-that-did-not-make-thirty]
book: [144-inference-and-generics, 146-variance-and-assignability, 148-conditional-and-mapped-types]
related: [frontend/typescript-narrowing-and-boundaries]
---

## In brief

A generic links the types of a function's inputs and output. You usually do not write the type argument: the compiler infers it from the values you pass. The skill is deciding which argument it should learn from, and what it must refuse.

## How it works

### Constraints

`K extends keyof T` allows only real keys, and `T[K]` is then the type of that property.

### Steering inference

When two arguments mention the same type parameter, both can widen it. `NoInfer<L>` says: check this one, but do not learn from it. A `const` type parameter keeps literal values written in the call. It has no effect on a variable that was already widened.

### Conditional types

`T extends readonly (infer E)[] ? E : never` pulls the element type out. When `T` is a union, a conditional type on a bare `T` is applied to each member in turn.

### Which callbacks fit

With `strictFunctionTypes`, part of `strict`, a function that handles only dogs cannot stand in for one that must handle any animal. The stricter check applies to function syntax. A method written as `handle(value: Dog): void` is still checked both ways.

## Where it breaks in production

- A helper returns `any` somewhere inside, and every caller loses its types without an error.
- A default value widens the type parameter, so a typo is accepted as a new option.
- A callback interface written with method syntax lets a narrower handler through.
- A clever recursive type makes the editor slow for the whole team.
- A type parameter is used once, adds nothing and hides a cast.

## Trade-offs

- A generic helps callers and costs readers. If two concrete overloads say it plainly, use them.
- Exact literal types catch more and produce longer error messages.
- Inferred return types follow the code. Explicit ones on exported functions keep a change from leaking into every caller.

## Interview questions

### When do you need a generic instead of a union? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** When the output type depends on which input came in. A union says either type is allowed, and loses which one it was.

**Follow-ups**

- Show `first(items)`.
- What does a constraint add?

**Red flags**

- Using a generic for a parameter that appears once.

</details>

### Type a function that takes an object and a key and returns that property. (mid)

<details>
<summary>Answer</summary>

**Strong answer.** `function get<T, K extends keyof T>(object: T, key: K): T[K]`. The constraint refuses unknown keys and the return type follows the key.

**Follow-ups**

- What if the key comes from user input?
- How would you accept a dotted path?

**Red flags**

- Returning `any`.

</details>

### A team member says types are sound because strict is on. What do you say? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Strict helps and does not make it sound. Casts, `any`, unchecked outside data, array indexing without `noUncheckedIndexedAccess` and method parameter checking all leave gaps. Know where they are and test those places.

**Follow-ups**

- Which of these would you turn on first?
- How do you find `any` in a large code base?

**Red flags**

- Treating a passing type check as proof the program works.

</details>

## Practise

**Exercise.** Run this, then delete `NoInfer<>` around `L` and check again. It needs `npm i typescript`. Save as `generics.ts` and run `npx tsc --strict --noEmit --target es2022 --module nodenext generics.ts`, then `node generics.ts` with Node 24.

```ts
// K is limited to the keys of T, so the result has the type of that property.
function pluck<T, K extends keyof T>(items: readonly T[], key: K): T[K][] {
  return items.map((item) => item[key]);
}

// NoInfer: only the list decides what L is. The default must be one of them.
function choose<L extends string>(levels: L[], fallback: NoInfer<L>): L {
  return levels[0] ?? fallback;
}

// const type parameter: keep the literal values the caller wrote.
function routes<const T extends readonly string[]>(list: T): T {
  return list;
}

const users = [{ id: 1, name: 'Ada' }];
const names: string[] = pluck(users, 'name');
const level = choose(['low', 'high'], 'low');
const paths = routes(['/', '/orders']);
const second: '/orders' = paths[1];

// @ts-expect-error: 'age' is not a key of a user.
pluck(users, 'age');
// @ts-expect-error: 'medium' is not in the list.
choose(['low', 'high'], 'medium');

type ElementOf<T> = T extends readonly (infer E)[] ? E : never;
const path: ElementOf<typeof paths> = '/';

console.log(names, level, second, path);
```

**Expected result.** It prints `[ 'Ada' ] low /orders /`. Without `NoInfer`, the check reports an unused `@ts-expect-error`, because `medium` is now accepted.
