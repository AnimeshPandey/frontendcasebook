import { buildDocument } from './prepare.js';

const TEXT = 2000;
const text = (v) => (v === undefined || v === null ? '' : String(v).slice(0, TEXT));
const count = (v) => (Number.isFinite(v) ? v : 0);

const SHAPES = {
  ready: () => ({}),
  begun: () => ({}),
  started: () => ({}),
  stuck: (d) => ({ where: text(d.where) }),
  error: (d) => ({ message: text(d.message), file: text(d.file), line: count(d.line) }),
  log: (d) => ({ level: d.level === 'error' || d.level === 'warn' ? d.level : 'log', message: text(d.message) }),
  step: (d) => ({ index: count(d.index), label: text(d.label), clock: count(d.clock) }),
  still: () => ({}),
  focus: (d) => ({ text: text(d.text), x: count(d.x), y: count(d.y), w: count(d.w), h: count(d.h) }),
  said: (d) => ({ text: text(d.text) }),
  longest: (d) => ({ ms: count(d.ms) }),
  result: (d) => ({
    pass: d.pass === true,
    what: text(d.what),
    expected: text(d.expected),
    actual: text(d.actual),
    steps: Array.isArray(d.steps) ? d.steps.slice(0, 60).map(text) : [],
  }),
};

export function readMessage(event, frameWindow, token) {
  const { data } = event;
  if (!frameWindow || event.source !== frameWindow) return null;
  if (!data || typeof data !== 'object' || data.token !== token) return null;
  if (typeof data.type !== 'string' || !Object.hasOwn(SHAPES, data.type)) return null;
  return { type: data.type, ...SHAPES[data.type](data) };
}

export const randomToken = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join('');

export function openFrame(host, parts, { config = {}, title, onMessage, ...rest }) {
  const token = randomToken();
  const frame = document.createElement('iframe');
  // allow-same-origin must never be added here: it would hand the site's storage to the reader's code.
  frame.setAttribute('sandbox', 'allow-scripts allow-forms');
  frame.title = title;
  const listen = (event) => {
    const message = readMessage(event, frame.contentWindow, token);
    if (message) onMessage(message);
  };
  addEventListener('message', listen);
  frame.srcdoc = buildDocument(parts, { ...rest, config: { ...config, token, origin: location.origin } });
  host.append(frame);
  return {
    frame,
    go: () => frame.contentWindow?.postMessage({ token, type: 'go' }, '*'),
    send: (type, data) => frame.contentWindow?.postMessage({ ...data, token, type }, '*'),
    close() {
      removeEventListener('message', listen);
      frame.remove();
    },
  };
}

const RUNTIME = ['frame.js', 'clock.js', '../../vendor/accessible-name.js', 'tester.js', 'net.js', 'dark.js'];
const fetchText = async (file) => {
  const res = await fetch(new URL(file, import.meta.url));
  if (!res.ok) throw new Error(`${file}: ${res.status}`);
  return res.text();
};
let runtime;
let agent;
export function loadRuntime({ agent: wanted = false } = {}) {
  runtime ??= Promise.all(RUNTIME.map(fetchText)).then(([frame, clock, names, tester, net, dark]) => ({ preview: frame, dark: [frame, names, dark].join('\n'), test: [frame, clock, names, tester].join('\n'), net }));
  runtime.catch(() => { runtime = null; });
  if (!wanted) return runtime;
  agent ??= Promise.all([fetchText('agent.js'), fetchText('agent-tape.js')]);
  agent.catch(() => { agent = null; });
  return Promise.all([runtime, agent]).then(([code, [adapter, player]]) => ({ ...code, agent: { adapter, player } }));
}

const PATIENCE = 10_000;
export function runTest(host, parts, options, again = false) {
  const { code, tape, tests, test } = options;
  return new Promise((resolve) => {
    const problems = [];
    let timer;
    let heard = false;
    let started = false;
    let last;
    const finish = (outcome) => {
      clearTimeout(timer);
      opened.close();
      resolve({ id: test.id, problems, ...outcome });
    };
    const opened = openFrame(host, parts, {
      title: 'Tests', runtime: code.test, net: code.net, agent: code.agent, tape, tests, config: { test: test.id, reduced: Boolean(test.reduced), variant: test.variant },
      onMessage(message) {
        heard = true;
        if (message.type === 'started') started = true;
        if (message.type === 'step') last = message.label;
        if (message.type === 'error') problems.push(message);
        if (message.type === 'stuck') finish({ pass: false, stuck: message.where });
        if (message.type === 'result') finish(message);
      },
    });
    // The same size wherever tests run, unless a test asks for a phone.
    Object.assign(opened.frame.style, { width: `${test.width ?? 800}px`, height: '600px' });
    timer = setTimeout(() => {
      // A browser can stall a new frame before it loads, so build it once more.
      if (!heard && !again) {
        opened.close();
        return resolve(runTest(host, parts, options, true));
      }
      const actual = !heard ? 'nothing, not even the page loading'
        : !started ? 'nothing: the page loaded, and the test never started'
        : last ? `nothing after “${last}”` : 'nothing, before its first step';
      finish({ pass: false, what: 'The test never finished', expected: 'an answer within 10 seconds', actual, steps: [] });
    }, PATIENCE);
  });
}
