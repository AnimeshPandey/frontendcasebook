export const KEY = 'casebook-challenges-v1';
const MAX_SAVED = 100 * 1024;
const MAX_RUNS = 50;

const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const isRun = (r) => isObject(r) && Number.isFinite(r.at) && Number.isInteger(r.stage) && Array.isArray(r.passed) && isObject(r.files);
const between = (v, low, high) => (Number.isInteger(v) ? Math.min(high, Math.max(low, v)) : low);

function clean(saved, { names, stages }) {
  const s = isObject(saved) ? saved : {};
  const opened = between(s.opened, 1, stages);
  return {
    files: Object.fromEntries(names.filter((n) => typeof s.files?.[n] === 'string').map((n) => [n, s.files[n]])),
    opened,
    view: between(s.view, 1, opened),
    mode: s.mode === 'blocks' || s.mode === 'type' ? s.mode : null,
    order: isObject(s.order) ? s.order : {},
    passed: Array.isArray(s.passed) ? s.passed : [],
    hints: isObject(s.hints) ? s.hints : {},
    runs: Array.isArray(s.runs) ? s.runs.filter(isRun) : [],
    // Comes back paused: a tab that crashed should not eat the clock.
    interview: Number.isFinite(s.interview?.used) ? { used: s.interview.used, since: null, done: s.interview.done === true } : null,
    running: s.running === true,
  };
}

export function createStore(slug, shape, storage) {
  const readAll = () => {
    try {
      const all = JSON.parse((storage ?? localStorage).getItem(KEY));
      return isObject(all) ? all : {};
    } catch {
      return {};
    }
  };
  const state = clean(readAll()[slug], shape);
  return {
    state,
    save() {
      state.runs = state.runs.slice(-MAX_RUNS);
      const size = () => JSON.stringify(state).length;
      while (size() > MAX_SAVED && state.runs.length) state.runs.shift();
      if (size() > MAX_SAVED) return 'big';
      try {
        (storage ?? localStorage).setItem(KEY, JSON.stringify({ ...readAll(), [slug]: state }));
        return 'saved';
      } catch {
        return 'blocked';
      }
    },
    reset() {
      Object.assign(state, clean(null, shape));
    },
  };
}
