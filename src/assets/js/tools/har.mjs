const SECRET_HEADER = /^(authorization|proxy-authorization|cookie|set-cookie|x-api-key|api-key|x-auth-token|x-csrf-token|x-xsrf-token|x-amz-security-token)$|token|secret|session|password|signature/i;
const SECRET_KEY = /(^|[_.-])(key|apikey|api[_-]?key|token|access[_-]?token|id[_-]?token|refresh[_-]?token|auth|code|secret|client[_-]?secret|password|passwd|pwd|pass|signature|sig|session|sid|jwt|otp)$/i;
const URL_KEY = /(^|[_.-])(key|apikey|api[_-]?key|access[_-]?token|token|client[_-]?secret|secret|signature|sig)$/i;
const JWT = /eyJ[\w-]{5,}\.eyJ[\w-]{5,}\.[\w-]{5,}/g;
const PAIR = /([?&;](?:[\w.-]*[_.-])?(?:key|apikey|api_key|token|access_token|secret|client_secret|signature|sig|password)=)[^&\s"'`#<>]+/gi;
const STATIC = /\.(?:m?js|css|woff2?|ttf|otf|png|jpe?g|gif|webp|avif|svg|ico)$/i;
const HASHED = /[.-][0-9a-f]{6,}\.|[.-][A-Za-z0-9_-]{8}\.(?:m?js|css)$/;
const TEXT_TYPE = /^(?:text\/|application\/(?:json|javascript|x-javascript|ecmascript|xml|manifest\+json)|image\/svg)/i;
export const R = '[redacted]';
export const TEXT = {
  sensitive: ['Requests that carry cookies or credentials', 'Cookie, Set-Cookie and Authorization headers hold sessions. Anyone with this file can use them until they expire, so strip them before you share it.'],
  'url-key': ['Keys and tokens in request URLs', 'Anything the browser sends can be read in DevTools by whoever uses the page, and URLs also end up in server logs, history and Referer headers.'],
  'chunk-404': ['JavaScript files that returned 404', 'Often a lazy-loaded chunk from an older build that a deploy deleted while a tab still pointed at it.'],
  failed: ['Other failed requests', 'Responses with a 4xx or 5xx status.'],
  cache: ['Hashed files without a long cache lifetime', 'A file whose name changes with its content can be cached for a year. Without that, repeat visits fetch or revalidate it again.'],
  validators: ['Static files with no cache lifetime and no validator', 'With no max-age, ETag or Last-Modified, the browser cannot ask whether its copy is still good, so it downloads the file again.'],
  uncompressed: ['Text sent without compression', 'Text over 1.4 KB with no Content-Encoding. gzip or Brotli usually shrink text to a fraction of its size. Dev servers often skip compression, so check a production HAR.'],
  'big-js': ['JavaScript files over 200 KB transferred', 'Bigger than the whole-page budget the bundle budgets case uses. Every byte is downloaded, parsed and compiled before it runs.'],
  'third-party-js': ['Scripts from other origins', 'Each runs with your page\'s full access and competes with your code for the main thread.'],
  preflight: ['CORS preflights', 'An OPTIONS request sent before the real one: an extra round trip whenever the browser has no cached answer.'],
  duplicate: ['The same request sent more than once', 'The same method and URL requested again in this capture. Sometimes deliberate; often two components fetching the same data.'],
  slow: ['Slow server responses', 'More than 600 ms between sending the request and the first byte back, the threshold Lighthouse\'s server response time audit uses.'],
};

export const ORDER = ['sensitive', 'url-key', 'chunk-404', 'failed', 'cache', 'validators', 'uncompressed', 'big-js', 'third-party-js', 'preflight', 'duplicate', 'slow'];

const header = (list, name) => list.find((h) => h.name.toLowerCase() === name)?.value ?? null;
const pathOf = (url) => {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
};
const originOf = (url) => {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
};
const transfer = (e) => {
  const r = e.response;
  if (r._transferSize > 0) return r._transferSize;
  if (r.bodySize >= 0) return r.bodySize + Math.max(0, r.headersSize);
  return Math.max(0, r.content?.size ?? 0);
};
const maxAge = (cc) => {
  const m = /max-age=(\d+)/i.exec(cc || '');
  return m ? Number(m[1]) : null;
};

export function readHar(json) {
  if (!json || typeof json !== 'object' || !json.log || !Array.isArray(json.log.entries)) {
    if (json && json.lighthouseVersion) throw new Error('This is a Lighthouse report. Open it in the Lighthouse explainer instead.');
    throw new Error('This is not a HAR file: it has no log.entries.');
  }
  if (!json.log.entries.length) throw new Error('This HAR has no requests in it. Open the Network panel before you load the page, then export.');
  return json.log;
}

export function explainHar(json) {
  const log = readHar(json);
  const entries = log.entries;
  const first = entries.find((e) => /html/i.test(e.response?.content?.mimeType || '')) || entries[0];
  const site = first ? originOf(first.request.url) : null;
  const found = {};
  const add = (id, e, note) => {
    const f = (found[id] ||= { id, count: 0, examples: [] });
    f.count++;
    if (f.examples.length < 50) f.examples.push({ method: e.request.method, url: e.request.url, status: e.response.status, size: transfer(e), note });
  };
  const seen = new Map();
  let bytes = 0;
  const origins = new Set();
  let start = Infinity;
  let end = -Infinity;
  for (const e of entries) {
    const { request: q, response: r } = e;
    const path = pathOf(q.url);
    const type = r.content?.mimeType || '';
    const size = transfer(e);
    bytes += size;
    origins.add(originOf(q.url));
    const t = Date.parse(e.startedDateTime);
    if (!Number.isNaN(t)) {
      start = Math.min(start, t);
      end = Math.max(end, t + (e.time || 0));
    }
    const key = `${q.method} ${q.url}`;
    seen.set(key, (seen.get(key) || 0) + 1);
    if (seen.get(key) === 2) add('duplicate', e);

    const secrets = [];
    for (const h of q.headers || []) if (SECRET_HEADER.test(h.name)) secrets.push(h.name);
    for (const h of r.headers || []) if (/^set-cookie$/i.test(h.name)) secrets.push('Set-Cookie');
    if (secrets.length) add('sensitive', e, [...new Set(secrets)].join(', '));
    const keys = (q.queryString || []).filter((p) => URL_KEY.test(p.name)).map((p) => p.name);
    if (keys.length) add('url-key', e, keys.join(', '));

    if (q.method === 'OPTIONS' && header(q.headers || [], 'access-control-request-method')) add('preflight', e);
    if (r.status === 404 && /\.m?js$/i.test(path)) add('chunk-404', e);
    else if (r.status >= 400) add('failed', e, `${r.status}`);
    if (r.status >= 200 && r.status < 300 && STATIC.test(path)) {
      const cc = header(r.headers || [], 'cache-control');
      const age = maxAge(cc);
      if (HASHED.test(path) && !(age >= 2592000)) add('cache', e, cc ? `Cache-Control: ${cc}` : 'No Cache-Control');
      if (!header(r.headers || [], 'etag') && !header(r.headers || [], 'last-modified') && !(age > 0)) add('validators', e);
    }
    const enc = header(r.headers || [], 'content-encoding');
    if (r.status === 200 && TEXT_TYPE.test(type) && (r.content?.size ?? 0) > 1400 && (!enc || enc === 'identity')) add('uncompressed', e, `${type.split(';')[0]}`);
    if (r.status < 400 && (/javascript|ecmascript/i.test(type) || /\.m?js$/i.test(path))) {
      if (size > 200 * 1024) add('big-js', e);
      if (site && originOf(q.url) !== site) add('third-party-js', e, originOf(q.url));
    }
    if ((e.timings?.wait ?? 0) > 600) add('slow', e, `${Math.round(e.timings.wait)} ms waiting`);
  }
  return {
    creator: log.creator ? `${log.creator.name} ${log.creator.version || ''}`.trim() : null,
    site,
    requests: entries.length,
    bytes,
    origins: origins.size,
    span: start <= end ? end - start : null,
    findings: ORDER.filter((id) => found[id]).map((id) => found[id]),
  };
}

const QUOTED = /(\b(?:password|passwd|secret|client_secret|token|access_token|refresh_token|api_?key)["']?\s*[:=]\s*["'])[^"'\n]{1,500}(["'])/gi;
const scrub = (s, n) =>
  s
    .replace(JWT, () => (n.jwt++, R))
    .replace(PAIR, (_, k) => (n.body++, k + R))
    .replace(QUOTED, (_, k, q) => (n.body++, k + R + q));

function redactUrl(url, n) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return url.replace(JWT, () => (n.jwt++, R));
  }
  for (const k of [...u.searchParams.keys()]) {
    if (SECRET_KEY.test(k) || JWT.test(u.searchParams.get(k))) {
      u.searchParams.set(k, R);
      n.query++;
    }
    JWT.lastIndex = 0;
  }
  if (u.username || u.password) {
    u.username = '';
    u.password = '';
    n.query++;
  }
  return u.href.replace(JWT, () => (n.jwt++, R));
}

function redactJson(v, n) {
  if (Array.isArray(v)) return v.map((x) => redactJson(x, n));
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, x] of Object.entries(v)) {
      if (SECRET_KEY.test(k) && x != null && typeof x !== 'object') {
        out[k] = R;
        n.body++;
      } else out[k] = redactJson(x, n);
    }
    return out;
  }
  if (typeof v === 'string') return scrub(v, n);
  return v;
}

