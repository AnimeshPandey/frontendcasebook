---
title: "What is this here"
description: "Predict nine lines about this: method calls, arrows, call, bind and class fields."
level: mid
topic: output
minutes: 10
order: 33
---

## The task

This code runs as a module, so it is in strict mode. `log` records one line. Fill `output` with the nine lines, as strings, without running the code elsewhere first.

```js
const user = {
  name: 'Ada',
  plain() { return this?.name; },
  arrow: () => typeof this,
  mapped() { return [1].map(() => this.name)[0]; },
};
const loose = user.plain;
log(user.plain());
log(String(loose()));
log(user.arrow());
log(user.mapped());
log(user.plain.call({ name: 'Bo' }));
const bound = user.plain.bind({ name: 'Cy' });
log(bound.call({ name: 'Di' }));
class Panel {
  name = 'panel';
  who = () => this.name;
}
const { who } = new Panel();
log(who());
log((user.plain)());
log(String((0, user.plain)()));
```

{% practice 'drills/what-is-this/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

For a normal function, look at how it is called, not where it was written.

</details>

<details>
<summary>Hint 2</summary>

An arrow has no `this` of its own. It takes the one around the place it was written.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Say the rule for each line. A call through a dot sets `this` to the object. Taking the method out loses it. A bound function ignores later `call`. Parentheses alone keep the object, but the comma operator returns the bare function. An object literal does not create a `this` for its arrows.

</details>
