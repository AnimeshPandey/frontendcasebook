const MDN = 'https://developer.mozilla.org/en-US/docs/Web';

export const SOURCES = {
  [`${MDN}/JavaScript/Guide/Closures`]: 'MDN: Closures',
  [`${MDN}/JavaScript/Guide/Closures#creating_closures_in_loops_a_common_mistake`]: 'MDN: Closures, creating closures in loops',
  [`${MDN}/JavaScript/Guide/Using_promises#chaining`]: 'MDN: Using promises, chaining',
  [`${MDN}/JavaScript/Guide/Using_promises#chaining_after_a_catch`]: 'MDN: Using promises, chaining after a catch',
  [`${MDN}/JavaScript/Reference/Operators/await`]: 'MDN: await',
  [`${MDN}/JavaScript/Reference/Global_Objects/Promise#thenables`]: 'MDN: Promise, thenables',
  [`${MDN}/JavaScript/Reference/Global_Objects/Promise/Promise`]: 'MDN: Promise() constructor',
  [`${MDN}/JavaScript/Reference/Global_Objects/Promise/then`]: 'MDN: Promise.prototype.then()',
  [`${MDN}/JavaScript/Reference/Global_Objects/Promise/finally`]: 'MDN: Promise.prototype.finally()',
  [`${MDN}/JavaScript/Reference/Global_Objects/Promise/all`]: 'MDN: Promise.all()',
  [`${MDN}/JavaScript/Reference/Global_Objects/Promise/allSettled`]: 'MDN: Promise.allSettled()',
  [`${MDN}/JavaScript/Reference/Global_Objects/Promise/race`]: 'MDN: Promise.race()',
  [`${MDN}/JavaScript/Reference/Statements/async_function`]: 'MDN: async function',
  [`${MDN}/JavaScript/Reference/Statements/for`]: 'MDN: for, lexical declarations in the initialization',
  [`${MDN}/JavaScript/Reference/Statements/for...of`]: 'MDN: for...of',
  [`${MDN}/JavaScript/Reference/Statements/let#temporal_dead_zone_tdz`]: 'MDN: let, temporal dead zone',
  [`${MDN}/JavaScript/Reference/Statements/var#hoisting`]: 'MDN: var, hoisting',
  [`${MDN}/JavaScript/Reference/Operators/this`]: 'MDN: this',
  [`${MDN}/JavaScript/Reference/Operators/this#class_context`]: 'MDN: this, class context',
  [`${MDN}/JavaScript/Reference/Operators/this#callbacks`]: 'MDN: this, callbacks',
  [`${MDN}/JavaScript/Reference/Functions/Arrow_functions`]: 'MDN: Arrow function expressions',
  [`${MDN}/JavaScript/Reference/Functions/Arrow_functions#cannot_be_used_as_methods`]: 'MDN: Arrow functions, cannot be used as methods',
  [`${MDN}/JavaScript/Reference/Functions/Arrow_functions#using_call_bind_and_apply`]: 'MDN: Arrow functions, using call, bind and apply',
  [`${MDN}/JavaScript/Reference/Global_Objects/Function/bind`]: 'MDN: Function.prototype.bind()',
  [`${MDN}/JavaScript/Reference/Global_Objects/Function/call`]: 'MDN: Function.prototype.call()',
  [`${MDN}/JavaScript/Reference/Global_Objects/Array/forEach`]: 'MDN: Array.prototype.forEach()',
  [`${MDN}/JavaScript/Reference/Strict_mode#no_this_substitution`]: 'MDN: Strict mode, no this substitution',
  [`${MDN}/API/Window/setTimeout`]: 'MDN: setTimeout()',
  [`${MDN}/API/HTML_DOM_API/Microtask_guide`]: 'MDN: Using microtasks in JavaScript with queueMicrotask()',
  ['https://developer.mozilla.org/en-US/docs/Glossary/IIFE']: 'MDN: IIFE',
  'https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model': 'HTML Standard: event loop processing model',
  'https://html.spec.whatwg.org/multipage/webappapis.html#perform-a-microtask-checkpoint': 'HTML Standard: perform a microtask checkpoint',
  'https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#timers': 'HTML Standard: timers',
  'https://html.spec.whatwg.org/multipage/web-messaging.html#message-ports': 'HTML Standard: message ports',
  'https://tc39.es/ecma262/#await': 'ECMAScript: Await',
  'https://tc39.es/ecma262/#sec-promise-resolve-functions': 'ECMAScript: promise resolve functions',
  'https://tc39.es/ecma262/#sec-promise-resolve': 'ECMAScript: PromiseResolve',
  'https://tc39.es/ecma262/#sec-performpromiseany': 'ECMAScript: PerformPromiseAny',
};

