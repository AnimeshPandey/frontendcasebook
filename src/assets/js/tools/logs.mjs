export const LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'other'];

const ALIAS = {
  fatal: 'fatal', panic: 'fatal', emerg: 'fatal', alert: 'fatal', crit: 'fatal', critical: 'fatal',
  error: 'error', err: 'error', severe: 'error',
  warn: 'warn', warning: 'warn',
  info: 'info', information: 'info', notice: 'info', log: 'info',
  debug: 'debug', verbose: 'debug', trace: 'trace',
};
const PINO = { 10: 'trace', 20: 'debug', 30: 'info', 40: 'warn', 50: 'error', 60: 'fatal' };
const TIME = /^\[?(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?)\]?\s*/;
const WORD = /^\[?(fatal|panic|crit(?:ical)?|error|err|severe|warn(?:ing)?|info|notice|debug|verbose|trace)\]?:?(?:\s+|$)/i;
const CONTINUES = /^(?:\s|at |Caused by|\.\.\. \d+ more)/;
const STEPS = [1, 5, 10, 30, 60, 300, 600, 900, 1800, 3600, 10800, 21600, 43200, 86400, 604800].map((s) => s * 1000);

export function level(v) {
  if (typeof v === 'number') return PINO[v] || null;
  return v == null ? null : ALIAS[String(v).toLowerCase()] || null;
}

function time(v) {
  if (typeof v === 'number') return v < 1e11 ? v * 1000 : v;
  if (typeof v !== 'string') return null;
  // Times with no zone are read as UTC, the zone the page shows.
  const bare = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:[.,]\d+)?)?$/.test(v);
  const t = Date.parse(bare ? `${v.replace(' ', 'T').replace(',', '.')}Z` : v);
  return Number.isNaN(t) ? null : t;
}

const pick = (o, keys) => {
  for (const k of keys) {
    const v = k.split('.').reduce((x, p) => (x == null ? x : x[p]), o);
    if (v != null && v !== '') return v;
  }
  return null;
};

function fromJson(o) {
  let message = pick(o, ['msg', 'message', 'text', 'error.message', 'err.message', 'event']);
  if (message == null) message = JSON.stringify(o);
  else if (typeof message !== 'string') message = JSON.stringify(message);
  const stack = pick(o, ['stack', 'err.stack', 'error.stack']);
  return {
    time: time(pick(o, ['time', 'timestamp', '@timestamp', 'ts', 'date', 'datetime'])),
    level: level(pick(o, ['level', 'severity', 'lvl', 'levelname', 'log.level', 'type'])),
    message: typeof stack === 'string' && !message.includes('\n') ? `${message}\n${stack}` : message,
  };
}

export function parseLine(line) {
  if (line[0] === '{') {
    try {
      const o = JSON.parse(line);
      if (o && typeof o === 'object') return fromJson(o);
    } catch {}
  }
  let rest = line;
  let t = null;
  let lv = null;
  const m = TIME.exec(rest);
  if (m) {
    t = time(m[1]);
    rest = rest.slice(m[0].length);
  }
  const w = WORD.exec(rest);
  if (w) {
    lv = level(w[1]);
    rest = rest.slice(w[0].length);
  }
  return { time: t, level: lv, message: rest };
}

export function fingerprint(message) {
  return message
    .split('\n', 1)[0]
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s'"`)<>]+/gi, '<url>')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<id>')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '<email>')
    .replace(/\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{8,}\b/gi, '<hex>')
    .replace(/\d+(?:\.\d+)?/g, '<n>')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
}

