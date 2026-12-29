---
title: "this, prototypes and classes: where a method gets its object"
description: "this is set by how a function is called. A class method lives on the prototype, a class field on each object, and copying an object treats them differently."
order: 60
checked: 2026-12-29
sources:
  - name: "MDN, this"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/this
  - name: "MDN, Inheritance and the prototype chain"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Inheritance_and_the_prototype_chain
  - name: "MDN, Public class fields"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Public_class_fields
cases: [this-four-rules, the-method-a-copy-left-behind, prototype-pollution-merge]
book: []
related: [frontend/typescript-narrowing-and-boundaries, frontend/memory-leaks-in-the-browser]
---

## In brief

An ordinary function has no fixed `this`. The call decides it. An arrow function has none of its own and uses the one around it. Objects find missing properties on their prototype, and that is where class methods live.

## How it works

### Four ways to call

`new Thing()` gives a new object. `call`, `apply` and `bind` give the object you name. `obj.method()` gives `obj`. A plain `method()` gives `undefined` in strict code, which modules and class bodies are.

### Arrow functions

An arrow takes `this` from where it was written. `call` and `bind` cannot change it.

### The prototype chain

Reading a property looks at the object, then its prototype, then that one's prototype, until `null`. A method written in a class body is stored once on `Thing.prototype` and shared. A class field, including an arrow function field, is created on every object.

### What a copy takes

Spread and `Object.assign` copy own enumerable properties. They do not follow the chain, so class methods are left behind.

## Where it breaks in production

- `onClick={this.save}` or `addEventListener('click', this.save)` calls the method without its object.
- A copy made with spread has the data and none of the methods.
- A deep merge of untrusted JSON writes to `Object.prototype` and changes every object.
- Thousands of instances each carry their own arrow functions and use memory for it.
- A test replaces a method on the prototype and the field on the instance is called instead.

## Trade-offs

- Arrow fields keep `this` safe to pass around, at the cost of a function per object and no override through `super`.
- Prototype methods are shared and need `bind` or a wrapper when passed as callbacks.
- Plain objects and functions avoid `this` altogether and lose shared behaviour through inheritance.

## Interview questions

### A method works as `user.greet()` and fails when passed to a timer. Why? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** The timer receives only the function. It is later called without `user` in front of it, so `this` is no longer the user. A browser timer calls it with `window` as `this`, and Node with its timer object, in strict code too. Pass `() => user.greet()` or `user.greet.bind(user)`.

**Follow-ups**

- What would an arrow method do?
- What is `this` in a plain `method()` call in strict code?

**Red flags**

- Says `this` is fixed where the function is defined.
- Stores `this` in a global.

</details>

### A state update spreads a class instance and the next render throws that a method is not a function. Why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Spread copies own properties only. The method is on the prototype, so the copy does not have it. Keep state as plain data with separate functions, or give the class a method that returns a new instance.

**Follow-ups**

- What does `structuredClone` keep?
- How would types have warned you?

**Red flags**

- Copies the method by hand each time.
- Turns every method into a field without saying what that costs.

</details>

### How does prototype pollution happen, and how do you stop it? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Code that merges untrusted keys follows `__proto__` or `constructor.prototype` and writes onto a shared prototype. Refuse those keys, build lookups with `Object.create(null)` or `Map`, validate input against a schema, and update the merging library.

**Follow-ups**

- What can an attacker do with it in the browser?
- Why is `hasOwn` not enough on its own?

**Red flags**

- Thinks `JSON.parse` alone is the hole.
- Blocks one key and stops.

</details>

## Practise

**Exercise.** Predict all six lines before you run it. It needs only Node. Save as `this.cjs` and run `node this.cjs`.

```js
'use strict';
class Till {
  total = 5;
  print() { return this.total; }
  bound = () => this.total;
}
const till = new Till();

const { print, bound } = till;
try { print(); } catch (error) { console.log('1.', error.constructor.name); }
console.log('2.', bound());

const copy = { ...till };
console.log('3.', Object.keys(copy).join(' '), typeof copy.print);

const other = new Till();
console.log('4.', till.print === other.print, till.bound === other.bound);

console.log('5.', Object.hasOwn(till, 'print'), Object.getPrototypeOf(till) === Till.prototype);
console.log('6.', print.call({ total: 9 }), bound.call({ total: 9 }));
```

**Expected result.** `TypeError`, then `5`. The copy has `total bound` and `typeof copy.print` is `undefined`. Line 4 is `true false`, line 5 is `false true`, and line 6 is `9 5`.
