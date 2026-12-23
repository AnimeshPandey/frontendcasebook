const CSP3 = 'https://w3c.github.io/webappsec-csp/';
const WEBDEV = 'https://web.dev/articles/strict-csp';
const MDN = 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/';
const HSTS = 'https://www.rfc-editor.org/rfc/rfc6797';
const COOKIES = 'https://httpwg.org/http-extensions/draft-ietf-httpbis-rfc6265bis.html';
const FETCH = 'https://fetch.spec.whatwg.org/';
const HTML = 'https://html.spec.whatwg.org/';
const RP = 'https://w3c.github.io/webappsec-referrer-policy/';
const PP = 'https://w3c.github.io/webappsec-permissions-policy/';
const SF = 'https://www.rfc-editor.org/rfc/rfc9651';
const FIREFOX_CSP = 'https://github.com/mozilla-firefox/firefox/blob/main/dom/locales/en-US/dom/csp.ftl';

const src = (label, url) => ({ label, url });
export const SOURCES = {
  csp: src('CSP Level 3', `${CSP3}#csp-header`),
  multiple: src('CSP Level 3: the effect of multiple policies', `${CSP3}#multiple-policies`),
  inline: src('CSP Level 3: does a source list allow all inline behavior', `${CSP3}#allow-all-inline`),
  strictDynamic: src('CSP Level 3: strict-dynamic', `${CSP3}#strict-dynamic-usage`),
  fallback: src('CSP Level 3: directive fallback list', `${CSP3}#directive-fallback-list`),
  star: src('CSP Level 3: matching a URL to a source expression', `${CSP3}#match-url-to-source-expression`),
  frameAncestors: src('CSP Level 3: frame-ancestors', `${CSP3}#directive-frame-ancestors`),
  reportOnly: src('CSP Level 3: Content-Security-Policy-Report-Only', `${CSP3}#cspro-header`),
  nonces: src('CSP Level 3: nonce reuse', `${CSP3}#security-nonces`),
  eval: src('CSP Level 3: EnsureCSPDoesNotBlockStringCompilation', `${CSP3}#can-compile-strings`),
  baseUri: src('CSP Level 3: base-uri', `${CSP3}#directive-base-uri`),
  objectSrc: src('CSP Level 3: object-src', `${CSP3}#directive-object-src`),
  parse: src('CSP Level 3: parse a serialized CSP', `${CSP3}#parse-serialized-policy`),
  keywords: src('CSP Level 3: keyword-source grammar', `${CSP3}#grammardef-keyword-source`),
  strictCsp: src('web.dev: Mitigate cross-site scripting with a strict CSP', `${WEBDEV}#structure`),
  strictFallbacks: src('web.dev: strict CSP fallbacks', `${WEBDEV}#fallbacks`),
  strictDeploy: src('web.dev: deploy a strict CSP', `${WEBDEV}#deploy`),
  allowlist: src('web.dev: why a strict CSP', `${WEBDEV}#why-use-strict`),
  firefoxCsp: src('Firefox CSP console messages (csp.ftl)', FIREFOX_CSP),
  mdnCsp: src('MDN: Content-Security-Policy', `${MDN}Content-Security-Policy`),
  hsts: src('RFC 6797 §6.1: Strict-Transport-Security syntax', `${HSTS}#section-6.1`),
  hstsMaxAge: src('RFC 6797 §6.1.1: max-age', `${HSTS}#section-6.1.1`),
  hstsSub: src('RFC 6797 §6.1.2: includeSubDomains', `${HSTS}#section-6.1.2`),
  hstsProcess: src('RFC 6797 §8.1: processing Strict-Transport-Security', `${HSTS}#section-8.1`),
  hstsCookies: src('RFC 6797 §14.4: includeSubDomains and domain cookies', `${HSTS}#section-14.4`),
  preload: src('hstspreload.org: submission requirements', 'https://hstspreload.org/#submission-requirements'),
  cookieDomain: src('RFC 6265bis §4.1.2.3: Domain', `${COOKIES}#section-4.1.2.3`),
  cookieSecure: src('RFC 6265bis §4.1.2.5: Secure', `${COOKIES}#section-4.1.2.5`),
  cookieHttpOnly: src('RFC 6265bis §4.1.2.6: HttpOnly', `${COOKIES}#section-4.1.2.6`),
  cookieSameSite: src('RFC 6265bis §4.1.2.7: SameSite', `${COOKIES}#section-4.1.2.7`),
  cookiePrefixes: src('RFC 6265bis §4.1.3: cookie name prefixes', `${COOKIES}#section-4.1.3`),
  cookieStorage: src('RFC 6265bis §5.7: storage model', `${COOKIES}#section-5.7`),
  mdnCookieCompat: src('MDN: Set-Cookie browser compatibility', `${MDN}Set-Cookie#browser_compatibility`),
  setCookieAlone: src('Fetch: Set-Cookie is never combined', `${FETCH}#set-cookie-header`),
  headerGet: src('Fetch: getting a header that appears more than once', `${FETCH}#concept-header-list-get`),
  nosniff: src('Fetch: determine nosniff', `${FETCH}#determine-nosniff`),
  mdnNosniff: src('MDN: X-Content-Type-Options', `${MDN}X-Content-Type-Options`),
  xfo: src('HTML: the X-Frame-Options header', `${HTML}#the-x-frame-options-header`),
  referrer: src('Referrer Policy: parse from a Referrer-Policy header', `${RP}#parse-referrer-policy-from-header`),
  referrerPolicies: src('Referrer Policy: the policies', `${RP}#referrer-policies`),
  permissions: src('Permissions Policy: process response policy', `${PP}#algo-process-response-policy`),
  permissionsSyntax: src('Permissions Policy: structured header serialization', `${PP}#structured-header-serialization`),
  sfParse: src('RFC 9651 §4.2: parsing structured fields', `${SF}#section-4.2`),
  coop: src('HTML: the Cross-Origin-Opener-Policy header', `${HTML}#the-coop-headers`),
  mdnCoop: src('MDN: Cross-Origin-Opener-Policy', `${MDN}Cross-Origin-Opener-Policy`),
  coep: src('HTML: the Cross-Origin-Embedder-Policy header', `${HTML}#the-coep-headers`),
  isolation: src('HTML: cross-origin isolation mode', `${HTML}#cross-origin-isolation-mode`),
  mdnIsolated: src('MDN: Window.crossOriginIsolated', 'https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated'),
  corp: src('Fetch: Cross-Origin-Resource-Policy', `${FETCH}#cross-origin-resource-policy-header`),
  corpCheck: src('Fetch: cross-origin resource policy internal check', `${FETCH}#cross-origin-resource-policy-internal-check`),
};

