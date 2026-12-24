import tape from 'casebook-tape';

const rules = (tape.net ?? []).map((rule) => ({ ...rule, left: rule.times ?? Infinity }));
const log = (window.__casebookRequests ??= []);
const decoded = (path) => { try { return decodeURIComponent(path); } catch { return path; } };

function call(method, path, body, { signal, key } = {}) {
  const entry = { method, path: decoded(String(path)), body: structuredClone(body), key, aborted: false };
  const asked = `${method} ${entry.path}`;
  log.push(entry);
  return new Promise((resolve, reject) => {
    let timer;
    const cancel = () => {
      clearTimeout(timer);
      entry.aborted = true;
      reject(signal.reason ?? new DOMException('The request was cancelled.', 'AbortError'));
    };
    if (signal?.aborted) return cancel();
    const rule = rules.find((r) => r.left > 0 && (typeof r.when === 'function' ? r.when(entry) : r.when === asked));
    if (rule) rule.left -= 1;
    const { after = 0, status = 200, body: reply = null } = rule ?? { status: 404, body: `Nothing answers ${asked}` };
    timer = setTimeout(() => {
      signal?.removeEventListener('abort', cancel);
      const value = structuredClone(typeof reply === 'function' ? reply(entry) : reply);
      if (status >= 400) reject(Object.assign(new Error(`${status} for ${asked}`), { status, body: value }));
      else resolve(value);
    }, after);
    signal?.addEventListener('abort', cancel, { once: true });
  });
}

export const get = (path, options) => call('GET', path, undefined, options);
export const post = (path, body, options) => call('POST', path, body, options);
