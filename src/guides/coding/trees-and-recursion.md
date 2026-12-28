---
title: "Trees and recursion"
description: "Walk a tree parent first, children first or level by level, and replace recursion with your own stack when the input can be deep."
order: 16
checked: 2026-12-28
sources:
  - name: "MDN: too much recursion"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Errors/Too_much_recursion
  - name: "NIST: depth first search"
    url: https://xlinux.nist.gov/dads/HTML/depthfirst.html
  - name: "Python: sys.setrecursionlimit"
    url: https://docs.python.org/3/library/sys.html#sys.setrecursionlimit
related:
  - coding/graph-search
  - coding/backtracking
  - coding/stream-parser-round
---

## In brief

You already work with trees: the DOM, component trees, comment threads and JSON. Most tree questions are one of three walks plus a rule for combining what the children return. The production twist is depth: recursion has a limit.

## How it works

- **Pick the walk.** Parent first to copy or print. Children first when a node's answer needs its children's answers, such as a folder's size. Level by level for "nearest" or "one row at a time".
- **Say what a call returns.** For depth: one more than the deepest child. That sentence is most of the solution.
- **Handle the leaf.** `Math.max(0, ...)` makes a node with no children count as 1.
- **Use a queue for levels** and a stack for depth.
- **Own the stack for deep input.** A list you push to is limited by memory, not by the call stack.
- **Guard against cycles** if the input might not be a tree.

Save this as `tree.mjs`.

```js
// Three ways to walk a tree, and why depth matters.
const node = (name, ...children) => ({ name, children });
const tree = node('a', node('b', node('d'), node('e')), node('c', node('f')));

const before = (n) => [n.name, ...n.children.flatMap(before)];
const after = (n) => [...n.children.flatMap(after), n.name];
function byLevel(root) {
  const seen = [];
  const queue = [root];
  while (queue.length) {
    const n = queue.shift();
    seen.push(n.name);
    queue.push(...n.children);
  }
  return seen;
}

console.log('parent first  ', before(tree).join(' '));
console.log('children first', after(tree).join(' '));
console.log('level by level', byLevel(tree).join(' '));

const depthByRecursion = (n) => 1 + Math.max(0, ...n.children.map(depthByRecursion));
function depthByStack(root) {
  let deepest = 0;
  const stack = [[root, 1]];
  while (stack.length) {
    const [n, depth] = stack.pop();
    deepest = Math.max(deepest, depth);
    for (const child of n.children) stack.push([child, depth + 1]);
  }
  return deepest;
}

let chain = node('leaf');
for (let i = 1; i < 100_000; i++) chain = node(String(i), chain);
try {
  console.log('recursion on a chain:', depthByRecursion(chain));
} catch (error) {
  console.log('recursion on a chain:', error.name);
}
console.log('own stack on a chain:', depthByStack(chain));
```

It prints:

```text
parent first   a b d e c f
children first d e b f c a
level by level a b c d e f
recursion on a chain: RangeError
own stack on a chain: 100000
```



## Where it breaks in production

- **Untrusted nesting.** A request body nested many thousands of levels deep overflows a recursive validator.
- **Raising Python's limit** to hide it. The documentation warns that a high limit can crash the interpreter.
- **`shift` on a huge queue** moves every item. Use an index into the array.
- **Spreading a huge list into `Math.max` or `push`** can itself overflow.
- **A cycle** in data that was meant to be a tree never ends.
- **Error names differ.** V8 throws a `RangeError`, while Firefox reports `InternalError`.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Recursion | Short and close to the definition | A depth limit |
| Explicit stack | Handles deep input | Children first order takes more care |
| Level by level with a queue | Nearest first | Memory for the widest level |
| A depth limit that rejects | Safe against hostile input | Some real data may be refused |

## Interview questions

### Find the depth of a tree. (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** One plus the largest depth among the children, and 1 for a leaf. Visiting each node once is linear time, and the stack grows with the depth.

**Follow-ups**

- What if the tree is a single long chain?
- How would you do it level by level?

**Red flags**

- Forgetting the leaf case
- Claiming constant memory

</details>

### A JSON payload crashes your service with a stack overflow. What do you do? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Limit size and depth before processing, reject what exceeds the limit with a clear error, and make walkers over user input use their own stack. Add the payload as a test. Raising the stack size only moves the number an attacker needs.

**Follow-ups**

- Where is the depth check?
- What about the parser itself?

**Red flags**

- Catching the error and continuing
- Only raising the limit

</details>

### When do you choose level by level over depth first? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When the answer is about distance from the root, such as the nearest match or one row per level. Depth first is simpler when the answer is built from subtrees.

**Follow-ups**

- How much memory does each need?
- How do you know where a level ends?

**Red flags**

- Treating them as identical
- No example

</details>

## Practise

**Exercise.** In `tree.mjs`, change `queue.shift()` to `queue.pop()`.

**Expected result.** The third line becomes `a c f b e d`. Taking from the end turns the queue into a stack, so the walk goes deep first, with the last child first.