export const ORDER = [
  'csp-missing', 'csp-report-only', 'csp-no-script-limit', 'csp-unsafe-inline', 'csp-unsafe-eval', 'csp-broad', 'csp-strict-dynamic-alone', 'csp-nonce-short', 'csp-unquoted', 'csp-object', 'csp-base', 'csp-unknown',
  'framing', 'framing-broad',
  'hsts-missing', 'hsts-ignored', 'hsts-zero', 'hsts-subdomains', 'hsts-preload',
  'cookie-secure', 'cookie-samesite-none', 'cookie-prefix', 'cookie-httponly', 'cookie-samesite', 'cookie-domain',
  'nosniff', 'referrer', 'permissions-ignored', 'coop', 'isolation', 'corp-ignored',
  'csp-strict-dynamic',
];

const KNOWN = new Set(['child-src', 'connect-src', 'default-src', 'font-src', 'frame-src', 'img-src', 'manifest-src', 'media-src', 'object-src', 'script-src', 'script-src-elem', 'script-src-attr', 'style-src', 'style-src-elem', 'style-src-attr', 'worker-src', 'base-uri', 'sandbox', 'form-action', 'frame-ancestors', 'report-uri', 'report-to', 'webrtc', 'upgrade-insecure-requests', 'require-trusted-types-for', 'trusted-types', 'fenced-frame-src']);
const OBSOLETE = new Set(['block-all-mixed-content', 'plugin-types', 'referrer', 'reflected-xss', 'prefetch-src', 'navigate-to', 'require-sri-for', 'disown-opener', 'manifest']);
const KEYWORD = /^'(self|none|unsafe-inline|unsafe-eval|strict-dynamic|unsafe-hashes|report-sample|unsafe-allow-redirects|wasm-unsafe-eval|trusted-types-eval|inline-speculation-rules|report-sha256|report-sha384|report-sha512)'$/i;
const NONCE = /^'nonce-([A-Za-z0-9+/_-]+={0,2})'$/i;
const HASH = /^'(sha256|sha384|sha512)-([A-Za-z0-9+/_-]+={0,2})'$/i;
const SCHEME = /^[a-z][a-z0-9+.-]*:$/i;
const BARE_KEYWORD = /^(self|none|unsafe-inline|unsafe-eval|strict-dynamic|unsafe-hashes|nonce-[A-Za-z0-9+/_=-]+|sha(256|384|512)-[A-Za-z0-9+/_=-]+)$/i;
const TOKEN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const WS = /[\t\n\f\r ]+/;
const SESSIONISH = /sess|sid|auth|token|jwt|login|remember|refresh|csrf|xsrf/i;

