import { fakeClock, helpers, workerMain } from './worker.js';

export const DEFAULT_LIMITS = { timeMs: 2000, logLines: 200, outputBytes: 100_000 };

// The frame has no origin and no network. It only starts workers and stops them; reader code never runs in it.
const POLICY = "default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:";

function relay(source) {
  addEventListener('message', (hello) => {
    if (hello.source !== parent || !hello.ports[0]) return;
    const port = hello.ports[0];
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    const workers = new Map();
    // Started before it is needed, so a run does not wait for a worker to start.
    let spare = new Worker(url);
    port.onmessage = ({ data }) => {
      if (data.type === 'stop') {
        workers.get(data.id)?.terminate();
        workers.delete(data.id);
        return;
      }
      const worker = spare;
      spare = new Worker(url);
      workers.set(data.id, worker);
      const channel = new MessageChannel();
      channel.port1.onmessage = (event) => port.postMessage({ ...event.data, id: data.id });
      worker.onerror = (event) => {
        event.preventDefault();
        // The harness is `url`; any other blob is the reader's file, so its line number means something.
        const theirs = event.filename?.startsWith('blob:') && event.filename !== url;
        const message = (event.message || 'The code stopped the worker.').replace(/^Uncaught /, '');
        port.postMessage({ type: 'broken', id: data.id, message, line: theirs ? event.lineno : 0 });
      };
      worker.postMessage(data.run, [channel.port2]);
    };
    port.postMessage({ type: 'ready' });
  });
  parent.postMessage('runbox:loaded', '*');
}

export function frameDocument() {
  const source = `(${workerMain})(${helpers}, ${fakeClock});`;
  const script = `(${relay})(${JSON.stringify(source)});`.replace(/<(?=\/script|!--)/gi, '\\x3C');
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${POLICY}"><script>${script}</script>`;
}

// Browsers give up, silently, on copying a value nested too deeply between threads.
export const MAX_DEPTH = 500;

export function tooDeep(value) {
  const stack = [[value, 0]];
  const seen = new Set();
  while (stack.length) {
    const [v, depth] = stack.pop();
    if (typeof v !== 'object' || v === null || seen.has(v)) continue;
    if (depth > MAX_DEPTH) return true;
    seen.add(v);
    for (const child of v instanceof Map ? [...v].flat() : v instanceof Set ? v : ArrayBuffer.isView(v) ? [] : Object.values(v)) stack.push([child, depth + 1]);
  }
  return false;
}

// clock: true starts at the first instant of 2026 (UTC). A date or an ISO string starts there instead.
export function clockStartFor(clock) {
  if (!clock) return undefined;
  const start = clock === true ? Date.UTC(2026, 0, 1) : new Date(clock).getTime();
  if (Number.isNaN(start)) throw new TypeError(`Not a time the clock can start at: ${clock}`);
  return start;
}

export function createRunner({ limits = {}, seed = 1, clock = false } = {}) {
  const bounds = { ...DEFAULT_LIMITS, ...limits };
  const clockStart = clockStartFor(clock);
  const runs = new Map();
  let frame;
  let ready;
  let next = 0;
  let hello;
  let fail;
  let disposed = 0;

  function reset(reason) {
    removeEventListener('message', hello);
    frame?.remove();
    fail?.(new Error(reason));
    frame = ready = fail = undefined;
  }

  function open() {
    if (frame && !frame.isConnected) reset('The runner was removed from the page.');
    ready ??= new Promise((resolve, reject) => {
      fail = reject;
      frame = document.createElement('iframe');
      // allow-same-origin must never be added: it would hand this site's storage to the reader's code.
      frame.setAttribute('sandbox', 'allow-scripts');
      frame.setAttribute('aria-hidden', 'true');
      frame.tabIndex = -1;
      frame.style.display = 'none';
      const late = setTimeout(() => reset('The runner did not start.'), 10_000);
      hello = (event) => {
        if (event.source !== frame.contentWindow || event.data !== 'runbox:loaded') return;
        removeEventListener('message', hello);
        const channel = new MessageChannel();
        channel.port1.onmessage = ({ data }) => {
          if (data.type !== 'ready') return runs.get(data.id)?.hear(data);
          clearTimeout(late);
          fail = undefined;
          resolve(channel.port1);
        };
        frame.contentWindow.postMessage('runbox:port', '*', [channel.port2]);
      };
      addEventListener('message', hello);
      frame.srcdoc = frameDocument();
      document.body.append(frame);
    });
    return ready;
  }

  const stopped = (message) => ({ status: 'error', tests: [], logs: [], truncated: false, error: { message, line: 0 } });

  async function run({ code, tests, signal, onLog }) {
    if (tooDeep(tests)) return stopped(`Test data is nested more than ${MAX_DEPTH} levels deep. Pass long lists as arrays.`);
    const since = disposed;
    let port;
    try {
      port = await open();
    } catch (error) {
      return stopped(since === disposed ? error.message : 'Stopped.');
    }
    if (since !== disposed) return stopped('Stopped.');
    const id = ++next;
    return new Promise((resolve) => {
      const results = [];
      const logs = [];
      let truncated = false;
      let running = -1;
      const finish = (status, error) => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
        runs.delete(id);
        port.postMessage({ type: 'stop', id });
        resolve({ status, tests: results, logs, truncated, ...(error && { error }) });
      };
      const timer = setTimeout(() => {
        const where = running >= 0 ? ` during “${tests[running].name}”` : '';
        finish('timeout', { message: `Still running after ${bounds.timeMs} ms${where}, so it was stopped.`, line: 0 });
      }, bounds.timeMs);
      const abort = () => finish('error', { message: 'Stopped.', line: 0 });
      const hear = (data) => {
        if (data.type === 'log') {
          logs.push({ level: data.level, text: data.text });
          onLog?.(logs.at(-1));
        } else if (data.type === 'cut') truncated = true;
        else if (data.type === 'start') running = data.index;
        else if (data.type === 'test') {
          const { type, id: _, index, ...rest } = data;
          results.push({ name: tests[index].name, ...rest });
          running = -1;
        } else if (data.type === 'broken') finish('error', { message: data.message, line: data.line });
        else if (data.type === 'done') finish(results.every((r) => r.pass) ? 'passed' : 'failed');
      };
      runs.set(id, { hear, abort });
      if (signal?.aborted) return abort();
      signal?.addEventListener('abort', abort, { once: true });
      port.postMessage({ type: 'run', id, run: { code, tests, limits: bounds, seed, clockStart } });
    });
  }

  function dispose() {
    disposed += 1;
    for (const running of [...runs.values()]) running.abort();
    reset('Stopped.');
  }

  return { run, dispose };
}