function redactText(text, mime, n) {
  if (typeof text !== 'string') return text;
  if (/json/i.test(mime || '') || /^\s*[[{]/.test(text)) {
    try {
      return JSON.stringify(redactJson(JSON.parse(text), n));
    } catch {}
  }
  if (/x-www-form-urlencoded/i.test(mime || '')) {
    const p = new URLSearchParams(text);
    for (const k of [...p.keys()]) {
      if (SECRET_KEY.test(k)) {
        p.set(k, R);
        n.body++;
      }
    }
    text = p.toString();
  }
  return scrub(text, n);
}

const redactPairs = (list, test, n, kind) =>
  (list || []).map((h) => {
    if (test(h.name)) {
      n[kind]++;
      return { ...h, value: R };
    }
    if (typeof h.value !== 'string') return h;
    if (/^(location|referer|content-location)$/i.test(h.name)) return { ...h, value: redactUrl(h.value, n) };
    return { ...h, value: scrub(h.value, n) };
  });

export function stripHar(json, { dropResponseBodies = true, dropRequestBodies = false } = {}) {
  readHar(json);
  const n = { header: 0, cookie: 0, query: 0, body: 0, jwt: 0, responseBodies: 0, requestBodies: 0 };
  const cookies = (list) => (list || []).map((c) => (n.cookie++, { ...c, value: R }));
  const log = { ...json.log };
  log.entries = json.log.entries.map((e) => {
    const q = { ...e.request };
    const r = { ...e.response };
    q.url = redactUrl(q.url, n);
    q.headers = redactPairs(q.headers, (k) => SECRET_HEADER.test(k), n, 'header');
    q.queryString = redactPairs(q.queryString, (k) => SECRET_KEY.test(k), n, 'query');
    q.cookies = cookies(q.cookies);
    if (q.postData) {
      if (dropRequestBodies) {
        q.postData = { mimeType: q.postData.mimeType, text: '' };
        n.requestBodies++;
      } else {
        q.postData = { ...q.postData, text: redactText(q.postData.text, q.postData.mimeType, n) };
        if (q.postData.params) q.postData.params = redactPairs(q.postData.params, (k) => SECRET_KEY.test(k), n, 'body');
      }
    }
    r.headers = redactPairs(r.headers, (k) => SECRET_HEADER.test(k), n, 'header');
    r.cookies = cookies(r.cookies);
    if (r.redirectURL) r.redirectURL = redactUrl(r.redirectURL, n);
    if (r.content) {
      r.content = { ...r.content };
      if (dropResponseBodies) {
        if (r.content.text != null) n.responseBodies++;
        delete r.content.text;
        delete r.content.encoding;
      } else if (r.content.encoding !== 'base64') r.content.text = redactText(r.content.text, r.content.mimeType, n);
    }
    const out = { ...e, request: q, response: r };
    if (out._initiator) out._initiator = redactJson(out._initiator, n);
    return out;
  });
  if (log.pages) log.pages = log.pages.map((p) => ({ ...p, title: typeof p.title === 'string' ? redactUrl(p.title, n) : p.title }));
  return { har: { ...json, log }, counts: n };
}
