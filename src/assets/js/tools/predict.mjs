export const TOPICS = [
  { id: 'event-loop', label: 'Event loop' },
  { id: 'closures', label: 'Closures' },
  { id: 'this', label: 'this' },
  { id: 'promises', label: 'Promises' },
];
export const LEVELS = ['junior', 'mid', 'staff'];
export const STORE_KEY = 'casebook-predict-v1';
export const WAIT_MS = 400;
export const LIMIT_MS = 2000;

const PRELUDE = `(() => {
  const post = self.postMessage.bind(self);
  const text = (v) => (typeof v === 'string' ? v : String(v));
  console.log = (...args) => post({ line: args.map(text).join(' ') });
  self.onerror = (message) => {
    post({ error: String(message) });
    return true;
  };
  post({ start: true });
})();
`;

// No 'use strict' here: a directive would make every snippet strict, and the this snippets rely on sloppy mode.
export function workerSource(code) {
  return `${PRELUDE}${code}\n`;
}

export function runSnippet(code, { wait = WAIT_MS, limit = LIMIT_MS } = {}) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(new Blob([workerSource(code)], { type: 'text/javascript' }));
    const worker = new Worker(url);
    const lines = [];
    let error = null;
    let started = false;
    let settle;
    const finish = (extra = {}) => {
      clearTimeout(settle);
      clearTimeout(kill);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({ lines, error, started, ...extra });
    };
    const kill = setTimeout(() => finish({ timedOut: true }), limit);
    worker.onmessage = ({ data }) => {
      if (data.start) {
        started = true;
        settle = setTimeout(finish, wait);
      } else if (typeof data.line === 'string') lines.push(data.line);
      else if (data.error) error = data.error;
    };
    worker.onerror = (e) => {
      e.preventDefault();
      error = e.message || 'the worker could not start';
      if (!started) finish();
    };
  });
}

export function score(real, answer) {
  const at = new Map(real.map((line, i) => [line, i]));
  const idx = answer.map((line) => (at.has(line) ? at.get(line) : -1));
  const best = new Array(idx.length).fill(1);
  const prev = new Array(idx.length).fill(-1);
  for (let i = 0; i < idx.length; i++) {
    if (idx[i] < 0) {
      best[i] = 0;
      continue;
    }
    for (let j = 0; j < i; j++) {
      if (idx[j] >= 0 && idx[j] < idx[i] && best[j] + 1 > best[i]) {
        best[i] = best[j] + 1;
        prev[i] = j;
      }
    }
  }
  const kept = new Set();
  let end = -1;
  for (let i = 0; i < idx.length; i++) if (best[i] > 0 && (end < 0 || best[i] > best[end])) end = i;
  for (let i = end; i >= 0; i = prev[i]) kept.add(i);
  const off = answer.map((_, i) => !kept.has(i));
  const unplaced = real.filter((line) => !answer.includes(line));
  return {
    right: unplaced.length === 0 && answer.length === real.length && answer.every((line, i) => line === real[i]),
    inOrder: kept.size,
    off,
    misplaced: answer.filter((_, i) => off[i]),
    unplaced,
  };
}

export function shuffle(lines, rand = Math.random) {
  if (lines.length < 2) return [...lines];
  for (let tries = 0; tries < 20; tries++) {
    const out = [...lines];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    if (out.some((line, i) => line !== lines[i])) return out;
  }
  return [...lines.slice(1), lines[0]];
}

export function queue(bank, topic) {
  if (topic !== 'mixed') return bank.filter((s) => s.topic === topic);
  const lists = TOPICS.map((t) => bank.filter((s) => s.topic === t.id));
  const out = [];
  for (let i = 0; out.length < bank.length && i < bank.length; i++) for (const list of lists) if (list[i]) out.push(list[i]);
  return out;
}

export function nextId(bank, topic, progress, current) {
  const list = queue(bank, topic);
  if (!list.length) return null;
  const from = list.findIndex((s) => s.id === current);
  const ring = [...list.slice(from + 1), ...list.slice(0, from + 1)];
  const pick = ring.find((s) => !(s.id in progress)) || ring.find((s) => progress[s.id] === false) || ring[0];
  return pick.id;
}

export function tally(bank, topic, progress) {
  const list = queue(bank, topic);
  const answered = list.filter((s) => s.id in progress);
  return { total: list.length, answered: answered.length, right: answered.filter((s) => progress[s.id]).length };
}

export function readProgress(text, bank) {
  const ids = new Set(bank.map((s) => s.id));
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return {};
  }
  const done = data && typeof data === 'object' && data.v === 1 && data.done && typeof data.done === 'object' ? data.done : {};
  return Object.fromEntries(Object.entries(done).filter(([id, ok]) => ids.has(id) && typeof ok === 'boolean'));
}

export function writeProgress(progress) {
  return JSON.stringify({ v: 1, done: progress });
}