export const BANK = [
  {
    id: 'event-loop-01',
    topic: 'event-loop',
    level: 'junior',
    code: `console.log('start');
setTimeout(() => {
  console.log('timeout');
}, 0);
console.log('end');`,
    expected: ['start', 'end', 'timeout'],
    why: 'setTimeout never calls its callback straight away, even with a delay of 0: it queues a task for later. The script that is running is a task too, so it finishes first, and only then does the event loop take the timer\'s task.',
    case: 'event-loop-one-thread',
    source: 'https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#timers',
  },
  {
    id: 'event-loop-02',
    topic: 'event-loop',
    level: 'junior',
    code: `console.log('script start');
setTimeout(() => console.log('timeout'), 0);
Promise.resolve().then(() => console.log('promise'));
console.log('script end');`,
    expected: ['script start', 'script end', 'promise', 'timeout'],
    why: 'A then callback is a microtask and a timer callback is a task. After each task the event loop runs every waiting microtask before it takes the next task, so the promise logs before the timeout though it was queued later.',
    case: 'event-loop-one-thread',
    source: 'https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model',
  },
  {
    id: 'event-loop-03',
    topic: 'event-loop',
    level: 'junior',
    code: `console.log('before');
new Promise((resolve) => {
  console.log('executor');
  resolve();
}).then(() => console.log('then'));
console.log('after');`,
    expected: ['before', 'executor', 'after', 'then'],
    why: 'The function passed to new Promise runs at once, inside the constructor, so executor logs in line with the code around it. Only the then callback waits: it runs as a microtask once the script has finished.',
    case: 'event-loop-one-thread',
    source: `${MDN}/JavaScript/Reference/Global_Objects/Promise/Promise`,
  },
  {
    id: 'event-loop-04',
    topic: 'event-loop',
    level: 'junior',
    code: `setTimeout(() => console.log('80 ms'), 80);
setTimeout(() => console.log('0 ms'), 0);
setTimeout(() => console.log('20 ms'), 20);
console.log('sync');`,
    expected: ['sync', '0 ms', '20 ms', '80 ms'],
    why: 'Each timer waits at least its own delay, counted from when setTimeout was called, so they fire shortest delay first, not in the order they were set. The synchronous log comes before all of them.',
    case: 'event-loop-one-thread',
    source: 'https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#timers',
  },
  {
    id: 'event-loop-05',
    topic: 'event-loop',
    level: 'junior',
    code: `queueMicrotask(() => console.log('micro 1'));
Promise.resolve().then(() => console.log('then 1'));
queueMicrotask(() => console.log('micro 2'));
setTimeout(() => console.log('task'), 0);
console.log('sync');`,
    expected: ['sync', 'micro 1', 'then 1', 'micro 2', 'task'],
    why: 'queueMicrotask and a then on a settled promise feed the same microtask queue, which runs first in, first out. All three run after the script and before the timer\'s task.',
    case: 'event-loop-one-thread',
    source: `${MDN}/API/HTML_DOM_API/Microtask_guide`,
  },
  {
    id: 'event-loop-06',
    topic: 'event-loop',
    level: 'mid',
    code: `async function load() {
  console.log('load start');
  await null;
  console.log('load end');
}
load();
console.log('after call');`,
    expected: ['load start', 'after call', 'load end'],
    why: 'An async function runs synchronously up to its first await. await null pauses it and queues the rest as a microtask, so the caller\'s next line runs before load end.',
    case: 'microtasks-before-render',
    source: `${MDN}/JavaScript/Reference/Statements/async_function`,
  },
  {
    id: 'event-loop-07',
    topic: 'event-loop',
    level: 'mid',
    code: `setTimeout(() => {
  console.log('timeout 1');
  Promise.resolve().then(() => console.log('promise in timeout 1'));
}, 0);
setTimeout(() => console.log('timeout 2'), 0);`,
    expected: ['timeout 1', 'promise in timeout 1', 'timeout 2'],
    why: 'Each timer callback is a task of its own, and the microtask queue is emptied after every task. So the promise queued inside the first timer runs before the second timer, though both timers were ready.',
    case: 'event-loop-one-thread',
    source: 'https://html.spec.whatwg.org/multipage/webappapis.html#perform-a-microtask-checkpoint',
  },
  {
    id: 'event-loop-08',
    topic: 'event-loop',
    level: 'mid',
    code: `setTimeout(() => console.log('timeout'), 0);
Promise.resolve()
  .then(() => {
    console.log('then 1');
    queueMicrotask(() => console.log('nested micro'));
  })
  .then(() => console.log('then 2'));`,
    expected: ['then 1', 'nested micro', 'then 2', 'timeout'],
    why: 'then 1 queues nested micro while it runs, and only when it returns is then 2 queued, behind it. The queue is drained completely, microtasks added while draining included, before the timer\'s task gets a turn.',
    case: 'event-loop-one-thread',
    source: `${MDN}/API/HTML_DOM_API/Microtask_guide`,
  },
  {
    id: 'event-loop-09',
    topic: 'event-loop',
    level: 'mid',
    code: `setTimeout(() => console.log('timeout'), 0);
let n = 0;
function again() {
  n++;
  if (n < 3) queueMicrotask(again);
  else console.log('micro done ' + n);
}
queueMicrotask(again);
console.log('queued');`,
    expected: ['queued', 'micro done 3', 'timeout'],
    why: 'A microtask that queues another microtask keeps the queue from emptying, and the event loop takes no new task until it is empty. So the chain runs all three times before the timer, which was ready from the start.',
    case: 'microtasks-before-render',
    source: 'https://html.spec.whatwg.org/multipage/webappapis.html#perform-a-microtask-checkpoint',
  },
  {
    id: 'event-loop-10',
    topic: 'event-loop',
    level: 'mid',
    code: `async function worker(label) {
  for (let i = 1; i <= 2; i++) {
    console.log(label + ' ' + i);
    await null;
  }
}
worker('a');
worker('b');
console.log('sync');`,
    expected: ['a 1', 'b 1', 'sync', 'a 2', 'b 2'],
    why: 'Each call runs until its first await, so a 1 and b 1 log during the calls. Each await queues the rest of its function as a microtask, in the order they paused, and those run only after the script ends.',
    case: 'async-await-sequential-trap',
    source: 'https://tc39.es/ecma262/#await',
  },
  {
    id: 'event-loop-11',
    topic: 'event-loop',
    level: 'mid',
    code: `async function a() {
  console.log('a1');
  await undefined;
  console.log('a2');
}
Promise.resolve().then(() => console.log('p1'));
a();
Promise.resolve().then(() => console.log('p2'));
console.log('sync');`,
    expected: ['a1', 'sync', 'p1', 'a2', 'p2'],
    why: 'await queues the rest of a as one microtask at the moment it pauses. p1 was queued before that and p2 after it, so the three run in that order once the script ends.',
    case: 'microtasks-before-render',
    source: `${MDN}/JavaScript/Reference/Operators/await`,
  },
  {
    id: 'event-loop-12',
    topic: 'event-loop',
    level: 'mid',
    code: `async function inner() {
  console.log('inner');
  return 'x';
}
async function outer() {
  console.log('outer start');
  const v = await inner();
  console.log('outer got ' + v);
}
outer();
Promise.resolve().then(() => console.log('then'));
console.log('sync');`,
    expected: ['outer start', 'inner', 'sync', 'outer got x', 'then'],
    why: 'inner runs to its end during the call and returns a promise that is already fulfilled. Awaiting it queues the rest of outer straight away, before the then is queued, so outer got x logs first.',
    case: 'microtasks-before-render',
    source: `${MDN}/JavaScript/Reference/Statements/async_function`,
  },
  {
    id: 'event-loop-13',
    topic: 'event-loop',
    level: 'mid',
    code: `const { port1, port2 } = new MessageChannel();
port1.onmessage = (e) => {
  console.log('message ' + e.data);
  port1.close();
};
port2.postMessage('ping');
Promise.resolve().then(() => console.log('promise'));
console.log('sync');`,
    expected: ['sync', 'promise', 'message ping'],
    why: 'A message posted on a MessageChannel arrives as a task, not a microtask. So the script and every waiting microtask finish before the message handler runs.',
    case: 'event-loop-one-thread',
    source: 'https://html.spec.whatwg.org/multipage/web-messaging.html#message-ports',
  },
  {
    id: 'event-loop-14',
    topic: 'event-loop',
    level: 'staff',
    code: `const { port1, port2 } = new MessageChannel();
port1.onmessage = ({ data }) => {
  console.log('got ' + data);
  queueMicrotask(() => console.log('after ' + data));
  if (data === 'b') port1.close();
};
port2.postMessage('a');
port2.postMessage('b');`,
    expected: ['got a', 'after a', 'got b', 'after b'],
    why: 'Each message is delivered as a task of its own, and microtasks run after every task. So the microtask queued while handling a runs before b is delivered.',
    case: 'event-loop-one-thread',
    source: 'https://html.spec.whatwg.org/multipage/web-messaging.html#message-ports',
  },
  {
    id: 'event-loop-15',
    topic: 'event-loop',
    level: 'staff',
    code: `async function plain() {
  return 'v';
}
async function wrapped() {
  return Promise.resolve('w');
}
wrapped().then((v) => console.log('wrapped ' + v));
plain().then((v) => console.log('plain ' + v));
Promise.resolve()
  .then(() => console.log('tick 1'))
  .then(() => console.log('tick 2'))
  .then(() => console.log('tick 3'));`,
    expected: ['plain v', 'tick 1', 'tick 2', 'wrapped w', 'tick 3'],
    why: 'Returning a value from an async function fulfils its promise at once. Returning a promise makes the function\'s promise adopt it, which costs two more microtask turns: one job calls the inner promise\'s then, and that then queues another. So wrapped w lands after tick 2.',
    case: 'event-loop-one-thread',
    source: 'https://tc39.es/ecma262/#sec-promise-resolve-functions',
  },

  {
    id: 'closures-01',
    topic: 'closures',
    level: 'junior',
    code: `let mood = 'calm';
const say = (who) => console.log(who + ' feels ' + mood);
setTimeout(() => say('timer'), 0);
say('first call');
mood = 'busy';
say('second call');`,
    expected: ['first call feels calm', 'second call feels busy', 'timer feels busy'],
    why: 'say keeps a reference to the variable mood, not a copy of its value when say was made. Each call reads mood as it is at that moment, and the timer\'s call comes after the script has changed it to busy.',
    case: 'closure-stale-state',
    source: `${MDN}/JavaScript/Guide/Closures`,
  },
  {
    id: 'closures-02',
    topic: 'closures',
    level: 'junior',
    code: `const counter = (function () {
  console.log('IIFE runs');
  let n = 0;
  return () => console.log('count ' + ++n);
})();
console.log('before calls');
counter();
counter();`,
    expected: ['IIFE runs', 'before calls', 'count 1', 'count 2'],
    why: 'The parentheses at the end call the function as soon as it is defined, so IIFE runs logs first. What it returns is a closure over n, and each later call updates that one n.',
    case: 'closure-stale-state',
    source: 'https://developer.mozilla.org/en-US/docs/Glossary/IIFE',
  },
  {
    id: 'closures-03',
    topic: 'closures',
    level: 'junior',
    code: `function makeWallet() {
  let coins = 0;
  return {
    add: (n) => {
      coins += n;
      return 'added ' + n;
    },
    total: () => 'total ' + coins,
  };
}
const w = makeWallet();
setTimeout(() => console.log(w.total()), 0);
console.log(w.add(2));
console.log(w.add(3));`,
    expected: ['added 2', 'added 3', 'total 5'],
    why: 'add and total close over the same coins variable, made by the one call to makeWallet. The timer reads it after both adds, so it sees 5.',
    case: 'closure-stale-state',
    source: `${MDN}/JavaScript/Guide/Closures`,
  },
  {
    id: 'closures-04',
    topic: 'closures',
    level: 'junior',
    code: `const names = ['maria', 'bo', 'cy'];
for (const name of names) {
  setTimeout(() => console.log('hi ' + name), name.length * 20);
}`,
    expected: ['hi bo', 'hi cy', 'hi maria'],
    why: 'for...of with const makes a new name on each pass, so each callback keeps its own. The delays are 100, 40 and 40 ms, and the two 40 ms timers fire in the order they were set.',
    case: 'closure-stale-state',
    source: `${MDN}/JavaScript/Reference/Statements/for...of`,
  },
  {
    id: 'closures-05',
    topic: 'closures',
    level: 'junior',
    code: `const fns = [];
for (let i = 1; i <= 3; i++) {
  const label = 'timer ' + i;
  fns.push(() => setTimeout(() => console.log(label), (4 - i) * 50));
}
fns.forEach((f) => f());
console.log('scheduled');`,
    expected: ['scheduled', 'timer 3', 'timer 2', 'timer 1'],
    why: 'let gives each pass of the loop its own i, so each function still sees 1, 2 or 3 when it runs after the loop. The delays come out at 150, 100 and 50 ms, so timer 3 fires first.',
    case: 'closure-stale-state',
    source: `${MDN}/JavaScript/Reference/Statements/for`,
  },
  {
    id: 'closures-06',
    topic: 'closures',
    level: 'mid',
    code: `const fns = [];
for (var i = 1; i <= 3; i++) {
  const label = 'timer ' + i;
  fns.push(() => setTimeout(() => console.log(label), (4 - i) * 50));
}
fns.forEach((f) => f());
console.log('scheduled');`,
    expected: ['scheduled', 'timer 1', 'timer 2', 'timer 3'],
    why: 'var makes one i for the whole loop, and each function reads it when called, after the loop has left it at 4. So every delay is 0 ms and the timers fire in the order they were set; label, a const, is still new on each pass.',
    case: 'closure-stale-state',
    source: `${MDN}/JavaScript/Guide/Closures#creating_closures_in_loops_a_common_mistake`,
  },
  {
    id: 'closures-07',
    topic: 'closures',
    level: 'mid',
    code: `const jobs = [];
for (var i = 1; i <= 3; i++) {
  (function (n) {
    jobs.push(() => setTimeout(() => console.log('job ' + n), (4 - n) * 50));
  })(i);
}
jobs.forEach((run) => run());
console.log('all scheduled');`,
    expected: ['all scheduled', 'job 3', 'job 2', 'job 1'],
    why: 'Calling a function on each pass makes a new n holding i\'s value at that moment, so the shared var no longer matters. Each job keeps its own n, and the delays come out at 150, 100 and 50 ms.',
    case: 'stale-closure-use-effect',
    source: `${MDN}/JavaScript/Guide/Closures#creating_closures_in_loops_a_common_mistake`,
  },
  {
    id: 'closures-08',
    topic: 'closures',
    level: 'mid',
    code: `function makeCounter(label) {
  let count = 0;
  return () => {
    const n = ++count;
    setTimeout(() => console.log(label + ' #' + n), n * 50);
  };
}
const a = makeCounter('a');
const b = makeCounter('b');
a();
a();
b();
console.log('called 3 times');`,
    expected: ['called 3 times', 'a #1', 'b #1', 'a #2'],
    why: 'Each call to makeCounter makes its own count, so b starts again at 1 instead of carrying on from a. a #1 and b #1 both wait 50 ms and fire in the order they were set; a #2 waits 100.',
    case: 'stale-closure-use-effect',
    source: `${MDN}/JavaScript/Guide/Closures`,
  },
  {
    id: 'closures-09',
    topic: 'closures',
    level: 'mid',
    code: `let price = 10;
const snapshot = price;
const live = () => 'live ' + price;
const frozen = () => 'frozen ' + snapshot;
price = 20;
setTimeout(() => console.log(frozen()), 0);
console.log(live());
price = 30;
Promise.resolve().then(() => console.log(live()));`,
    expected: ['live 20', 'live 30', 'frozen 10'],
    why: 'live reads price each time it runs, so it sees 20 during the script and 30 in the microtask. frozen reads snapshot, which copied 10 once and never changes, and the timer runs it last.',
    case: 'closure-stale-state',
    source: `${MDN}/JavaScript/Guide/Closures`,
  },
  {
    id: 'closures-10',
    topic: 'closures',
    level: 'mid',
    code: `function render(count) {
  return () => console.log('handler from render ' + count);
}
const first = render(1);
let current = first;
current = render(2);
setTimeout(first, 0);
current();
console.log('rendered twice');`,
    expected: ['handler from render 2', 'rendered twice', 'handler from render 1'],
    why: 'Each call to render has its own count, and the handler it returns keeps that one. The timer was given the first handler, so it still says render 1 after render 2 exists: the stale closure of a React effect with an empty dependency list.',
    case: 'closure-stale-state',
    source: `${MDN}/JavaScript/Guide/Closures`,
  },
  {
    id: 'closures-11',
    topic: 'closures',
    level: 'mid',
    code: `function once(fn) {
  let calls = 0;
  return () => {
    calls++;
    if (calls > 1) return console.log('call ' + calls + ' skipped');
    fn();
  };
}
const init = once(() => console.log('init ran'));
setTimeout(init, 0);
init();
init();`,
    expected: ['init ran', 'call 2 skipped', 'call 3 skipped'],
    why: 'All three calls go to the same returned function, so they share its calls variable. The two direct calls come first, which makes the timer\'s call the third.',
    case: 'closure-stale-state',
    source: `${MDN}/JavaScript/Guide/Closures`,
  },
  {
    id: 'closures-12',
    topic: 'closures',
    level: 'mid',
    code: `sayLater();
function sayLater() {
  setTimeout(() => console.log('later: ' + word), 0);
  console.log('now: ' + typeof word);
}
var word = 'set';
console.log('word is ' + word);`,
    expected: ['now: undefined', 'word is set', 'later: set'],
    why: 'A function declaration is hoisted with its body, so sayLater can run on the first line; var word is hoisted too, but holds undefined until its line runs. The timer\'s arrow reads word after the script has set it.',
    case: 'temporal-dead-zone-hooks',
    source: `${MDN}/JavaScript/Reference/Statements/var#hoisting`,
  },
  {
    id: 'closures-13',
    topic: 'closures',
    level: 'staff',
    code: `for (var i = 0; i < 3; i++) {
  setTimeout((n) => console.log('arg ' + n + ', var ' + i), 150 - i * 50, i);
}
console.log('loop done');`,
    expected: ['loop done', 'arg 2, var 3', 'arg 1, var 3', 'arg 0, var 3'],
    why: 'The delay and the extra argument are worked out when setTimeout is called, so each timer gets its own n and a delay of 150, 100 or 50 ms. The callback reads the shared var i only when it fires, after the loop has left it at 3.',
    case: 'closure-stale-state',
    source: `${MDN}/API/Window/setTimeout`,
  },
  {
    id: 'closures-14',
    topic: 'closures',
    level: 'staff',
    code: `const early = () => console.log('early sees ' + late);
setTimeout(early, 0);
try {
  early();
} catch (e) {
  console.log('caught ' + e.name);
}
let late = 'ready';
console.log('declared');`,
    expected: ['caught ReferenceError', 'declared', 'early sees ready'],
    why: 'early closes over late before late\'s line has run, and reading a let in that gap, its temporal dead zone, throws a ReferenceError. By the time the timer calls early the line has run, so the same closure reads ready.',
    case: 'temporal-dead-zone-hooks',
    source: `${MDN}/JavaScript/Reference/Statements/let#temporal_dead_zone_tdz`,
  },
  {
    id: 'closures-15',
    topic: 'closures',
    level: 'staff',
    code: `function debounce(fn, ms) {
  let id;
  return (label) => {
    clearTimeout(id);
    id = setTimeout(() => fn(label), ms);
  };
}
const save = debounce((label) => console.log('saved ' + label), 30);
save('a');
save('b');
setTimeout(() => save('c'), 50);
console.log('typed');`,
    expected: ['typed', 'saved b', 'saved c'],
    why: 'Every call to save shares one id through the closure, so b\'s call clears a\'s timer before it fires. c comes 50 ms in, after b\'s timer fired at 30 ms, so it saves on its own.',
    case: 'debounce-vs-throttle-search',
    source: `${MDN}/JavaScript/Guide/Closures`,
  },

  {
    id: 'this-01',
    topic: 'this',
    level: 'junior',
    code: `const user = {
  hello() {
    return this === user ? 'hello from user' : 'hello from nobody';
  },
};
const hello = user.hello;
setTimeout(() => console.log('later: ' + user.hello()), 0);
console.log('now: ' + hello());
console.log('dot: ' + user.hello());`,
    expected: ['now: hello from nobody', 'dot: hello from user', 'later: hello from user'],
    why: 'this is set by how a function is called, not where it is written. hello() has no dot, so this is not user; user.hello() has one, in the script and again in the timer, which runs last.',
    case: 'this-four-rules',
    source: `${MDN}/JavaScript/Reference/Operators/this`,
  },
  {
    id: 'this-02',
    topic: 'this',
    level: 'junior',
    code: `const kettle = {
  wait: 30,
  boil() {
    setTimeout(() => console.log('arrow uses ' + this.wait + ' ms'), this.wait);
    [1].forEach(function () {
      console.log('callback this is kettle: ' + (this === kettle));
    });
    console.log('boil returns');
  },
};
kettle.boil();`,
    expected: ['callback this is kettle: false', 'boil returns', 'arrow uses 30 ms'],
    why: 'The arrow has no this of its own, so it uses boil\'s, which is kettle. The plain function given to forEach is called without an object, so its this is not kettle; it also runs at once, while the timer waits 30 ms.',
    case: 'this-four-rules',
    source: `${MDN}/JavaScript/Reference/Functions/Arrow_functions`,
  },
  {
    id: 'this-03',
    topic: 'this',
    level: 'junior',
    code: `const light = {
  state: 'on',
  show() {
    return 'light is ' + this.state;
  },
};
const fan = { state: 'off', show: light.show.bind(light) };
setTimeout(() => console.log('timer: ' + fan.show()), 0);
light.state = 'dim';
console.log('now: ' + fan.show());
console.log('fan is ' + fan.state);
light.state = 'bright';`,
    expected: ['now: light is dim', 'fan is off', 'timer: light is bright'],
    why: 'bind makes a function whose this is always light, so calling it as fan.show() still reads light.state. It reads it at call time: dim during the script, bright by the time the timer runs.',
    case: 'this-four-rules',
    source: `${MDN}/JavaScript/Reference/Global_Objects/Function/bind`,
  },
  {
    id: 'this-04',
    topic: 'this',
    level: 'junior',
    code: `function ring(label) {
  setTimeout(() => console.log(label + ' rang'), this.delay);
}
const bell = { delay: 100 };
const alarm = { delay: 10 };
ring.call(bell, 'bell');
ring.apply(alarm, ['alarm']);
ring.call({ delay: 50 }, 'buzzer');`,
    expected: ['alarm rang', 'buzzer rang', 'bell rang'],
    why: 'call and apply set this to their first argument, so each ring reads its own object\'s delay: 100, 10 and 50 ms. The arrow inside keeps that this, and the timers fire shortest delay first.',
    case: 'this-four-rules',
    source: `${MDN}/JavaScript/Reference/Global_Objects/Function/call`,
  },
  {
    id: 'this-05',
    topic: 'this',
    level: 'junior',
    code: `const cat = {
  sound: 'meow',
  speak() {
    return this.sound;
  },
};
const dog = { sound: 'woof', speak: cat.speak };
const speak = dog.speak;
Promise.resolve().then(() => console.log('dog says ' + dog.speak()));
console.log('cat says ' + cat.speak());
setTimeout(() => console.log('alone says ' + speak()), 0);`,
    expected: ['cat says meow', 'dog says woof', 'alone says undefined'],
    why: 'The same function gets the object before the dot as this, so dog.speak() reads woof though the method came from cat. Called alone, speak gets no object and this.sound is undefined; the microtask runs before the timer.',
    case: 'this-four-rules',
    source: `${MDN}/JavaScript/Reference/Operators/this`,
  },
  {
    id: 'this-06',
    topic: 'this',
    level: 'mid',
    code: `function schedule() {
  setTimeout(() => console.log('object ' + this.tag), this.wait);
}
const a = { tag: 'a', wait: 80 };
const b = { tag: 'b', wait: 10 };
const c = { tag: 'c', wait: 0, schedule };
schedule.bind(a).call(b);
c.schedule();
schedule.call(b);`,
    expected: ['object c', 'object b', 'object a'],
    why: 'A bound function ignores the this that call tries to give it, so the first line schedules a, at 80 ms. c.schedule() uses c, at 0 ms, and the plain call with b uses b, at 10 ms.',
    case: 'this-four-rules',
    source: `${MDN}/JavaScript/Reference/Global_Objects/Function/bind`,
  },
  {
    id: 'this-07',
    topic: 'this',
    level: 'mid',
    code: `class Job {
  wait = 60;
  arrow = (tag) => setTimeout(() => console.log(tag), this.wait);
  method(tag) {
    setTimeout(() => console.log(tag), this ? this.wait : 0);
  }
}
const job = new Job();
const { arrow, method } = job;
arrow('extracted arrow');
method('extracted method');
job.method('dotted method');
console.log('scheduled');`,
    expected: ['scheduled', 'extracted method', 'extracted arrow', 'dotted method'],
    why: 'An arrow class field is made for each instance and keeps that instance as this, even when taken off the object. The method called on its own gets undefined, because class bodies are always strict, so it waits 0 ms instead of 60.',
    case: 'this-four-rules',
    source: `${MDN}/JavaScript/Reference/Operators/this#class_context`,
  },
  {
    id: 'this-08',
    topic: 'this',
    level: 'mid',
    code: `const loader = {
  label: 'loader',
  load() {
    Promise.resolve().then(function () {
      console.log('function then: ' + (this === globalThis ? 'global object' : 'other'));
    });
    Promise.resolve().then(() => console.log('arrow then: ' + this.label));
    console.log('load called');
  },
};
loader.load();`,
    expected: ['load called', 'function then: global object', 'arrow then: loader'],
    why: 'A promise calls its then callbacks with no this, and a function that is not strict gets the global object in its place. The arrow keeps load\'s this, the loader, and both wait until load has returned.',
    case: 'this-four-rules',
    source: `${MDN}/JavaScript/Reference/Operators/this#callbacks`,
  },
  {
    id: 'this-09',
    topic: 'this',
    level: 'mid',
    code: `const timer = {
  ms: 100,
  start(tag) {
    setTimeout(() => console.log(tag), this.ms);
  },
};
['first'].forEach(timer.start, { ms: 50 });
['second'].forEach(timer.start, timer);
['third'].forEach((t) => timer.start(t));
['fourth'].forEach(timer.start);`,
    expected: ['fourth', 'first', 'second', 'third'],
    why: 'forEach calls its callback with this set to its second argument: 50 ms for first, 100 for second. third calls timer.start with a dot, also 100 ms, so it fires after second. fourth passes no this, so this.ms is undefined and the delay is 0.',
    case: 'this-four-rules',
    source: `${MDN}/JavaScript/Reference/Global_Objects/Array/forEach`,
  },
  {
    id: 'this-10',
    topic: 'this',
    level: 'mid',
    code: `const q = {
  items: [],
  add(x) { this.items.push(x); return this; },
  flush() {
    queueMicrotask(() => console.log('flushed ' + this.items.join(',')));
    return this;
  },
};
q.add('a').flush().add('b');
const { add } = q;
try { add('c'); } catch (e) { console.log('add alone threw ' + e.name); }
console.log('items now ' + q.items.length);`,
    expected: ['add alone threw TypeError', 'items now 2', 'flushed a,b'],
    why: 'Each method returns this, so the chain keeps calling q, and the microtask\'s arrow reads q.items when it runs, after b was added. add taken off the object has no q as this, so this.items is undefined and push throws.',
    case: 'this-four-rules',
    source: `${MDN}/JavaScript/Reference/Operators/this`,
  },
  {
    id: 'this-11',
    topic: 'this',
    level: 'staff',
    code: `class Greeter {
  constructor(word) {
    this.word = word;
  }
  greet() {
    return this.word + ' there';
  }
}
const g = new Greeter('hi');
Promise.resolve()
  .then(g.greet)
  .then((s) => console.log('then got ' + s))
  .catch((e) => console.log('catch got ' + e.name));
Promise.resolve().then(() => g.greet()).then((s) => console.log('arrow got ' + s));
console.log('sync');`,
    expected: ['sync', 'arrow got hi there', 'catch got TypeError'],
    why: 'then(g.greet) hands over the method without g, and class code is strict, so this is undefined and reading this.word throws a TypeError. The rejection passes through the next then and takes one more microtask to reach catch, so the arrow version, which keeps g, logs first.',
    case: 'this-four-rules',
    source: `${MDN}/JavaScript/Reference/Operators/this`,
  },
  {
    id: 'this-12',
    topic: 'this',
    level: 'staff',
    code: `function makeBadge() {
  'use strict';
  return {
    text: 'badge',
    arrow: () => 'arrow sees ' + (this === undefined ? 'undefined' : this.text),
    method() {
      return 'method sees ' + this.text;
    },
  };
}
const badge = makeBadge();
setTimeout(() => console.log(badge.arrow()), 0);
console.log(badge.method());
console.log(makeBadge.call({ text: 'caller' }).arrow());`,
    expected: ['method sees badge', 'arrow sees caller', 'arrow sees undefined'],
    why: 'An arrow in an object literal does not get that object as this; it takes this from the call that made the object. makeBadge() was a plain call in strict code, so its arrow sees undefined, while the one made by makeBadge.call sees the caller object.',
    case: 'this-four-rules',
    source: `${MDN}/JavaScript/Reference/Functions/Arrow_functions#cannot_be_used_as_methods`,
  },
  {
    id: 'this-13',
    topic: 'this',
    level: 'staff',
    code: `function sloppy() {
  return 'sloppy: ' + (this === globalThis ? 'global object' : 'something else');
}
function strict() {
  'use strict';
  return 'strict: ' + (this === undefined ? 'undefined' : 'something else');
}
const box = { strict };
setTimeout(() => console.log(strict()), 0);
queueMicrotask(() => console.log(sloppy()));
console.log(box.strict() + ' via box');`,
    expected: ['strict: something else via box', 'sloppy: global object', 'strict: undefined'],
    why: 'A call with no object passes undefined as this. Strict code keeps it, and code that is not strict puts the global object in its place, so one script can see both. The microtask runs before the timer.',
    case: 'this-four-rules',
    source: `${MDN}/JavaScript/Reference/Strict_mode#no_this_substitution`,
  },
  {
    id: 'this-14',
    topic: 'this',
    level: 'staff',
    code: `function Point(x) {
  this.x = x;
  queueMicrotask(() => console.log((this === target ? 'target' : 'new object') + ' has x = ' + this.x));
}
const target = { x: 'target' };
const BoundPoint = Point.bind(target, 'bound arg');
new BoundPoint();
console.log('target.x is ' + target.x);
BoundPoint();
console.log('after call target.x is ' + target.x);`,
    expected: ['target.x is target', 'after call target.x is bound arg', 'new object has x = bound arg', 'target has x = bound arg'],
    why: 'new comes first among the rules: a bound function called with new makes a new object and ignores the this it was bound to, though it keeps the bound argument. Called plainly, it uses target. The two microtasks run after the script, in the order they were queued.',
    case: 'this-four-rules',
    source: `${MDN}/JavaScript/Reference/Global_Objects/Function/bind`,
  },
  {
    id: 'this-15',
    topic: 'this',
    level: 'staff',
    code: `const owner = { tag: 'owner' };
function makeArrow() {
  return (how) => how + ': ' + this.tag;
}
const arrow = makeArrow.call(owner);
const other = { tag: 'other', arrow };
setTimeout(() => console.log(arrow.call({ tag: 'call' }, 'call')), 0);
console.log(other.arrow('dot'));
console.log(arrow.bind({ tag: 'bind' })('bind'));`,
    expected: ['dot: owner', 'bind: owner', 'call: owner'],
    why: 'An arrow takes this from where it was made, here makeArrow called with owner, and nothing can change it afterwards. A dot, bind and call all still give owner; the timer\'s call simply runs last.',
    case: 'this-four-rules',
    source: `${MDN}/JavaScript/Reference/Functions/Arrow_functions#using_call_bind_and_apply`,
  },

  {
    id: 'promises-01',
    topic: 'promises',
    level: 'junior',
    code: `Promise.resolve(1)
  .then((n) => {
    console.log('got ' + n);
    return n + 1;
  })
  .then((n) => console.log('then got ' + n));
console.log('chain built');`,
    expected: ['chain built', 'got 1', 'then got 2'],
    why: 'Each then waits for the step before it and receives what that step returned. None of the callbacks run while the chain is being built; they run as microtasks after the script.',
    case: 'promise-chain-errors',
    source: `${MDN}/JavaScript/Reference/Global_Objects/Promise/then`,
  },
  {
    id: 'promises-02',
    topic: 'promises',
    level: 'junior',
    code: `Promise.resolve()
  .then(() => {
    console.log('step 1');
    throw new Error('step 1 failed');
  })
  .then(() => console.log('step 2'))
  .catch((e) => console.log('caught: ' + e.message))
  .then(() => console.log('after catch'));
console.log('sync');`,
    expected: ['sync', 'step 1', 'caught: step 1 failed', 'after catch'],
    why: 'A throw rejects the promise for that step, and the chain skips forward to the next catch, so step 2 never runs. The catch returns an ordinary value, so the chain carries on after it.',
    case: 'promise-chain-errors',
    source: `${MDN}/JavaScript/Guide/Using_promises#chaining_after_a_catch`,
  },
  {
    id: 'promises-03',
    topic: 'promises',
    level: 'junior',
    code: `const wait = (ms, label) =>
  new Promise((resolve) =>
    setTimeout(() => {
      console.log(label + ' settled');
      resolve(label);
    }, ms));
Promise.all([wait(60, 'slow'), wait(10, 'fast')]).then((values) => {
  console.log('all: ' + values.join(' then '));
});
console.log('waiting');`,
    expected: ['waiting', 'fast settled', 'slow settled', 'all: slow then fast'],
    why: 'Both timers start at once, so fast settles first. Promise.all waits for the slower one and gives the values in the order of its input array, not the order they settled in.',
    case: 'async-await-sequential-trap',
    source: `${MDN}/JavaScript/Reference/Global_Objects/Promise/all`,
  },
  {
    id: 'promises-04',
    topic: 'promises',
    level: 'mid',
    code: `Promise.resolve('ok')
  .then(
    (v) => {
      console.log('success got ' + v);
      throw new Error('inside success');
    },
    () => console.log('same-step handler')
  )
  .catch((e) => console.log('catch got ' + e.message));
console.log('sync');`,
    expected: ['sync', 'success got ok', 'catch got inside success'],
    why: 'The second argument to then only handles a rejection from the step before it, not an error thrown by its partner. That error rejects the promise then returns, so the catch after it is what sees it.',
    case: 'promise-chain-errors',
    source: `${MDN}/JavaScript/Reference/Global_Objects/Promise/then`,
  },
  {
    id: 'promises-05',
    topic: 'promises',
    level: 'mid',
    code: `function save() {
  return Promise.resolve()
    .then(() => {
      new Promise((r) => setTimeout(r, 20)).then(() => console.log('write finished'));
    })
    .then(() => console.log('badge says saved'));
}
save().then(() => console.log('save() resolved'));
console.log('clicked save');`,
    expected: ['clicked save', 'badge says saved', 'save() resolved', 'write finished'],
    why: 'The first step starts the write but does not return it, so the chain does not wait for it. The badge and the caller move on in the next microtasks, and the write lands 20 ms later.',
    case: 'promise-chain-errors',
    source: `${MDN}/JavaScript/Guide/Using_promises#chaining`,
  },
  {
    id: 'promises-06',
    topic: 'promises',
    level: 'mid',
    code: `function save() {
  return Promise.resolve()
    .then(() => {
      return new Promise((r) => setTimeout(r, 20)).then(() => console.log('write finished'));
    })
    .then(() => console.log('badge says saved'));
}
save();
setTimeout(() => console.log('10 ms passed'), 10);
console.log('clicked save');`,
    expected: ['clicked save', '10 ms passed', 'write finished', 'badge says saved'],
    why: 'Returning the write\'s promise makes the next step wait until it settles. So the badge waits the full 20 ms, and the 10 ms timer gets in first.',
    case: 'promise-chain-errors',
    source: `${MDN}/JavaScript/Guide/Using_promises#chaining`,
  },
  {
    id: 'promises-07',
    topic: 'promises',
    level: 'mid',
    code: `const wait = (ms, label, fail) =>
  new Promise((resolve, reject) =>
    setTimeout(() => {
      console.log(label + ' finished');
      fail ? reject(new Error(label)) : resolve(label);
    }, ms));
Promise.all([wait(60, 'profile'), wait(10, 'avatar', true)])
  .then(() => console.log('all done'))
  .catch((e) => console.log('all failed: ' + e.message));`,
    expected: ['avatar finished', 'all failed: avatar', 'profile finished'],
    why: 'Promise.all rejects as soon as one input rejects, without waiting for the rest. It cancels nothing, so the profile timer still runs to the end afterwards.',
    case: 'promise-chain-errors',
    source: `${MDN}/JavaScript/Reference/Global_Objects/Promise/all`,
  },
  {
    id: 'promises-08',
    topic: 'promises',
    level: 'mid',
    code: `const ok = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));
const bad = (ms, v) => new Promise((_, j) => setTimeout(() => j(new Error(v)), ms));
Promise.allSettled([ok(80, 'chart'), bad(10, 'table'), ok(40, 'map')]).then((results) => {
  for (const r of results) console.log(r.status + ': ' + (r.value || r.reason.message));
});
Promise.all([ok(5, 'x'), bad(20, 'list')]).catch((e) => console.log('all rejected by ' + e.message));`,
    expected: ['all rejected by list', 'fulfilled: chart', 'rejected: table', 'fulfilled: map'],
    why: 'allSettled never rejects: it waits for every input, 80 ms here, and reports each one\'s status in input order. Promise.all gives up at the first rejection, 20 ms in, so its line comes first.',
    case: 'async-await-sequential-trap',
    source: `${MDN}/JavaScript/Reference/Global_Objects/Promise/allSettled`,
  },
  {
    id: 'promises-09',
    topic: 'promises',
    level: 'mid',
    code: `const timer = (ms, label) =>
  new Promise((resolve) =>
    setTimeout(() => {
      console.log(label + ' timer fired');
      resolve(label);
    }, ms));
Promise.race([timer(60, 'request'), timer(10, 'timeout')]).then((winner) => {
  console.log('race won by ' + winner);
});`,
    expected: ['timeout timer fired', 'race won by timeout', 'request timer fired'],
    why: 'race settles the moment its first input settles, here the 10 ms timeout. It stops nothing: the 60 ms request still fires afterwards, so a timeout built with race needs its own way to cancel the work.',
    case: 'abort-controller-ghost-updates',
    source: `${MDN}/JavaScript/Reference/Global_Objects/Promise/race`,
  },
  {
    id: 'promises-10',
    topic: 'promises',
    level: 'mid',
    code: `Promise.resolve('data')
  .finally(() => {
    console.log('finally runs');
    return 'ignored';
  })
  .then((v) => console.log('then got ' + v));
Promise.reject(new Error('nope'))
  .finally(() => console.log('finally after reject'))
  .catch((e) => console.log('catch got ' + e.message));`,
    expected: ['finally runs', 'finally after reject', 'then got data', 'catch got nope'],
    why: 'finally runs on either outcome and then passes the original result along, ignoring what it returns. So the next step still gets data, and the rejection still skips forward to catch.',
    case: 'promise-chain-errors',
    source: `${MDN}/JavaScript/Reference/Global_Objects/Promise/finally`,
  },
  {
    id: 'promises-11',
    topic: 'promises',
    level: 'mid',
    code: `const fail = () => Promise.reject(new Error('offline'));
async function withoutAwait() {
  try { return fail(); }
  catch { console.log('without await: caught'); }
}
async function withAwait() {
  try { return await fail(); }
  catch { console.log('with await: caught'); }
}
withoutAwait().catch(() => console.log('without await: caller sees rejection'));
withAwait().then(() => console.log('with await: caller sees success'));`,
    expected: ['with await: caught', 'with await: caller sees success', 'without await: caller sees rejection'],
    why: 'return fail() leaves the try before the promise rejects, so its catch never runs and the caller gets the rejection. return await waits inside the try, so the catch handles it there and the caller sees an ordinary result.',
    case: 'promise-chain-errors',
    source: `${MDN}/JavaScript/Reference/Operators/await`,
  },
  {
    id: 'promises-12',
    topic: 'promises',
    level: 'staff',
    code: `const settle = (ms, label, ok) =>
  new Promise((resolve, reject) => setTimeout(() => (ok ? resolve(label) : reject(new Error(label))), ms));
Promise.any([settle(10, 'mirror a', false), settle(90, 'mirror b', true)])
  .then((v) => console.log('any picked ' + v));
Promise.race([settle(10, 'mirror c', false), settle(90, 'mirror d', true)])
  .catch((e) => console.log('race rejected with ' + e.message));
Promise.any([settle(40, 'x', false), settle(5, 'y', false)])
  .catch((e) => console.log('any gave up: ' + e.errors.map((x) => x.message).join(', ')));`,
    expected: ['race rejected with mirror c', 'any gave up: x, y', 'any picked mirror b'],
    why: 'any waits for the first fulfilment and passes over rejections, so it picks mirror b at 90 ms, while race takes the first to settle, a rejection, at 10 ms. When every input rejects, any rejects with an AggregateError whose errors keep the input order: x before y, though y failed first.',
    case: 'async-await-sequential-trap',
    source: 'https://tc39.es/ecma262/#sec-performpromiseany',
  },
  {
    id: 'promises-13',
    topic: 'promises',
    level: 'staff',
    code: `const later = (ms) => new Promise((r) => setTimeout(r, ms));
Promise.resolve('saved')
  .finally(() => later(30).then(() => console.log('spinner hidden')))
  .then((v) => console.log('then got ' + v));
Promise.resolve('saved')
  .finally(() => { throw new Error('cleanup failed'); })
  .then((v) => console.log('second then got ' + v))
  .catch((e) => console.log('catch got ' + e.message));
setTimeout(() => console.log('10 ms timer'), 10);`,
    expected: ['catch got cleanup failed', '10 ms timer', 'spinner hidden', 'then got saved'],
    why: 'finally waits for a promise its callback returns, 30 ms here, then passes the original value on, so then got saved comes last. A finally callback that throws is different: its error replaces the result and the chain skips to catch, all in microtasks, before any timer.',
    case: 'promise-chain-errors',
    source: `${MDN}/JavaScript/Reference/Global_Objects/Promise/finally`,
  },
  {
    id: 'promises-14',
    topic: 'promises',
    level: 'staff',
    code: `const thenable = {
  then(resolve) {
    console.log('then called');
    resolve('t');
  },
};
(async () => {
  const v = await thenable;
  console.log('awaited ' + v);
})();
Promise.resolve()
  .then(() => console.log('tick 1'))
  .then(() => console.log('tick 2'));
console.log('sync');`,
    expected: ['sync', 'then called', 'tick 1', 'awaited t', 'tick 2'],
    why: 'await wraps a thenable in a new promise, and its then method is called in a microtask of its own, never during the await. Calling resolve there queues the rest of the async function, one turn after tick 1.',
    case: 'event-loop-one-thread',
    source: `${MDN}/JavaScript/Reference/Global_Objects/Promise#thenables`,
  },
  {
    id: 'promises-15',
    topic: 'promises',
    level: 'staff',
    code: `const p = Promise.resolve('inner');
const same = Promise.resolve(p);
const wrapped = new Promise((resolve) => resolve(p));
wrapped.then(() => console.log('wrapped resolved'));
same.then(() => console.log('same is p: ' + (same === p)));
Promise.resolve()
  .then(() => console.log('tick 1'))
  .then(() => console.log('tick 2'));`,
    expected: ['same is p: true', 'tick 1', 'tick 2', 'wrapped resolved'],
    why: 'Promise.resolve given a native promise returns that same promise, so its then is queued at once. resolve(p) inside new Promise treats p as a thenable instead, which takes two more microtask turns, so wrapped resolved lands after tick 2.',
    case: 'event-loop-one-thread',
    source: 'https://tc39.es/ecma262/#sec-promise-resolve',
  },
];