export function createLog({ signatures = [], maxGroups = 5000, maxSamples = 20 } = {}) {
  const groups = new Map();
  const levels = {};
  let lines = 0;
  let entries = 0;
  let untimed = 0;
  let overflow = 0;
  let sample = null;
  let res = 1000;
  let keys = 0;
  let min = Infinity;
  let max = -Infinity;

  function coarsen() {
    res = res === 1000 ? 60000 : res * 60;
    keys = 0;
    for (const g of groups.values()) {
      const next = new Map();
      for (const [k, c] of g.times) {
        const nk = Math.floor(k / res) * res;
        next.set(nk, (next.get(nk) || 0) + c);
      }
      g.times = next;
      keys += next.size;
    }
  }

  function add(line) {
    lines++;
    if (!line.trim()) return;
    if (sample && CONTINUES.test(line)) {
      if (sample.extra < 40) {
        sample.text += `\n${line.slice(0, 500)}`;
        sample.extra++;
      }
      return;
    }
    if (!sample && CONTINUES.test(line) && entries) return;
    const e = parseLine(line);
    entries++;
    const lv = e.level || 'other';
    levels[lv] = (levels[lv] || 0) + 1;
    const sig = signatures.find((s) => e.message.includes(s.match));
    const fp = fingerprint(e.message);
    let key = `${lv}\u0000${sig ? sig.slug : ''}\u0000${fp}`;
    let g = groups.get(key);
    if (!g) {
      if (groups.size >= maxGroups) {
        overflow++;
        key = `${lv}\u0000\u0000overflow`;
        g = groups.get(key);
      }
      if (!g) {
        const over = key.endsWith('\u0000overflow');
        g = { level: lv, fp: over ? null : fp, slug: over || !sig ? null : sig.slug, count: 0, first: null, last: null, samples: [], times: new Map() };
        groups.set(key, g);
      }
    }
    g.count++;
    if (e.time == null) untimed++;
    else {
      if (g.first == null || e.time < g.first) g.first = e.time;
      if (g.last == null || e.time > g.last) g.last = e.time;
      if (e.time < min) min = e.time;
      if (e.time > max) max = e.time;
      let k = Math.floor(e.time / res) * res;
      if (!g.times.has(k) && ++keys > 200000) {
        coarsen();
        k = Math.floor(e.time / res) * res;
        if (!g.times.has(k)) keys++;
      }
      g.times.set(k, (g.times.get(k) || 0) + 1);
    }
    sample = null;
    if (g.samples.length < maxSamples) {
      sample = { line: lines, text: e.message.slice(0, 4000), extra: 0 };
      g.samples.push(sample);
    }
  }

  function result() {
    const timed = min <= max;
    let step = 0;
    let start = 0;
    let count = 0;
    if (timed) {
      step = STEPS.find((s) => s >= res && (max - min) / s < 60) || STEPS[STEPS.length - 1];
      start = Math.floor(min / step) * step;
      count = Math.floor((max - start) / step) + 1;
    }
    const bins = Array.from({ length: count }, () => ({}));
    const list = [...groups.values()].map((g) => {
      const buckets = new Map();
      for (const [k, c] of g.times) {
        const i = Math.floor((k - start) / step);
        buckets.set(i, (buckets.get(i) || 0) + c);
        bins[i][g.level] = (bins[i][g.level] || 0) + c;
      }
      return {
        level: g.level,
        fp: g.fp,
        slug: g.slug,
        count: g.count,
        first: g.first,
        last: g.last,
        samples: g.samples.map(({ line, text }) => ({ line, text })),
        buckets: [...buckets].sort((a, b) => a[0] - b[0]),
      };
    });
    list.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || b.count - a.count);
    return { lines, entries, untimed, overflow, levels, groups: list, timeline: { start, step, bins } };
  }

  return { add, result };
}

export async function readLogs({ data, gzip, signatures }, progress = () => {}) {
  const log = createLog({ signatures });
  if (typeof data === 'string') {
    const lines = data.split(/\r?\n/);
    if (lines[lines.length - 1] === '') lines.pop();
    for (const line of lines) log.add(line);
    return log.result();
  }
  let stream = data.stream();
  if (gzip) stream = stream.pipeThrough(new DecompressionStream('gzip'));
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let read = 0;
  let told = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (!read && value.subarray(0, 8000).includes(0)) throw new Error('it looks like a binary file, not text.');
    read += value.byteLength;
    buf += decoder.decode(value, { stream: true });
    let start = 0;
    for (let i; (i = buf.indexOf('\n', start)) !== -1; start = i + 1) {
      log.add(buf.charCodeAt(i - 1) === 13 ? buf.slice(start, i - 1) : buf.slice(start, i));
    }
    buf = buf.slice(start);
    // A file with no line breaks would otherwise grow one string without limit.
    if (buf.length > 1e6) {
      log.add(buf.slice(0, 1e6));
      buf = '';
    }
    if (read - told > 4e6) {
      told = read;
      progress({ read, total: gzip ? null : data.size });
    }
  }
  buf += decoder.decode();
  if (buf) log.add(buf);
  return log.result();
}