export function readHeaders(text) {
  const trimmed = text.trim();
  if (!trimmed) throw new Error('Paste the response headers first.');
  if (/^[[{]/.test(trimmed)) {
    try {
      return fromJson(JSON.parse(trimmed));
    } catch (e) {
      if (e.headersError) throw e;
    }
  }
  let lines = text.replace(/\r\n?/g, '\n').split('\n');
  const indent = lines.reduce((n, l) => (l.trim() ? Math.min(n, /^[\t ]*/.exec(l)[0].length) : n), Infinity);
  lines = lines.map((l) => l.slice(indent));
  if (lines.some((l) => /^< /.test(l)) && lines.some((l) => /^[>*] /.test(l))) lines = lines.filter((l) => /^<( |$)/.test(l)).map((l) => l.slice(2));
  const blocks = [];
  let cur = null;
  let mode = 'response';
  let pending = null;
  const skipped = [];
  let folded = 0;
  const start = (status = null, statusText = '') => (cur = { status, statusText, headers: [] }, blocks.push(cur), cur);
  const add = (name, value) => (cur || start()).headers.push({ name, value: value.trim() });
  const pairs = lines.filter((l) => /^[!#$%&'*+.^_`|~0-9A-Za-z-]+:\s*\S/.test(l)).length;
  const bare = lines.filter((l) => /^[A-Za-z][A-Za-z0-9-]*$/.test(l.trim()) && /-|^(server|date|vary|etag|location|expires|age|link|via)$/i.test(l.trim())).length;
  const alternate = bare >= 2 && bare >= pairs;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    const status = /^HTTP\/[\d.]+\s+(\d{3})\b\s*(.*)$/i.exec(t);
    if (status) {
      mode = 'response';
      pending = null;
      start(Number(status[1]), status[2].trim());
      continue;
    }
    if (/^(response headers?)(\s*\(\d+\))?(\s+raw)?$/i.test(t)) {
      mode = 'response';
      if (!cur || cur.headers.length) start(cur && !cur.headers.length ? cur.status : null);
      continue;
    }
    if (/^(request headers?|general|query string parameters|form data|request payload)(\s*\(\d+\))?(\s+raw)?$/i.test(t)) {
      mode = 'skip';
      pending = null;
      continue;
    }
    const code = /^status code:?\s*(\d{3})\b/i.exec(t) || (/^status code$/i.test(t) && /^(\d{3})\b/.exec((lines[i + 1] || '').trim()));
    if (code) {
      if (!cur) start();
      cur.status = Number(code[1]);
      if (!/^status code:/i.test(t)) i++;
      continue;
    }
    if (mode === 'skip') continue;
    if (!t) {
      pending = null;
      continue;
    }
    const pseudo = /^:status:?\s*(\d{3})$/i.exec(t);
    if (pseudo) {
      (cur || start()).status = Number(pseudo[1]);
      continue;
    }
    if (/^:[a-z]+:?/i.test(t)) continue;
    if (/^[\t ]/.test(line) && cur && cur.headers.length && !pending) {
      cur.headers[cur.headers.length - 1].value += ` ${t}`;
      folded++;
      continue;
    }
    if (pending) {
      add(pending, t);
      pending = null;
      continue;
    }
    const m = /^([!#$%&'*+.^_`|~0-9A-Za-z-]+):(.*)$/.exec(t);
    if (m) {
      if (m[2].trim()) add(m[1], m[2]);
      else pending = m[1];
      continue;
    }
    if (alternate && TOKEN.test(t) && i + 1 < lines.length && lines[i + 1].trim()) {
      pending = t;
      continue;
    }
    skipped.push(t);
  }
  const withHeaders = blocks.filter((b) => b.headers.length);
  if (!withHeaders.length) throw headersError('No headers found. Paste lines like "Content-Security-Policy: default-src \'self\'", as curl -I or the DevTools Network panel shows them.');
  const last = withHeaders[withHeaders.length - 1];
  return { status: last.status, statusText: last.statusText, responses: withHeaders.length, earlier: withHeaders.slice(0, -1).map((b) => b.status), headers: last.headers, skipped, folded };
}

function headersError(message) {
  const e = new Error(message);
  e.headersError = true;
  return e;
}

function fromJson(j) {
  const found = [];
  const walk = (v, depth) => {
    if (depth > 6 || found.length || !v || typeof v !== 'object') return;
    if (Array.isArray(v)) {
      if (v.length && v.every((x) => x && typeof x === 'object' && typeof x.name === 'string' && 'value' in x)) {
        found.push(...v.map((x) => ({ name: x.name, value: String(x.value) })));
        return;
      }
      for (const x of v) walk(x, depth + 1);
      return;
    }
    if (v.response && typeof v.response === 'object') return walk(v.response, depth + 1);
    const keys = Object.keys(v);
    if (keys.length && keys.every((k) => TOKEN.test(k)) && Object.values(v).every((x) => typeof x === 'string' || (Array.isArray(x) && x.every((y) => typeof y === 'string')))) {
      for (const [k, x] of Object.entries(v)) for (const y of [x].flat()) found.push({ name: k, value: y });
      return;
    }
    const rank = (k) => (/request/i.test(k) ? 3 : /response/i.test(k) ? 0 : /headers/i.test(k) ? 1 : 2);
    for (const k of [...keys].sort((a, b) => rank(a) - rank(b))) walk(v[k], depth + 1);
  };
  walk(j, 0);
  if (!found.length) throw headersError('This JSON has no headers in it. Paste a list of name and value pairs, or the headers as text.');
  const status = typeof j?.response?.status === 'number' ? j.response.status : typeof j?.status === 'number' ? j.status : null;
  return { status, statusText: '', responses: 1, earlier: [], headers: found, skipped: [], folded: 0 };
}

// RFC 9651 structured field parsing, enough for items and dictionaries.
export function parseStructured(input, type) {
  let i = 0;
  const fail = (why) => {
    const e = new Error(why);
    e.at = i;
    throw e;
  };
  const sp = () => {
    while (input[i] === ' ') i++;
  };
  const ows = () => {
    while (input[i] === ' ' || input[i] === '\t') i++;
  };
  const key = () => {
    if (!/[a-z*]/.test(input[i] || '')) fail(`a key must start with a lowercase letter or *, not ${show(input[i])}`);
    const s = i;
    while (/[a-z0-9_\-.*]/.test(input[i] || '')) i++;
    return input.slice(s, i);
  };
  const bare = () => {
    const c = input[i];
    if (c === '"') {
      i++;
      let out = '';
      for (;;) {
        if (i >= input.length) fail('a string is missing its closing "');
        const ch = input[i++];
        if (ch === '\\') {
          const n = input[i++];
          if (n !== '"' && n !== '\\') fail('a backslash in a string must come before " or \\');
          out += n;
        } else if (ch === '"') return { type: 'string', value: out };
        else if (ch < ' ' || ch > '~') fail(`${show(ch)} is not allowed in a string`);
        else out += ch;
      }
    }
    if (c === '*' || /[A-Za-z]/.test(c || '')) {
      const s = i;
      i++;
      while (/[!#$%&'*+.^_`|~0-9A-Za-z\-:/]/.test(input[i] || '')) i++;
      return { type: 'token', value: input.slice(s, i) };
    }
    if (c === '-' || /[0-9]/.test(c || '')) {
      const m = /^-?\d{1,15}(\.\d{1,3})?/.exec(input.slice(i));
      if (!m) fail('a number is malformed');
      i += m[0].length;
      return { type: 'number', value: Number(m[0]) };
    }
    if (c === '?') {
      if (input[i + 1] !== '0' && input[i + 1] !== '1') fail('a boolean must be ?0 or ?1');
      i += 2;
      return { type: 'boolean', value: input[i - 1] === '1' };
    }
    if (c === ':') {
      const end = input.indexOf(':', i + 1);
      if (end < 0) fail('a byte sequence is missing its closing :');
      const value = input.slice(i + 1, end);
      i = end + 1;
      return { type: 'bytes', value };
    }
    fail(`${show(c)} cannot start a value`);
  };
  const params = () => {
    const out = {};
    while (input[i] === ';') {
      i++;
      sp();
      const k = key();
      let v = { type: 'boolean', value: true };
      if (input[i] === '=') {
        i++;
        v = bare();
      }
      out[k] = v;
    }
    return out;
  };
  const itemOrList = () => {
    if (input[i] === '(') {
      i++;
      const items = [];
      for (;;) {
        sp();
        if (input[i] === ')') {
          i++;
          return { type: 'list', items, params: params() };
        }
        if (i >= input.length) fail('an inner list is missing its closing )');
        items.push({ ...bare(), params: params() });
        if (input[i] !== ' ' && input[i] !== ')') fail(`expected a space or ) after a list member, found ${show(input[i])}`);
      }
    }
    return { ...bare(), params: params() };
  };
  sp();
  if (type === 'item') {
    const item = { ...bare(), params: params() };
    sp();
    if (i < input.length) fail(`unexpected ${show(input[i])} after the value`);
    return item;
  }
  const dict = new Map();
  while (i < input.length) {
    const k = key();
    let member;
    if (input[i] === '=') {
      i++;
      member = itemOrList();
    } else member = { type: 'boolean', value: true, params: params() };
    dict.set(k, member);
    ows();
    if (i >= input.length) break;
    if (input[i] !== ',') fail(`expected a comma, found ${show(input[i])}`);
    i++;
    ows();
    if (i >= input.length) fail('the header ends with a comma');
  }
  return dict;
}

const show = (c) => (c == null ? 'the end' : c === ' ' ? 'a space' : `"${c}"`);

export function parsePolicies(value, disposition) {
  return value
    .split(',')
    .map((text) => parsePolicy(text.trim(), disposition))
    .filter((p) => p.directives.size);
}

export function parsePolicy(text, disposition) {
  const directives = new Map();
  const duplicates = [];
  for (const token of text.split(';')) {
    const t = token.trim();
    if (!t) continue;
    const [raw, ...values] = t.split(WS);
    const name = raw.toLowerCase();
    if (!/^[a-z0-9-]+$/.test(name)) continue;
    if (directives.has(name)) {
      duplicates.push(name);
      continue;
    }
    directives.set(name, values);
  }
  return { text, disposition, directives, duplicates };
}

const lower = (s) => s.toLowerCase();
const has = (list, kw) => list.some((s) => lower(s) === kw);
const nonceOrHash = (list) => list.some((s) => NONCE.test(s) || HASH.test(s));
const first = (p, names) => {
  for (const n of names) if (p.directives.has(n)) return { name: n, list: p.directives.get(n) };
  return null;
};
const scriptOf = (p) => first(p, ['script-src-elem', 'script-src', 'default-src']);
const evalOf = (p) => first(p, ['script-src', 'default-src']);
const objectOf = (p) => first(p, ['object-src', 'default-src']);
const allowsAllInline = (list) => has(list, "'unsafe-inline'") && !nonceOrHash(list) && !has(list, "'strict-dynamic'");
const isNone = (list) => !list.length || (list.length === 1 && lower(list[0]) === "'none'");
function broad(list, { scripts = false } = {}) {
  if (scripts && has(list, "'strict-dynamic'")) return [];
  return list.filter((s) => s === '*' || /^(https?|wss?|data|blob|filesystem):$/i.test(s) || /^([a-z][a-z0-9+.-]*:\/\/)?\*\./i.test(s));
}

export function explainCsp(policies) {
  const enforced = policies.filter((p) => p.disposition === 'enforce');
  const reportOnly = policies.filter((p) => p.disposition === 'report');
  return { enforced, reportOnly, together: together(enforced), ifEnforced: reportOnly.length ? together(reportOnly) : null };
}

function together(list) {
  const scripts = list.map((p, i) => ({ i, d: scriptOf(p), e: evalOf(p), o: objectOf(p), b: p.directives.get('base-uri'), f: p.directives.get('frame-ancestors') }));
  const restricting = scripts.filter((s) => s.d);
  return {
    count: list.length,
    scriptsLimited: restricting.length > 0,
    inline: restricting.length > 0 && restricting.every((s) => allowsAllInline(s.d.list)) ? 'allowed' : restricting.length ? 'blocked' : 'unrestricted',
    inlineBlockedBy: restricting.filter((s) => !allowsAllInline(s.d.list)).map((s) => s.i),
    eval: scripts.some((s) => s.e && !has(s.e.list, "'unsafe-eval'")) ? 'blocked' : scripts.some((s) => s.e) ? 'allowed' : 'unrestricted',
    broad: restricting.length > 0 && restricting.every((s) => broad(s.d.list, { scripts: true }).length) ? [...new Set(restricting.flatMap((s) => broad(s.d.list, { scripts: true })))] : [],
    strictDynamic: restricting.some((s) => has(s.d.list, "'strict-dynamic'") && nonceOrHash(s.d.list)),
    objects: scripts.some((s) => s.o && isNone(s.o.list)) ? 'none' : scripts.some((s) => s.o) ? 'limited' : 'unrestricted',
    base: scripts.some((s) => s.b && !broad(s.b).length) ? 'set' : 'unset',
    frameAncestors: scripts.filter((s) => s.f).map((s) => s.f),
  };
}

export function parseCookie(value) {
  if (/[\x00-\x08\x0a-\x1f\x7f]/.test(value)) return { ignored: 'it contains a control character' };
  const [pair, ...attrs] = value.split(';');
  const eq = pair.indexOf('=');
  const name = (eq < 0 ? '' : pair.slice(0, eq)).trim();
  const val = (eq < 0 ? pair : pair.slice(eq + 1)).trim();
  if (!name && !val) return { ignored: 'it has no name and no value' };
  const out = { name, empty: !val, secure: false, httpOnly: false, partitioned: false, sameSite: null, domain: null, path: null, maxAge: null, expires: null };
  for (const a of attrs) {
    const i = a.indexOf('=');
    const k = (i < 0 ? a : a.slice(0, i)).trim().toLowerCase();
    const v = i < 0 ? '' : a.slice(i + 1).trim();
    if (k === 'secure') out.secure = true;
    else if (k === 'httponly') out.httpOnly = true;
    else if (k === 'partitioned') out.partitioned = true;
    else if (k === 'samesite') out.sameSite = v;
    else if (k === 'domain') out.domain = v.replace(/^\./, '') || null;
    else if (k === 'path') out.path = v;
    else if (k === 'max-age') out.maxAge = /^-?\d+$/.test(v) ? Number(v) : out.maxAge;
    else if (k === 'expires') out.expires = Number.isNaN(Date.parse(v)) ? out.expires : Date.parse(v);
  }
  out.deletes = (out.maxAge != null && out.maxAge <= 0) || (out.maxAge == null && out.expires != null && out.expires < Date.UTC(2000, 0, 1));
  out.mode = out.sameSite == null ? null : ['strict', 'lax', 'none'].includes(out.sameSite.toLowerCase()) ? out.sameSite.toLowerCase() : 'invalid';
  const n = name.toLowerCase();
  out.problems = [];
  if (n.startsWith('__host-')) {
    if (!out.secure) out.problems.push('has no Secure');
    if (out.domain) out.problems.push('sets Domain');
    if (out.path !== '/') out.problems.push(out.path == null ? 'has no Path=/' : `has Path=${out.path}`);
  } else if (n.startsWith('__secure-') && !out.secure) out.problems.push('has no Secure');
  return out;
}

function hstsOf(value) {
  const seen = new Map();
  for (const part of value.split(';')) {
    const t = part.trim();
    if (!t) continue;
    const m = /^([!#$%&'*+.^_`|~0-9A-Za-z-]+)\s*(?:=\s*("(?:[^"\\]|\\.)*"|[!#$%&'*+.^_`|~0-9A-Za-z-]+))?$/.exec(t);
    if (!m) return { invalid: `"${t}" is not a valid directive` };
    const k = m[1].toLowerCase();
    if (seen.has(k)) return { invalid: `${m[1]} appears twice` };
    seen.set(k, m[2] == null ? true : m[2].replace(/^"|"$/g, ''));
  }
  if (!seen.has('max-age')) return { invalid: 'it has no max-age, which is required' };
  if (!/^\d+$/.test(String(seen.get('max-age')))) return { invalid: `max-age=${seen.get('max-age')} is not a number of seconds` };
  return { maxAge: Number(seen.get('max-age')), sub: seen.has('includesubdomains'), preload: seen.has('preload') };
}

const days = (s) => {
  const d = s / 86400;
  if (d >= 365 && Number.isInteger(d / 365)) return `${d / 365} ${d === 365 ? 'year' : 'years'}`;
  if (d >= 1) return `${Math.round(d * 10) / 10} ${d === 1 ? 'day' : 'days'}`;
  return `${s} ${s === 1 ? 'second' : 'seconds'}`;
};

const RP_TOKENS = ['no-referrer', 'no-referrer-when-downgrade', 'same-origin', 'origin', 'strict-origin', 'origin-when-cross-origin', 'strict-origin-when-cross-origin', 'unsafe-url'];
const RP_LEAKS = {
  'unsafe-url': 'sends the full address, path and query included, to every site, even over plain HTTP',
  'no-referrer-when-downgrade': 'sends the full address, path and query included, to every other HTTPS site',
  'origin-when-cross-origin': 'sends your origin over plain HTTP too, from an HTTPS page',
};

export function explainHeaders(text) {
  const read = readHeaders(text);
  const list = read.headers;
  const all = (n) => list.filter((h) => h.name.toLowerCase() === n);
  const get = (n) => {
    const hs = all(n);
    return hs.length ? hs.map((h) => h.value).join(', ') : null;
  };
  const findings = [];
  const notes = [];
  const add = (id, level, title, why, fix, sources, extra = {}) => findings.push({ id, level, title, why, fix, sources: sources.map((k) => SOURCES[k]), ...extra });
  const note = (header, state, text, sources = []) => notes.push({ header, state, text, sources: sources.map((k) => SOURCES[k]) });

  const policies = [
    ...all('content-security-policy').flatMap((h) => parsePolicies(h.value, 'enforce')),
    ...all('content-security-policy-report-only').flatMap((h) => parsePolicies(h.value, 'report')),
  ];
  const csp = explainCsp(policies);
  const T = csp.together;
  if (!policies.length) {
    add('csp-missing', 'fix', 'No Content-Security-Policy',
      'Without a policy, any script that gets into the page through an injection runs with the page\'s full access.',
      'Start from the strict policy the builder below writes: a nonce or hash for your own scripts, `object-src \'none\'` and `base-uri \'none\'`. Ship it as Content-Security-Policy-Report-Only first and watch the reports.',
      ['csp', 'strictCsp', 'strictDeploy']);
  } else if (!csp.enforced.length) {
    add('csp-report-only', 'fix', 'The policy only reports',
      'Content-Security-Policy-Report-Only never blocks anything: the browser reports what would break and loads it anyway.',
      'Once the reports are quiet, send the same policy as Content-Security-Policy.',
      ['reportOnly', 'strictDeploy']);
  }
  const allPolicies = [...csp.enforced, ...csp.reportOnly];
  if (csp.enforced.length) {
    if (!T.scriptsLimited) {
      add('csp-no-script-limit', 'fix', 'The policy does not limit scripts',
        'None of the enforced policies has `script-src`, `script-src-elem` or `default-src`, so scripts are not limited at all.',
        'Add `script-src` with a nonce or hashes, as the builder below writes it.',
        ['fallback', 'strictCsp']);
    } else {
      if (T.inline === 'allowed') {
        add('csp-unsafe-inline', 'fix', '`\'unsafe-inline\'` lets any inline script run',
          'With `\'unsafe-inline\'` and no nonce or hash, an injected `<script>` or `onclick` runs as freely as your own. Browsers ignore `\'unsafe-inline\'` once a nonce or hash is in the same list.',
          'Move inline code into files, or allow each inline block you own with a nonce or a hash.',
          ['inline', 'strictCsp']);
      }
      if (T.eval === 'allowed') {
        add('csp-unsafe-eval', 'fix', '`\'unsafe-eval\'` lets strings run as code',
          '`eval()`, `new Function()` and string timers can run text as script, so an injected string can become code.',
          'Remove `\'unsafe-eval\'`. If only WebAssembly needs it, `\'wasm-unsafe-eval\'` allows that alone.',
          ['eval']);
      }
      if (T.broad.length) {
        add('csp-broad', 'fix', 'Scripts may load from any host',
          `Every enforced policy allows scripts from ${T.broad.map((s) => `\`${s}\``).join(', ')}. \`*\` matches any HTTP or HTTPS address, and a scheme like \`https:\` matches every host on it, so an attacker's file on any server passes.`,
          'Use a nonce or hashes with `\'strict-dynamic\'`, which makes supporting browsers ignore host and scheme sources for scripts.',
          ['star', 'strictDynamic', 'allowlist'], { items: T.broad });
      }
    }
    if (T.objects !== 'none') {
      add('csp-object', T.objects === 'unrestricted' ? 'fix' : 'check', '`object-src` is not `\'none\'`',
        T.objects === 'unrestricted' ? 'No policy limits `<object>` and `<embed>`, so plugin content can load from anywhere.' : '`<object>` and `<embed>` are limited only by `default-src`, not set to nothing.',
        'Add `object-src \'none\'`.',
        ['objectSrc', 'fallback', 'strictCsp']);
    }
    if (T.base !== 'set') {
      add('csp-base', 'fix', 'No `base-uri`',
        'An injected `<base href>` changes where every relative URL on the page points, script files included. `base-uri` does not fall back to `default-src`.',
        'Add `base-uri \'none\'`, or `\'self\'` if the page uses a `<base>` of its own.',
        ['baseUri', 'fallback', 'strictCsp']);
    }
  }
  for (const p of allPolicies) {
    const d = scriptOf(p);
    if (d && has(d.list, "'strict-dynamic'") && !nonceOrHash(d.list)) {
      add('csp-strict-dynamic-alone', 'fix', '`\'strict-dynamic\'` with no nonce or hash',
        `In \`${d.name}\`, \`'strict-dynamic'\` makes browsers ignore host sources and \`'self'\`, and with no nonce or hash nothing else allows a script, so no script can start. Firefox warns about this in the console.`,
        'Add the nonce or hashes of your own scripts to the same list.',
        ['strictDynamic', 'firefoxCsp']);
      break;
    }
  }
  const short = [];
  for (const p of allPolicies) for (const v of p.directives.values()) for (const s of v) {
    const m = NONCE.exec(s);
    if (m && decodedLength(m[1]) < 16) short.push(s);
  }
  if (short.length) {
    add('csp-nonce-short', 'fix', 'The nonce is shorter than 128 bits',
      `CSP Level 3 asks for at least 128 bits of randomness, new on every response. ${short.map((s) => `\`${s}\``).join(', ')} ${short.length === 1 ? 'is' : 'are'} shorter, so ${short.length === 1 ? 'it is' : 'they are'} easier to guess, and a value that never changes can simply be copied.`,
      'Generate 16 random bytes per response with a cryptographic generator, for example `crypto.randomBytes(16).toString(\'base64\')` in Node, and load the page twice to check the value changes.',
      ['nonces'], { items: short });
  }
  const unquoted = [...new Set(allPolicies.flatMap((p) => [...p.directives.values()].flat().filter((s) => BARE_KEYWORD.test(s))))];
  if (unquoted.length) {
    add('csp-unquoted', 'fix', 'Keywords without their quotes',
      `${unquoted.map((s) => `\`${s}\``).join(', ')} ${unquoted.length === 1 ? 'needs' : 'need'} single quotes. Without them the browser reads each one as a host name, so \`self\` means a server called "self", not your origin.`,
      `Write ${unquoted.map((s) => `\`'${s}'\``).join(', ')}.`,
      ['keywords'], { items: unquoted });
  }
  const unknown = [...new Set(allPolicies.flatMap((p) => [...p.directives.keys()].filter((n) => !KNOWN.has(n))))];
  const dupes = [...new Set(allPolicies.flatMap((p) => p.duplicates))];
  if (unknown.length || dupes.length) {
    const parts = [];
    if (unknown.length) parts.push(`${unknown.map((s) => `\`${s}\``).join(', ')} ${unknown.length === 1 ? 'is' : 'are'} ${unknown.every((n) => OBSOLETE.has(n)) ? 'obsolete' : 'not a CSP directive'}, so browsers ignore ${unknown.length === 1 ? 'it' : 'them'}.`);
    if (dupes.length) parts.push(`${dupes.map((s) => `\`${s}\``).join(', ')} ${dupes.length === 1 ? 'appears' : 'appear'} twice in one policy; the browser keeps the first and ignores the rest.`);
    add('csp-unknown', 'check', 'Directives the browser ignores', parts.join(' '),
      'Check the spelling against the list of directives, and merge repeated directives into one.',
      ['parse', 'mdnCsp'], { items: [...unknown, ...dupes] });
  }
  if (T.strictDynamic) {
    add('csp-strict-dynamic', 'check', '`\'strict-dynamic\'` trusts what your scripts add',
      'A script your nonce or hash allows can add more scripts, and they run without a nonce of their own. That is what makes a strict policy workable, and why a loader that reads its script address from the page can be steered.',
      'Keep the addresses your loaders fetch out of reach of page content: read them from modules, not from globals or the DOM.',
      ['strictDynamic']);
  }

  const xfoRaw = get('x-frame-options');
  const xfoSet = xfoRaw == null ? null : new Set(xfoRaw.split(',').map((v) => v.trim().toLowerCase()).filter(Boolean));
  let xfo = null;
  if (xfoSet) {
    if (xfoSet.size > 1 && ['deny', 'allowall', 'sameorigin'].some((v) => xfoSet.has(v))) xfo = 'conflict';
    else if (xfoSet.size === 1 && xfoSet.has('deny')) xfo = 'deny';
    else if (xfoSet.size === 1 && xfoSet.has('sameorigin')) xfo = 'sameorigin';
    else xfo = 'invalid';
  }
  const fa = T.frameAncestors;
  if (csp.enforced.length && fa.length) {
    const open = fa.every((l) => broad(l).length);
    if (open) {
      add('framing-broad', 'fix', 'Any site may frame this page',
        `\`frame-ancestors ${fa[0].join(' ')}\` allows pages from any host to put this one in a frame.`,
        'List only the origins that should embed it, or use `frame-ancestors \'self\'` or `\'none\'`.',
        ['frameAncestors', 'star']);
    }
    if (xfoRaw != null) note('X-Frame-Options', 'ignored', 'Ignored, because an enforced policy has frame-ancestors.', ['xfo']);
  } else if (xfo === 'deny' || xfo === 'sameorigin' || xfo === 'conflict') {
    note('X-Frame-Options', 'set', xfo === 'conflict' ? `Conflicting values (${xfoRaw}): browsers block every frame.` : xfo === 'deny' ? 'DENY: no page may frame this one.' : 'SAMEORIGIN: only pages on this origin may frame it.', ['xfo']);
  } else {
    const why = [];
    if (xfo === 'invalid') why.push(`X-Frame-Options: ${xfoRaw} is not DENY or SAMEORIGIN, so browsers treat it as missing. ALLOW-FROM was never part of the standard.`);
    const roFa = csp.reportOnly.some((p) => p.directives.has('frame-ancestors'));
    if (roFa) why.push('`frame-ancestors` is only in a report-only policy, which reports framing and allows it.');
    add('framing', 'fix', 'Any site can put this page in a frame',
      `${why.join(' ')}${why.length ? ' ' : ''}With no enforced \`frame-ancestors\` and no valid X-Frame-Options, another site can load this page in an invisible frame and trick people into clicking it.`,
      'Send `Content-Security-Policy: frame-ancestors \'self\'` (or the origins that may embed it), plus `X-Frame-Options: SAMEORIGIN` for older tools. `frame-ancestors` does not fall back to `default-src`.',
      ['frameAncestors', 'xfo']);
  }

  const sts = all('strict-transport-security');
  if (!sts.length) {
    add('hsts-missing', 'fix', 'No Strict-Transport-Security',
      'Without it, the first request someone types or follows over plain HTTP can be intercepted before your redirect to HTTPS.',
      'Send `Strict-Transport-Security: max-age=31536000; includeSubDomains` on HTTPS responses, once every subdomain serves HTTPS.',
      ['hsts', 'hstsMaxAge']);
  } else {
    const h = hstsOf(sts[0].value);
    if (sts.length > 1) note('Strict-Transport-Security', 'set', `Sent ${sts.length} times: browsers use only the first.`, ['hstsProcess']);
    if (h.invalid) {
      add('hsts-ignored', 'fix', 'Strict-Transport-Security is ignored',
        `Browsers ignore this header because ${h.invalid}.`,
        'Send exactly one header like `max-age=31536000; includeSubDomains`.',
        ['hsts', 'hstsMaxAge']);
    } else if (h.maxAge === 0) {
      add('hsts-zero', 'fix', '`max-age=0` switches HSTS off',
        'A max-age of zero tells the browser to forget that this host is HTTPS-only.',
        'Use a long max-age, such as 31536000 (one year), unless you mean to turn HSTS off.',
        ['hstsProcess']);
    } else {
      if (!h.sub) {
        add('hsts-subdomains', 'check', 'Subdomains are not covered',
          `The policy (max-age ${days(h.maxAge)}) covers this host only. Without \`includeSubDomains\`, a subdomain reached over plain HTTP can be faked and can set cookies for the whole domain.`,
          'Add `includeSubDomains` once every subdomain serves HTTPS.',
          ['hstsSub', 'hstsCookies']);
      }
      if (h.preload && (!h.sub || h.maxAge < 31536000)) {
        add('hsts-preload', 'check', '`preload` is set, but the preload list would refuse it',
          `hstspreload.org needs \`includeSubDomains\` and a max-age of at least 31536000 seconds (one year); this header has ${h.sub ? 'includeSubDomains' : 'no includeSubDomains'} and max-age ${days(h.maxAge)}.`,
          'Raise max-age and add includeSubDomains before you submit the domain.',
          ['preload']);
      }
      note('Strict-Transport-Security', 'set', `HTTPS only for ${days(h.maxAge)}${h.sub ? ', subdomains included' : ''}${h.preload ? ', preload requested' : ''}. Browsers ignore it on plain HTTP responses.`, ['hstsMaxAge', 'hstsProcess']);
    }
  }

  const cookies = all('set-cookie').map((h) => parseCookie(h.value));
  const live = cookies.filter((c) => !c.ignored && !c.deletes);
  const label = (c) => c.name || '(no name)';
  const names = (cs) => cs.map(label);
  const noSecure = live.filter((c) => !c.secure && !c.problems.length);
  if (noSecure.length) {
    add('cookie-secure', 'fix', 'Cookies without Secure',
      'Without Secure, the browser also sends the cookie over plain HTTP, where anyone on the network can read it.',
      'Add `Secure` to every cookie on an HTTPS site.',
      ['cookieSecure'], { items: names(noSecure) });
  }
  const noneInsecure = live.filter((c) => c.mode === 'none' && !c.secure);
  if (noneInsecure.length) {
    add('cookie-samesite-none', 'fix', '`SameSite=None` without Secure',
      'Chrome and Firefox reject a SameSite=None cookie that lacks Secure, so these cookies are never stored there.',
      'Add `Secure`, or use `SameSite=Lax` if the cookie is not needed on other sites.',
      ['cookieStorage', 'mdnCookieCompat'], { items: names(noneInsecure) });
  }
  const prefixed = live.filter((c) => c.problems.length);
  if (prefixed.length) {
    add('cookie-prefix', 'fix', 'Prefixed cookies the browser will reject',
      'A cookie whose name starts with `__Host-` must have Secure and `Path=/` and no Domain; `__Secure-` must have Secure. Browsers match the prefix in any letter case and drop a cookie that breaks the rule.',
      'Add the missing attributes, or rename the cookie.',
      ['cookiePrefixes', 'cookieStorage'], { items: prefixed.map((c) => `${label(c)} ${c.problems.join(', ')}`) });
  }
  const noHttpOnly = live.filter((c) => !c.httpOnly);
  if (noHttpOnly.length) {
    const likely = noHttpOnly.filter((c) => SESSIONISH.test(c.name));
    add('cookie-httponly', likely.length ? 'fix' : 'check', 'Cookies scripts can read',
      `Without HttpOnly, any script on the page, an injected one too, can read the cookie through \`document.cookie\`.${likely.length ? ` ${likely.map((c) => `\`${label(c)}\``).join(', ')} ${likely.length === 1 ? 'looks' : 'look'} like ${likely.length === 1 ? 'a session or token cookie' : 'session or token cookies'}.` : ''}`,
      'Add `HttpOnly` to any cookie that holds a session or a token. Leave it off only for cookies your own scripts must read.',
      ['cookieHttpOnly'], { items: names(noHttpOnly) });
  }
  const noSameSite = live.filter((c) => c.mode === null || c.mode === 'invalid');
  if (noSameSite.length) {
    const bad = noSameSite.filter((c) => c.mode === 'invalid');
    add('cookie-samesite', 'check', 'Cookies with no valid SameSite',
      `Browsers differ when SameSite is missing: Chrome treats the cookie as Lax, while Firefox and Safari send it with requests from other sites too.${bad.length ? ` ${bad.map((c) => `\`SameSite=${c.sameSite}\``).join(', ')} is not Strict, Lax or None, so it counts as missing.` : ''}`,
      'Set `SameSite=Lax` on most cookies, `Strict` on ones only your own pages need, and `None; Secure` only for cookies another site must send.',
      ['cookieSameSite', 'mdnCookieCompat'], { items: names(noSameSite) });
  }
  const domained = live.filter((c) => c.domain && !c.problems.length);
  if (domained.length) {
    add('cookie-domain', 'check', 'Cookies shared with every subdomain',
      `With Domain set, the browser sends the cookie to that domain and every subdomain under it, including ones run by other teams or services.`,
      'Leave Domain out so the cookie goes back only to this host, and name it with the `__Host-` prefix so a subdomain cannot overwrite it.',
      ['cookieDomain', 'cookiePrefixes'], { items: domained.map((c) => `${label(c)} (Domain=${c.domain})`) });
  }
  for (const c of cookies.filter((x) => x.ignored)) note('Set-Cookie', 'ignored', `A Set-Cookie is ignored because ${c.ignored}.`, ['cookieStorage']);

  const xcto = get('x-content-type-options');
  const nosniff = xcto != null && xcto.split(',')[0].trim().toLowerCase() === 'nosniff';
  if (!nosniff) {
    add('nosniff', 'fix', xcto == null ? 'No X-Content-Type-Options' : `X-Content-Type-Options: ${xcto} does not count`,
      `${xcto == null ? '' : 'Browsers read only the first value, and it must be nosniff. '}Without nosniff, a browser may guess a file's type from its content, so an upload served as text can be run as HTML or script.`,
      'Send `X-Content-Type-Options: nosniff` on every response, and correct Content-Type headers.',
      ['nosniff', 'mdnNosniff']);
  } else note('X-Content-Type-Options', 'set', 'nosniff: scripts and styles with the wrong Content-Type are blocked.', ['nosniff']);

  const rpRaw = get('referrer-policy');
  if (rpRaw != null) {
    const tokens = rpRaw.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
    const valid = tokens.filter((t) => RP_TOKENS.includes(t));
    const policy = valid[valid.length - 1];
    if (!policy) {
      add('referrer', 'check', 'Referrer-Policy is not a known value',
        `None of ${tokens.map((t) => `\`${t}\``).join(', ')} is a referrer policy, so the browser keeps its default, strict-origin-when-cross-origin.`,
        'Use `strict-origin-when-cross-origin`, or `no-referrer` for pages whose addresses are private.',
        ['referrer', 'referrerPolicies']);
    } else if (RP_LEAKS[policy]) {
      add('referrer', 'check', `Referrer-Policy: ${policy} sends too much`,
        `This policy ${RP_LEAKS[policy]}. Addresses often carry ids, search terms and tokens.${valid.length > 1 ? ' The last value the browser knows wins.' : ''}`,
        'Use `strict-origin-when-cross-origin`, the browser default, or `no-referrer`.',
        ['referrer', 'referrerPolicies']);
    } else note('Referrer-Policy', 'set', `${policy}${valid.length > 1 ? ' (the last known value wins)' : ''}.`, ['referrer']);
  } else note('Referrer-Policy', 'missing', 'Browsers use strict-origin-when-cross-origin, which sends other sites only your origin.', ['referrerPolicies']);

  const ppRaw = get('permissions-policy');
  let pp = null;
  if (ppRaw != null) {
    try {
      pp = parseStructured(ppRaw, 'dictionary');
    } catch (e) {
      const old = /\s'(none|self|src)'|\b(none|self)\b\s*[;,]?$|^[a-z-]+\s+('|\*|https?:)/i.test(ppRaw);
      add('permissions-ignored', 'fix', 'Permissions-Policy is ignored',
        `It does not parse as a structured header (${e.message}, at character ${e.at + 1}), and browsers then ignore the whole header.${old ? ' It looks like the older Feature-Policy syntax, `camera \'none\'`.' : ''}`,
        'Write each feature as `name=allowlist`, separated by commas: `camera=(), geolocation=(self "https://maps.example")`.',
        ['permissions', 'permissionsSyntax', 'sfParse']);
    }
    if (pp) note('Permissions-Policy', 'set', [...pp].map(([k, v]) => `${k}: ${allowlist(v)}`).join('; ') || 'Empty.', ['permissionsSyntax']);
  } else note('Permissions-Policy', 'missing', 'Every feature keeps its default allowlist.', ['permissions']);
  if (get('feature-policy') != null) note('Feature-Policy', 'set', 'The older header. Permissions-Policy replaces it and uses a different syntax.', ['permissionsSyntax']);

  const item = (name) => {
    const raw = get(name);
    if (raw == null) return { raw: null, value: null };
    try {
      const it = parseStructured(raw, 'item');
      return { raw, value: it.type === 'token' ? it.value : null, params: it.params };
    } catch {
      return { raw, value: null };
    }
  };
  const coop = item('cross-origin-opener-policy');
  const COOP = ['unsafe-none', 'same-origin-allow-popups', 'same-origin', 'noopener-allow-popups'];
  const coopValue = COOP.includes(coop.value) ? coop.value : 'unsafe-none';
  if (coop.raw == null || coopValue === 'unsafe-none') {
    add('coop', 'check', coop.raw == null ? 'No Cross-Origin-Opener-Policy' : `Cross-Origin-Opener-Policy: ${coop.raw} gives no isolation`,
      `${coop.raw != null && !COOP.includes(coop.value) ? 'Browsers ignore a value that is not one token they know, and a header sent twice is read as two, so this counts as unsafe-none. ' : ''}A page another site opens with \`window.open()\` keeps a reference to it, and the other way round, which lets that site probe your page across origins.`,
      'Send `Cross-Origin-Opener-Policy: same-origin`, or `same-origin-allow-popups` if you open sign-in or payment popups that must talk back.',
      ['coop', 'mdnCoop']);
  } else note('Cross-Origin-Opener-Policy', 'set', `${coopValue}.`, ['coop']);
  const coep = item('cross-origin-embedder-policy');
  const coepValue = ['require-corp', 'credentialless'].includes(coep.value) ? coep.value : 'unsafe-none';
  const isolationOff = pp && pp.has('cross-origin-isolated') && pp.get('cross-origin-isolated').type === 'list' && !pp.get('cross-origin-isolated').items.length;
  const isolated = coopValue === 'same-origin' && coepValue !== 'unsafe-none' && !isolationOff;
  if (coep.raw != null && coepValue === 'unsafe-none' && coep.value !== 'unsafe-none') {
    add('isolation', 'check', `Cross-Origin-Embedder-Policy: ${coep.raw} is read as unsafe-none`,
      'COEP must be one token; a value it does not know, or the header sent twice, falls back to unsafe-none.',
      'Send one header: `Cross-Origin-Embedder-Policy: require-corp` or `credentialless`.',
      ['coep']);
  } else if (coepValue !== 'unsafe-none' && !isolated) {
    add('isolation', 'check', 'Half of cross-origin isolation',
      `COEP is ${coepValue}, but the page is not cross-origin isolated: that also needs \`Cross-Origin-Opener-Policy: same-origin\`${isolationOff ? ', and Permissions-Policy turns cross-origin-isolated off' : ''}. Without it, SharedArrayBuffer and precise timers stay off.`,
      'Add `Cross-Origin-Opener-Policy: same-origin` if the page needs isolation; otherwise COEP only costs you embeds.',
      ['isolation', 'mdnIsolated']);
  }
  note('Cross-origin isolation', isolated ? 'on' : 'off', isolated ? `COOP same-origin with COEP ${coepValue}, so SharedArrayBuffer is available.` : 'Only pages that need SharedArrayBuffer or precise timers need it.', ['isolation', 'mdnIsolated']);
  const corpRaw = get('cross-origin-resource-policy');
  if (corpRaw != null) {
    if (!['same-origin', 'same-site', 'cross-origin'].includes(corpRaw.trim())) {
      add('corp-ignored', 'check', `Cross-Origin-Resource-Policy: ${corpRaw} is ignored`,
        'The value must be exactly same-origin, same-site or cross-origin, in lower case, sent once. Anything else counts as no header, so other sites can still embed this response.',
        'Send one header with one of the three values.',
        ['corp', 'corpCheck']);
    } else note('Cross-Origin-Resource-Policy', 'set', `${corpRaw.trim()}: ${corpRaw.trim() === 'cross-origin' ? 'any site may embed this response' : `only ${corpRaw.trim() === 'same-origin' ? 'this origin' : 'this site'} may load it with no-cors requests such as images and scripts`}.`, ['corp']);
  } else note('Cross-Origin-Resource-Policy', 'missing', 'Other sites can load this response as an image, script or media file. It matters most for private files.', ['corp']);

  findings.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
  return {
    status: read.status,
    statusText: read.statusText,
    responses: read.responses,
    earlier: read.earlier,
    headerCount: list.length,
    skipped: read.skipped.slice(0, 20),
    skippedCount: read.skipped.length,
    folded: read.folded,
    csp,
    cookies: cookies.map((c) => (c.ignored ? c : { ...c, value: undefined })),
    findings,
    notes,
  };
}

function allowlist(v) {
  if (v.type === 'list') {
    if (!v.items.length) return 'off everywhere';
    if (v.items.some((x) => x.type === 'token' && x.value === '*')) return 'any origin';
    return v.items.map((x) => (x.type === 'token' && x.value === 'self' ? 'self' : x.type === 'string' ? x.value : `${x.value} (not an origin)`)).join(', ');
  }
  if (v.type === 'token' && v.value === '*') return 'any origin';
  if (v.type === 'token' && v.value === 'self') return 'self';
  return `${v.value} (put origins in parentheses)`;
}

function decodedLength(b64) {
  const clean = b64.replace(/=+$/, '');
  return Math.floor((clean.length * 6) / 8);
}

export function buildStrictCsp({ mode = 'nonce', strictDynamic = true, fallbacks = false, reportOnly = false, hashes = [] } = {}) {
  const script = mode === 'hash' ? (hashes.length ? hashes.map((h) => `'sha256-${h}'`) : ["'sha256-{HASHED_INLINE_SCRIPT}'"]) : ["'nonce-{RANDOM}'"];
  if (strictDynamic) script.push("'strict-dynamic'");
  if (strictDynamic && fallbacks) script.push('https:', "'unsafe-inline'");
  return {
    name: reportOnly ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy',
    value: `script-src ${script.join(' ')}; object-src 'none'; base-uri 'none';`,
  };
}

export async function sha256(text) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
