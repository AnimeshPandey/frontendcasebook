# runbox

Run and grade a learner's JavaScript in the browser. Not published to npm yet.

```js
import { createRunner } from './packages/runbox/index.js';

const runner = createRunner({ limits: { timeMs: 2000 }, seed: 1 });
const result = await runner.run({
  code: 'const double = (n) => n * 2;',
  tests: [{ name: 'doubles two', call: 'double', args: [2], expected: 4 }],
  onLog: ({ level, text }) => console.log(level, text),
});
// result.status: 'passed' | 'failed' | 'error' | 'timeout'
// result.tests: [{ name, pass, expected, actual, error, line, ms }]
runner.dispose();
```

## Writing tests

| Field | Meaning |
|---|---|
| `call` | The function the code must define, by name |
| `args` | Arguments, copied before each call (anything `structuredClone` accepts) |
| `expected` | Compared by shape. Prototypes are ignored, so a class instance matches a plain object |
| `anyOrder` | `true` when the items of the returned array may come in any order |
| `check` | An argument index to compare instead of the return value, for in place tasks |

The code is a classic script: define functions, do not `export` them. `async` functions are awaited.

## Limits

Test data may nest at most 500 levels, so pass long linked lists as arrays. `timeMs` (2000) covers all the tests of one run, `logLines` (200) and `outputBytes` (100,000) cap the console.
`Math.random` is seeded. Clocks and timers are the real ones.

## What it protects, and what it does not

The code runs in a worker inside a frame with `sandbox="allow-scripts"` and `default-src 'none'`. The tests in
`tests/e2e/runbox.spec.ts` check that `fetch`, `importScripts` of a network address, WebSocket and WebTransport do
not reach a server, that IndexedDB does not open, that there is no `RTCPeerConnection`, and that a message posted by
the code is not taken as a result.

- It is not a security product.
- Grading happens in the reader's browser, so a determined reader can fake a pass. Fine for practice, wrong for a
  leaderboard.
- There is no memory limit. Code that allocates without end can crash the tab before the time limit.
- It does not run TypeScript, the DOM, SQL or other languages.
- Do not run code from a link without a tap from the reader.
