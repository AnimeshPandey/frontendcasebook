const rules = (list) => (Array.isArray(list?.[0]) ? [{ events: list }] : list ?? []);
const lost = () => Object.assign(new Error('The connection was lost.'), { name: 'ConnectionLost' });
const nowhere = (runId) => () => new Error(`There is no run called "${runId}" to reconnect to.`);

function fits(when, value) {
  if (when === undefined) return true;
  if (typeof when === 'function') return Boolean(when(value));
  const text = JSON.stringify(value) ?? '';
  return when instanceof RegExp ? when.test(text) : text.toLowerCase().includes(String(when).toLowerCase());
}

const numbered = new WeakMap();
function numbers(rule) {
  if (!numbered.has(rule)) {
    let seq = 0;
    numbered.set(rule, rule.events.map(([, e]) => (seq = (typeof e === 'object' && e.seq) || seq + 1)));
  }
  return numbered.get(rule);
}

function plan(run, index, zero) {
  const { rule } = run;
  const seqs = numbers(rule);
  const drops = [rule.drop ?? []].flat();
  const out = [];
  for (let i = index; i < rule.events.length; i++) {
    out.push([rule.events[i][0] - zero, { index: i }]);
    if (drops.includes(seqs[i]) && !run.dropped.has(seqs[i]) && i + 1 < rule.events.length) {
      out.push([rule.events[i + 1][0] - zero, { fail: lost, mark: seqs[i] }]);
      break;
    }
  }
  return out;
}

export function createAgent(book = {}, { variant = () => book.variant, log = [], now = Date.now } = {}) {
  const current = typeof variant === 'function' ? variant : () => variant;
  const runs = new Map();
  const replies = new Map();
  let open = [];

  const pick = (list, value) => rules(list).find((r) => (!r.variant || r.variant === current()) && fits(r.when, value));

  const refusal = (body, message) => ({
    events: [
      [0, { type: 'RUN_STARTED', threadId: open[0]?.threadId ?? 'casebook', runId: `refused-${log.length}`, protocolVersion: '1.0' }],
      [0, { type: 'RUN_ERROR', message: message ?? `Nothing on the tape answers ${JSON.stringify(body)}.` }],
    ],
  });

  function note(kind, body) {
    const entry = { kind, body: structuredClone(body), at: performance.now(), aborted: false, last: 0, failed: null };
    log.push(entry);
    return entry;
  }

  const newRun = (rule, input) => ({ rule, input, started: now(), cache: [], dropped: new Set() });

  function deliver(run, index) {
    const [, made] = run.rule.events[index];
    run.cache[index] ??= structuredClone(typeof made === 'function' ? made({ input: run.input, now: now(), started: run.started }) : made);
    const event = structuredClone({ ...run.cache[index], seq: numbers(run.rule)[index] });
    if (event.type === 'RUN_STARTED') runs.set(event.runId, run);
    if (event.type === 'RUN_FINISHED') open = event.outcome?.type === 'interrupt' ? (event.outcome.interrupts ?? []).map((i) => ({ ...i, threadId: event.threadId })) : [];
    return event;
  }

  function play(entry, run, steps, signal) {
    const begun = performance.now();
    const queue = [];
    const waiting = [];
    let step = 0;
    let timer = 0;
    let over = null;

    const flush = () => {
      while (waiting.length && (queue.length || over)) {
        const { resolve, reject } = waiting.shift();
        if (queue.length) resolve({ value: queue.shift(), done: false });
        else if (over.error) reject(over.error);
        else resolve({ value: undefined, done: true });
      }
    };
    const finish = (outcome) => {
      over ??= outcome;
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      flush();
    };
    function abort() {
      entry.aborted = true;
      queue.length = 0;
      finish({ error: signal.reason ?? new DOMException('The run was stopped.', 'AbortError') });
    }
    const next = () => {
      if (step >= steps.length) return finish({ done: true });
      const [at, what] = steps[step++];
      timer = setTimeout(() => {
        if (what.fail) {
          entry.failed = performance.now();
          if (what.mark) run.dropped.add(what.mark);
          return finish({ error: what.fail() });
        }
        const event = deliver(run, what.index);
        entry.last = event.seq;
        queue.push(event);
        flush();
        next();
      }, Math.max(0, begun + at - performance.now()));
    };

    if (signal?.aborted) abort();
    else {
      signal?.addEventListener('abort', abort, { once: true });
      next();
    }
    return {
      [Symbol.asyncIterator]() { return this; },
      next: () => new Promise((resolve, reject) => { waiting.push({ resolve, reject }); flush(); }),
      return() {
        queue.length = 0;
        finish({ done: true });
        return Promise.resolve({ value: undefined, done: true });
      },
    };
  }

  function start(input, { signal } = {}) {
    const entry = note('start', input);
    const run = newRun(pick(book.start, input) ?? refusal(input), input);
    return play(entry, run, plan(run, 0, 0), signal);
  }

  function reconnect({ runId, after = 0 } = {}, { signal } = {}) {
    const entry = note('reconnect', { runId, after });
    const run = runs.get(runId);
    if (!run) return play(entry, null, [[0, { fail: nowhere(runId) }]], signal);
    const { back = 0, fail = false, after: latency = fail ? 200 : 100 } = run.rule.reconnect ?? {};
    if (fail) return play(entry, run, [[latency, { fail: lost }]], signal);
    const seqs = numbers(run.rule);
    const first = seqs.findIndex((s) => s > Number(after));
    const index = Math.max(0, (first < 0 ? seqs.length : first) - back);
    return play(entry, run, plan(run, index, (run.rule.events[index]?.[0] ?? 0) - latency), signal);
  }

  function check(answers) {
    if (!Array.isArray(answers)) return 'resume takes a list of answers.';
    const ids = answers.map((a) => a?.interruptId);
    const stranger = ids.find((id) => !open.some((i) => i.id === id));
    if (stranger !== undefined) return `Nothing called "${stranger}" is waiting for an answer.`;
    const missing = open.filter((i) => !ids.includes(i.id)).map((i) => i.id);
    if (missing.length) return `One resume must answer every open interrupt. Missing: ${missing.join(', ')}.`;
    const late = open.find((i) => i.expiresAt && now() > Date.parse(i.expiresAt));
    return late ? `The interrupt "${late.id}" expired at ${late.expiresAt}.` : null;
  }

  function resume(answers, { signal } = {}) {
    const entry = note('resume', answers);
    const key = JSON.stringify([...(Array.isArray(answers) ? answers : [answers])].sort((a, b) => String(a?.interruptId).localeCompare(String(b?.interruptId))));
    let run = replies.get(key);
    if (!run) {
      const refused = check(answers);
      run = newRun(refused ? refusal(answers, refused) : pick(book.resume, answers) ?? refusal(answers), answers);
      if (!refused) {
        open = [];
        replies.set(key, run);
      }
    }
    return play(entry, run, plan(run, 0, 0), signal);
  }

  function send(action, { signal } = {}) {
    const entry = note('send', action);
    const run = newRun(pick(book.send, action) ?? refusal(action), action);
    return play(entry, run, plan(run, 0, 0), signal);
  }

  return { start, reconnect, resume, send };
}
