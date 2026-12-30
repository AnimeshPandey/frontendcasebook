// Everything here is turned into text and run inside the worker, so each function stands alone.

export function helpers() {
  // Kept now, before the reader's code loads, so a replaced built-in cannot change a grade.
  const bind = (fn) => Function.prototype.call.bind(fn);
  const tagOf = bind(Object.prototype.toString);
  const tag = (v) => tagOf(v).slice(8, -1);
  const { isArray } = Array;
  const { keys: keysOf, hasOwn, is } = Object;
  const { isView } = ArrayBuffer;
  const Bytes = Uint8Array;
  const Seen = Map;
  const mapGet = bind(Map.prototype.get);
  const mapSet = bind(Map.prototype.set);
  const mapHas = bind(Map.prototype.has);
  const mapEach = bind(Map.prototype.forEach);
  const setEach = bind(Set.prototype.forEach);
  const time = bind(Date.prototype.getTime);
  const regex = bind(RegExp.prototype.toString);

  const list = (each, collection) => {
    const out = [];
    each(collection, (value, key) => { out[out.length] = [key, value]; });
    return out;
  };

  // Deep equality for the values algorithm tasks return. Prototypes are ignored, so a ListNode matches a plain object.
  function same(a, b, seen = new Seen()) {
    if (a === b || (a !== a && b !== b)) return true;
    if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
    const kind = tag(a);
    if (kind !== tag(b)) return false;
    if (mapGet(seen, a) === b) return true;
    mapSet(seen, a, b);
    if (kind === 'Date') return is(time(a), time(b));
    if (kind === 'RegExp') return regex(a) === regex(b);
    if (kind === 'Error') return a.name === b.name && a.message === b.message;
    if (kind === 'ArrayBuffer') return same(new Bytes(a), new Bytes(b), seen);
    if (kind === 'DataView') return same(new Bytes(a.buffer, a.byteOffset, a.byteLength), new Bytes(b.buffer, b.byteOffset, b.byteLength), seen);
    if (kind === 'Number' || kind === 'String' || kind === 'Boolean') return is(a.valueOf(), b.valueOf());
    if (kind === 'Set') return a.size === b.size && anyOrder(list(setEach, a).map((e) => e[1]), list(setEach, b).map((e) => e[1]));
    if (kind === 'Map') return a.size === b.size && sameMap(a, b, seen);
    if (isArray(a) || isView(a)) {
      if (a.length !== b.length) return false;
      // By index, so a hole is compared as undefined and not skipped.
      for (let i = 0; i < a.length; i += 1) if (!same(a[i], b[i], seen)) return false;
      return true;
    }
    if (kind !== 'Object' && kind !== 'Arguments') return false;
    const keys = keysOf(a);
    if (keys.length !== keysOf(b).length) return false;
    for (let i = 0; i < keys.length; i += 1) if (!hasOwn(b, keys[i]) || !same(a[keys[i]], b[keys[i]], seen)) return false;
    return true;
  }

  // Keys that are objects are matched by shape, like everything else.
  function sameMap(a, b, seen) {
    const left = list(mapEach, a);
    let others;
    const used = [];
    for (let i = 0; i < left.length; i += 1) {
      const [key, value] = left[i];
      if (mapHas(b, key)) {
        if (!same(value, mapGet(b, key), seen)) return false;
      } else {
        others ??= list(mapEach, b);
        let found = false;
        for (let j = 0; j < others.length && !found; j += 1) {
          if (!used[j] && same(key, others[j][0]) && same(value, others[j][1])) found = used[j] = true;
        }
        if (!found) return false;
      }
    }
    return true;
  }

  // The same items in any order, each used once.
  function anyOrder(a, b) {
    if (!isArray(a) || !isArray(b) || a.length !== b.length) return false;
    const used = [];
    for (let i = 0; i < a.length; i += 1) {
      let found = false;
      for (let j = 0; j < b.length && !found; j += 1) if (!used[j] && same(a[i], b[j])) found = used[j] = true;
      if (!found) return false;
    }
    return true;
  }

  function show(value, limit = 500) {
    const seen = new WeakSet();
    const plain = (v) => {
      if (v === undefined) return 'undefined';
      if (typeof v === 'number' && !Number.isFinite(v)) return String(v);
      if (typeof v === 'bigint') return `${v}n`;
      if (typeof v === 'function') return `function ${v.name}`;
      if (typeof v === 'symbol') return String(v);
      if (typeof v !== 'object' || v === null) return JSON.stringify(v);
      if (v instanceof Error) return `${v.name}: ${v.message}`;
      if (v instanceof Date) return Number.isNaN(v.getTime()) ? 'Invalid Date' : v.toISOString();
      if (seen.has(v)) return '[circular]';
      seen.add(v);
      let out;
      if (v instanceof Set) out = `Set{${[...v].slice(0, 50).map(plain).join(',')}}`;
      else if (v instanceof Map) out = `Map{${[...v].slice(0, 50).map(([k, x]) => `${plain(k)}=>${plain(x)}`).join(',')}}`;
      else if (ArrayBuffer.isView(v) || Array.isArray(v)) out = `[${Array.from(v.slice(0, 100), plain).join(',')}${v.length > 100 ? `, and ${v.length - 100} more` : ''}]`;
      else out = `{${Object.keys(v).slice(0, 50).map((k) => `${JSON.stringify(k)}:${plain(v[k])}`).join(',')}}`;
      seen.delete(v);
      return out;
    };
    const text = plain(value);
    return text.length > limit ? `${text.slice(0, limit)}…` : text;
  }

  return { same, anyOrder, show };
}

// A clock that moves only when nothing else is left to do. An hour of waiting takes no time, and every run
// sees the same instants. Each due timer is its own task, so promise callbacks finish before the next one.
export function fakeClock(scope, start) {
  const RealDate = scope.Date;
  const channel = new scope.MessageChannel();
  let now = start;
  let timers = [];
  let made = 0;
  let queued = 0;
  let waiting = false;

  const wake = () => {
    if (waiting || !timers.length) return;
    waiting = true;
    channel.port2.postMessage(0);
  };
  channel.port1.onmessage = () => {
    waiting = false;
    if (!timers.length) return;
    let next = 0;
    for (let i = 1; i < timers.length; i += 1) {
      if (timers[i].at < timers[next].at || (timers[i].at === timers[next].at && timers[i].order < timers[next].order)) next = i;
    }
    const timer = timers[next];
    now = timer.at;
    if (timer.every === undefined) timers.splice(next, 1);
    else {
      timer.at = now + timer.every;
      timer.order = ++queued;
    }
    // Asked for before the callback runs, so one that throws does not stop the clock.
    wake();
    timer.run();
  };

  const add = (fn, ms, repeat, args) => {
    const wait = Math.max(0, Number(ms) || 0);
    const id = ++made;
    timers.push({ id, at: now + wait, order: ++queued, every: repeat ? Math.max(1, wait) : undefined, run: () => fn(...args) });
    wake();
    return id;
  };
  const cancel = (id) => {
    timers = timers.filter((timer) => timer.id !== id);
  };
  scope.setTimeout = (fn, ms, ...args) => add(fn, ms, false, args);
  scope.setInterval = (fn, ms, ...args) => add(fn, ms, true, args);
  scope.clearTimeout = cancel;
  scope.clearInterval = cancel;
  scope.Date = new Proxy(RealDate, {
    construct: (target, args, newTarget) => Reflect.construct(target, args.length ? args : [now], newTarget),
    apply: () => new RealDate(now).toString(),
    get: (target, key) => (key === 'now' ? () => now : Reflect.get(target, key)),
  });
  scope.performance.now = () => now - start;

  return {
    reset() {
      now = start;
      timers = [];
    },
    stop() {
      timers = [];
      channel.port1.close();
      channel.port2.close();
    },
  };
}

export function workerMain(makeHelpers, makeClock) {
  const { same, anyOrder, show } = makeHelpers();
  addEventListener('message', (event) => {
    const { code, tests, limits, seed, clockStart } = event.data;
    const port = event.ports[0];
    // Kept before the reader's code runs, so it cannot replace them by accident.
    const send = port.postMessage.bind(port);
    const now = performance.now.bind(performance);
    const clone = structuredClone;
    const clock = clockStart === undefined ? undefined : makeClock(self, clockStart);

    let a = seed >>> 0;
    Math.random = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    let lines = 0;
    let bytes = 0;
    let cut = false;
    for (const level of ['log', 'info', 'warn', 'error', 'debug']) {
      console[level] = (...args) => {
        if (cut) return;
        const text = args.map((v) => (typeof v === 'string' ? v.slice(0, 2000) : show(v))).join(' ');
        bytes += text.length;
        cut = ++lines > limits.logLines || bytes > limits.outputBytes;
        send(cut ? { type: 'cut' } : { type: 'log', level, text });
      };
    }

    // The names the tests call are collected by a second script, so the reader's file is loaded exactly as written.
    // Classic scripts share top level `const` and `let`, so it can see them.
    const names = [...new Set(tests.map((t) => t.call))].filter((n) => /^[A-Za-z_$][\w$]*$/.test(n));
    const collect = `self.__runbox = { ${names.map((n) => `${JSON.stringify(n)}: typeof ${n} === 'function' ? ${n} : undefined`).join(', ')} };`;
    const script = (text) => URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
    const url = script(code);
    const lineOf = (error) => {
      const at = String(error?.stack ?? '').split(`${url}:`)[1];
      return at ? Number.parseInt(at, 10) || 0 : 0;
    };
    const words = (error) => (error instanceof Error ? `${error.name}: ${error.message}` : `Thrown: ${show(error)}`);

    // A function the browser already had is not the reader's, even when a test calls that name.
    const before = names.map((n) => [n, self[n]]);
    // Not caught: a syntax error or a throw here reaches the frame with its line number.
    importScripts(url);
    importScripts(script(collect));
    const found = self.__runbox ?? {};
    for (const [name, native] of before) if (found[name] === native) found[name] = undefined;
    grade();

    async function grade() {
      for (let index = 0; index < tests.length; index += 1) {
        const test = tests[index];
        // What one test left waiting must not fire during the next.
        if (index) clock?.reset();
        send({ type: 'start', index });
        const result = { type: 'test', index, pass: false, expected: show(test.expected), actual: '', error: '', line: 0, ms: 0 };
        const fn = found[test.call];
        if (!fn) {
          result.error = `There is no function named ${test.call}.`;
        } else {
          const args = clone(test.args ?? []);
          const began = now();
          try {
            const returned = await fn(...args);
            result.ms = now() - began;
            const value = Number.isInteger(test.check) ? args[test.check] : returned;
            result.pass = test.anyOrder ? anyOrder(value, test.expected) : same(value, test.expected);
            result.actual = show(value);
          } catch (error) {
            result.ms = now() - began;
            result.error = words(error);
            result.line = lineOf(error);
          }
        }
        send(result);
      }
      send({ type: 'done' });
    }
  }, { once: true });
}
