const b64url = (s, part) => {
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(s)) throw new Error(`The ${part} is not base64url-encoded JSON, so this is not a JWT.`);
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '') + '='.repeat((4 - (s.replace(/=+$/, '').length % 4)) % 4));
  try {
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
  } catch {
    throw new Error(`The ${part} is not base64url-encoded JSON, so this is not a JWT.`);
  }
};

export function decodeJwt(text, now = Date.now()) {
  const parts = String(text).trim().replace(/^Bearer\s+/i, '').replace(/\s+/g, '').split('.');
  if (parts.length === 5) throw new Error('This is an encrypted JWT (JWE): only the holder of the key can read its payload.');
  if (parts.length !== 3) throw new Error(`A JWT has three parts separated by dots: header, payload and signature. This has ${parts.length}.`);
  const header = b64url(parts[0], 'header');
  const payload = b64url(parts[1], 'payload');
  const times = ['iat', 'nbf', 'exp'].filter((c) => typeof payload[c] === 'number').map((claim) => ({ claim, iso: new Date(payload[claim] * 1000).toISOString() }));
  const findings = [];
  if (String(header.alg).toLowerCase() === 'none') findings.push({ id: 'alg-none', text: 'The algorithm is "none": the token is not signed, so a server that accepts it accepts anything anyone writes.' });
  else if (!parts[2]) findings.push({ id: 'unsigned', text: 'The signature part is empty.' });
  if (typeof payload.exp === 'number' && payload.exp * 1000 < now) findings.push({ id: 'expired', text: `It expired at ${new Date(payload.exp * 1000).toISOString()}.` });
  if (typeof payload.nbf === 'number' && payload.nbf * 1000 > now) findings.push({ id: 'not-yet', text: `It is not valid until ${new Date(payload.nbf * 1000).toISOString()}.` });
  if (payload.exp === undefined) findings.push({ id: 'no-exp', text: 'There is no exp claim, so this token never expires: a stolen copy works for as long as the key does.' });
  findings.push({ id: 'storage', text: 'Decoding is not verifying: anyone can read these fields, and change them, without the key. Check the signature on the server. If this token is kept in localStorage, any script on the page can read it too.' });
  return { header, payload, times, findings };
}

function shellWords(s) {
  if (/\^"/.test(s) || /\^\r?\n/.test(s)) throw new Error('This looks like a command copied for Windows cmd. In DevTools, use Copy as cURL (bash).');
  const out = [];
  const unclosed = () => new Error('A quote in the command is never closed.');
  const ansi = { n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"' };
  let cur = null;
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '\\' && (s[i + 1] === '\n' || (s[i + 1] === '\r' && s[i + 2] === '\n'))) {
      i += s[i + 1] === '\r' ? 3 : 2;
    } else if (/\s/.test(c)) {
      if (cur !== null) out.push(cur);
      cur = null;
      i++;
    } else if (c === "'") {
      const j = s.indexOf("'", i + 1);
      if (j < 0) throw unclosed();
      cur = (cur ?? '') + s.slice(i + 1, j);
      i = j + 1;
    } else if (c === '$' && s[i + 1] === "'") {
      cur ??= '';
      for (i += 2; s[i] !== "'"; ) {
        if (i >= s.length) throw unclosed();
        if (s[i] !== '\\') cur += s[i++];
        else if (s[i + 1] in ansi) (cur += ansi[s[i + 1]]), (i += 2);
        else if (s[i + 1] === 'x') (cur += String.fromCharCode(parseInt(s.slice(i + 2, i + 4), 16))), (i += 4);
        else if (s[i + 1] === 'u') (cur += String.fromCharCode(parseInt(s.slice(i + 2, i + 6), 16))), (i += 6);
        else (cur += s[i + 1]), (i += 2);
      }
      i++;
    } else if (c === '"') {
      cur ??= '';
      for (i++; s[i] !== '"'; ) {
        if (i >= s.length) throw unclosed();
        if (s[i] === '\\' && '"\\$`\n'.includes(s[i + 1])) (cur += s[i + 1] === '\n' ? '' : s[i + 1]), (i += 2);
        else cur += s[i++];
      }
      i++;
    } else if (c === '\\') {
      cur = (cur ?? '') + (s[i + 1] ?? '');
      i += 2;
    } else {
      cur = (cur ?? '') + c;
      i++;
    }
  }
  if (cur !== null) out.push(cur);
  return out;
}

const VALUE = { '-X': 'request', '--request': 'request', '-H': 'header', '--header': 'header', '-d': 'data', '--data': 'data', '--data-raw': 'data', '--data-binary': 'data', '--data-ascii': 'data', '--data-urlencode': 'data', '--json': 'json', '-F': 'form', '--form': 'form', '-u': 'user', '--user': 'user', '-b': 'cookie', '--cookie': 'cookie', '-A': 'agent', '--user-agent': 'agent', '-e': 'referer', '--referer': 'referer', '--url': 'url', '-o': 'skip', '--output': 'skip', '-m': 'skip', '--max-time': 'skip', '--connect-timeout': 'skip', '-w': 'skip', '--write-out': 'skip', '--retry': 'skip' };
const FORBIDDEN = new Set(['accept-charset', 'accept-encoding', 'access-control-request-headers', 'access-control-request-method', 'connection', 'content-length', 'cookie', 'cookie2', 'date', 'dnt', 'expect', 'host', 'keep-alive', 'origin', 'referer', 'set-cookie', 'te', 'trailer', 'transfer-encoding', 'upgrade', 'via']);
const SAFE_HEADERS = new Set(['accept', 'accept-language', 'content-language', 'content-type', 'range']);
const SAFE_TYPES = new Set(['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain']);
const utf8b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const q = (s) => JSON.stringify(s);

export function curlToFetch(cmd) {
  const args = shellWords(String(cmd).trim());
  if (args[0] !== 'curl') throw new Error('Paste a command that starts with curl.');
  const o = { headers: [], data: [], form: [], ignored: [], get: false, head: false };
  for (let i = 1; i < args.length; i++) {
    let a = args[i];
    let v;
    if (a.startsWith('--') && a.includes('=') && VALUE[a.slice(0, a.indexOf('='))]) [a, v] = [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)];
    else if (/^-[A-Za-z]./.test(a) && VALUE[a.slice(0, 2)]) [a, v] = [a.slice(0, 2), a.slice(2)];
    const kind = VALUE[a];
    if (kind) {
      v ??= args[++i] ?? '';
      if (kind === 'header') {
        const at = v.indexOf(':');
        if (at > 0) o.headers.push([v.slice(0, at).trim(), v.slice(at + 1).trim()]);
      } else if (kind === 'data') o.data.push(v);
      else if (kind === 'form') o.form.push(v);
      else if (kind === 'skip') o.ignored.push(`${a} ${v}`);
      else o[kind] = v;
    } else if (a === '-G' || a === '--get') o.get = true;
    else if (a === '-I' || a === '--head') o.head = true;
    else if (a.startsWith('-')) o.ignored.push(a);
    else o.url ??= a;
  }
  if (!o.url) throw new Error('There is no address in this command.');
  const findings = [];
  const has = (n) => o.headers.some(([k]) => k.toLowerCase() === n);
  if (o.user) o.headers.push(['authorization', `Basic ${utf8b64(o.user)}`]);
  if (o.agent) o.headers.push(['user-agent', o.agent]);
  if (o.json !== undefined) {
    o.data.push(o.json);
    if (!has('content-type')) o.headers.push(['content-type', 'application/json']);
    if (!has('accept')) o.headers.push(['accept', 'application/json']);
  }
  let url = o.url;
  if (o.get && o.data.length) {
    url += (url.includes('?') ? '&' : '?') + o.data.join('&');
    o.data = [];
  }
  if (o.data.length && !has('content-type')) o.headers.push(['content-type', 'application/x-www-form-urlencoded']);
  let referrer = o.referer;
  let cookie = o.cookie;
  const dropped = [];
  const headers = o.headers.filter(([k, v]) => {
    const n = k.toLowerCase();
    if (n === 'referer') referrer = v;
    if (n === 'cookie') cookie = v;
    if (o.form.length && n === 'content-type') {
      findings.push({ id: 'boundary', text: 'The Content-Type header is left out: with FormData the browser writes it, with the boundary the body needs.' });
      return false;
    }
    if (FORBIDDEN.has(n) || n.startsWith('sec-') || n.startsWith('proxy-')) return !dropped.push(n);
    return true;
  });
  const method = (o.request || (o.head ? 'HEAD' : o.data.length || o.form.length ? 'POST' : 'GET')).toUpperCase();
  const pre = [];
  let body;
  if (o.form.length) {
    pre.push('const body = new FormData();');
    for (const f of o.form) {
      const at = f.indexOf('=');
      const [k, v] = at < 0 ? [f, ''] : [f.slice(0, at), f.slice(at + 1)];
      if (v.startsWith('@')) {
        pre.push(`// body.append(${q(k)}, fileInput.files[0]); was ${v}`);
        findings.push({ id: 'file', text: `A file field (${v}) cannot be read from the command: append a File from an <input type="file"> in its place.` });
      } else pre.push(`body.append(${q(k)}, ${q(v)});`);
    }
    body = 'body';
  } else if (o.data.length) {
    const raw = o.data.join('&');
    const type = headers.find(([k]) => k.toLowerCase() === 'content-type')?.[1] || '';
    let parsed;
    try {
      parsed = /json/i.test(type) ? JSON.parse(raw) : undefined;
    } catch {}
    body = parsed !== undefined ? `JSON.stringify(${JSON.stringify(parsed, null, 2).replace(/\n/g, '\n  ')})` : q(raw);
  }
  const opts = [];
  if (method !== 'GET') opts.push(`  method: ${q(method)}`);
  if (headers.length) opts.push(`  headers: {\n${headers.map(([k, v]) => `    ${q(k)}: ${q(v)}`).join(',\n')}\n  }`);
  if (body) opts.push(body === 'body' ? '  body' : `  body: ${body}`);
  if (referrer) opts.push(`  referrer: ${q(referrer)}`);
  if (cookie) opts.push('  credentials: "include"');
  const call = opts.length ? `const response = await fetch(${q(url)}, {\n${opts.join(',\n')}\n});` : `const response = await fetch(${q(url)});`;
  if (dropped.length) findings.unshift({ id: 'dropped', text: `The browser sets these itself, so fetch leaves them out: ${dropped.join(', ')}.${dropped.includes('referer') ? ' The referer became the referrer option.' : ''}` });
  if (cookie) findings.push({ id: 'cookie', text: 'fetch cannot send a Cookie header. With credentials: "include", the browser sends the cookies it holds for that site, if the server allows it.' });
  const secret = headers.filter(([k]) => /^(authorization|x-api-key|api-key|x-auth-token)$/i.test(k)).map(([k]) => k.toLowerCase());
  if (secret.length || cookie) findings.push({ id: 'credential', text: `This command carries a credential (${[...secret, ...(cookie ? ['cookie'] : [])].join(', ')}). Anyone who sees it can use it: rotate it if it was pasted somewhere shared.` });
  const why = headers.filter(([k, v]) => {
    const n = k.toLowerCase();
    return !SAFE_HEADERS.has(n) || (n === 'content-type' && !SAFE_TYPES.has(v.split(';')[0].trim().toLowerCase()));
  }).map(([k, v]) => (k.toLowerCase() === 'content-type' ? `${k}: ${v}` : k.toLowerCase()));
  if (!['GET', 'HEAD', 'POST'].includes(method)) why.unshift(`method ${method}`);
  if (why.length) findings.push({ id: 'preflight', text: `Sent from another origin, this request waits for a preflight OPTIONS request first, because of: ${why.join(', ')}.` });
  return { code: [...pre, call].join('\n'), findings, ignored: o.ignored };
}

const kindOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
const step = (path, k) => (typeof k === 'number' ? `${path}[${k}]` : /^[A-Za-z_$][\w$]*$/.test(k) ? `${path}.${k}` : `${path}[${JSON.stringify(k)}]`);

// ponytail: recursive, so nesting deeper than a few thousand levels overflows the stack.
export function diffJson(a, b, path = '$', out = [], limit = 2000) {
  if (out.length >= limit) return out;
  const ka = kindOf(a);
  if (ka !== kindOf(b)) out.push({ kind: 'type', path, before: a, after: b });
  else if (ka === 'array') {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (i >= b.length) out.push({ kind: 'removed', path: step(path, i), before: a[i] });
      else if (i >= a.length) out.push({ kind: 'added', path: step(path, i), after: b[i] });
      else diffJson(a[i], b[i], step(path, i), out, limit);
    }
  } else if (ka === 'object') {
    for (const k of Object.keys(a)) {
      if (Object.hasOwn(b, k)) diffJson(a[k], b[k], step(path, k), out, limit);
      else out.push({ kind: 'removed', path: step(path, k), before: a[k] });
    }
    for (const k of Object.keys(b)) if (!Object.hasOwn(a, k)) out.push({ kind: 'added', path: step(path, k), after: b[k] });
  } else if (a !== b) out.push({ kind: 'changed', path, before: a, after: b });
  return out.slice(0, limit);
}

function shape(v) {
  if (v === null) return { k: 'null' };
  if (Array.isArray(v)) return { k: 'arr', of: v.reduce((acc, x) => (acc ? merge(acc, shape(x)) : shape(x)), null) };
  if (typeof v === 'object') return { k: 'obj', f: new Map(Object.entries(v).map(([key, x]) => [key, { t: shape(x), opt: false }])) };
  return { k: typeof v };
}

function merge(a, b) {
  const out = [];
  for (const t of [...(a.k === 'union' ? a.items : [a]), ...(b.k === 'union' ? b.items : [b])]) {
    const at = out.findIndex((o) => o.k === t.k);
    if (at < 0) out.push(t);
    else if (t.k === 'obj') {
      const x = out[at];
      const f = new Map();
      for (const [key, e] of x.f) f.set(key, t.f.has(key) ? { t: merge(e.t, t.f.get(key).t), opt: e.opt || t.f.get(key).opt } : { ...e, opt: true });
      for (const [key, e] of t.f) if (!x.f.has(key)) f.set(key, { ...e, opt: true });
      out[at] = { k: 'obj', f };
    } else if (t.k === 'arr') out[at] = { k: 'arr', of: out[at].of && t.of ? merge(out[at].of, t.of) : out[at].of || t.of };
  }
  return out.length === 1 ? out[0] : { k: 'union', items: out };
}

const pascal = (s) => {
  const p = String(s).replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')).replace(/^./, (c) => c.toUpperCase());
  return /^[0-9]/.test(p) ? `T${p}` : p;
};
// ponytail: naive singular, "statuses" becomes "Statuse"; rename by hand.
const singular = (s) => String(s).replace(/ies$/, 'y').replace(/([^s])s$/, '$1');

export function jsonToTs(value, rootName = 'Root') {
  const decls = [];
  const used = new Set();
  const nameFor = (hint) => {
    const base = pascal(hint) || 'Item';
    let n = base;
    for (let i = 2; used.has(n); i++) n = `${base}${i}`;
    used.add(n);
    return n;
  };
  const emit = (t, hint) => {
    if (t.k === 'obj') {
      const name = nameFor(hint);
      const at = decls.push('') - 1;
      const body = [...t.f].map(([key, e]) => `  ${/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)}${e.opt ? '?' : ''}: ${emit(e.t, key)};`);
      decls[at] = `export interface ${name} {\n${body.join('\n')}\n}\n`;
      return name;
    }
    if (t.k === 'arr') return t.of ? (t.of.k === 'union' ? `(${emit(t.of, singular(hint))})[]` : `${emit(t.of, singular(hint))}[]`) : 'unknown[]';
    if (t.k === 'union') return t.items.map((x) => emit(x, hint)).join(' | ');
    return t.k;
  };
  const root = shape(value);
  if (root.k === 'obj') emit(root, rootName);
  else {
    const name = nameFor(rootName);
    const at = decls.push('') - 1;
    decls[at] = `export type ${name} = ${emit(root, singular(rootName))};\n`;
  }
  return decls.join('\n');
}

const RENAME = { 'accept-charset': 'acceptCharset', accesskey: 'accessKey', allowfullscreen: 'allowFullScreen', autocapitalize: 'autoCapitalize', autocomplete: 'autoComplete', autofocus: 'autoFocus', autoplay: 'autoPlay', cellpadding: 'cellPadding', cellspacing: 'cellSpacing', charset: 'charSet', class: 'className', colspan: 'colSpan', contenteditable: 'contentEditable', crossorigin: 'crossOrigin', datetime: 'dateTime', enctype: 'encType', enterkeyhint: 'enterKeyHint', fetchpriority: 'fetchPriority', for: 'htmlFor', formaction: 'formAction', formnovalidate: 'formNoValidate', frameborder: 'frameBorder', hreflang: 'hrefLang', 'http-equiv': 'httpEquiv', inputmode: 'inputMode', itemprop: 'itemProp', maxlength: 'maxLength', minlength: 'minLength', nomodule: 'noModule', novalidate: 'noValidate', playsinline: 'playsInline', popovertarget: 'popoverTarget', readonly: 'readOnly', referrerpolicy: 'referrerPolicy', rowspan: 'rowSpan', spellcheck: 'spellCheck', srcdoc: 'srcDoc', srclang: 'srcLang', srcset: 'srcSet', tabindex: 'tabIndex', usemap: 'useMap' };
const BOOL = new Set(['allowfullscreen', 'async', 'autofocus', 'autoplay', 'checked', 'controls', 'default', 'defer', 'disabled', 'formnovalidate', 'hidden', 'inert', 'ismap', 'itemscope', 'loop', 'multiple', 'muted', 'nomodule', 'novalidate', 'open', 'playsinline', 'readonly', 'required', 'reversed', 'selected']);
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const camel = (s) => s.replace(/[-:]([a-z])/g, (_, c) => c.toUpperCase());
const jsxText = (s) => s.replace(/[{}<>]|&(?=#?\w+;)/g, (c) => `{${JSON.stringify(c)}}`);

function styleObject(css) {
  const parts = css.split(';').map((d) => d.trim()).filter(Boolean).map((d) => {
    const at = d.indexOf(':');
    const prop = d.slice(0, at).trim();
    const key = prop.startsWith('--') ? JSON.stringify(prop) : camel(prop.replace(/^-(webkit|moz|ms|o)-/, (_, v) => `${v[0].toUpperCase()}${v.slice(1)}-`)).replace(/^ms/, 'ms');
    return `${key}: ${JSON.stringify(d.slice(at + 1).trim())}`;
  });
  return `{{ ${parts.join(', ')} }}`;
}

export function toJsx(nodes) {
  const findings = [];
  const note = (id, text) => findings.push({ id, text });
  const attrs = (n, extra = []) => {
    const out = [];
    const custom = n.name.includes('-');
    for (const [k, v] of [...n.attrs, ...extra]) {
      const low = k.toLowerCase();
      if (/^on/.test(low)) {
        note('inline-handler', `${low}="${v}" on <${n.name}> was left out: call ${v} from an ${camel(low.replace(/^on/, 'on-'))} handler instead.`);
        continue;
      }
      let name = custom ? (low === 'class' ? 'className' : k) : RENAME[low] || (/^(aria|data)-/.test(low) ? low : /[-:]/.test(k) ? camel(k) : k);
      if (!custom && (n.name === 'input' || n.name === 'textarea') && (low === 'value' || low === 'checked')) {
        name = low === 'value' ? 'defaultValue' : 'defaultChecked';
        note('default-value', `${low} on <${n.name}> became ${name}: with ${low} and no onChange, React makes the field read-only.`);
      }
      if (low === 'style') out.push(`style=${styleObject(v)}`);
      else if (BOOL.has(low) && (v === '' || v.toLowerCase() === low)) out.push(name);
      else out.push(/["\\\n]/.test(v) ? `${name}={${JSON.stringify(v)}}` : `${name}="${v}"`);
    }
    return out.length ? ` ${out.join(' ')}` : '';
  };
  const meaningful = (list) => list.filter((c) => c.type !== 'text' || c.data.trim());
  const inline = (c) => (c.type === 'text' ? jsxText(c.data.replace(/\s+/g, ' ')) : c.type === 'comment' ? `{/*${c.data.replace(/\*\//g, '* /')}*/}` : render(c, ''));
  function render(n, pad) {
    if (n.type === 'text') return pad + jsxText(n.data.trim().replace(/\s+/g, ' '));
    if (n.type === 'comment') return `${pad}{/* ${n.data.trim().replace(/\*\//g, '* /')} */}`;
    if (n.name === 'script') {
      note('script', 'A <script> was left out: in a component, load code with an import or your framework\'s script component.');
      return null;
    }
    let extra = [];
    let kids = n.children;
    if (n.name === 'select') {
      const pick = kids.find((c) => c.type === 'element' && c.name === 'option' && c.attrs.some(([k]) => k === 'selected'));
      if (pick) {
        extra = [['defaultValue', pick.attrs.find(([k]) => k === 'value')?.[1] ?? pick.children.map((c) => c.data || '').join('')]];
        kids = kids.map((c) => (c === pick ? { ...c, attrs: c.attrs.filter(([k]) => k !== 'selected') } : c));
        note('default-value', 'selected on an <option> moved to defaultValue on the <select>, which is how React picks the starting option.');
      }
    }
    if (n.name === 'textarea' && kids.length) {
      extra = [['defaultValue', kids.map((c) => c.data || '').join('')]];
      kids = [];
    }
    const open = `<${n.name}${attrs(n, extra)}`;
    const shown = meaningful(kids);
    if (!shown.length) return `${pad}${open} />`;
    if (n.name === 'pre' || n.name === 'style') return `${pad}${open}>{${n.name === 'style' ? `\`${kids.map((c) => c.data || '').join('').replace(/[`\\]|\$\{/g, (c) => `\\${c}`)}\`` : JSON.stringify(kids.map((c) => c.data || '').join(''))}}</${n.name}>`;
    if (shown.some((c) => c.type === 'text')) return `${pad}${open}>${kids.map(inline).filter((x) => x != null).join('')}</${n.name}>`;
    const inner = shown.map((c) => render(c, `${pad}  `)).filter((x) => x != null);
    return `${pad}${open}>\n${inner.join('\n')}\n${pad}</${n.name}>`;
  }
  const roots = meaningful(nodes);
  const several = roots.filter((n) => n.type !== 'comment').length !== 1 || roots.length !== 1;
  const body = roots.map((n) => render(n, several ? '  ' : '')).filter((x) => x != null);
  const sorted = [...new Map(findings.map((f) => [f.text, f])).values()];
  return { code: several ? `<>\n${body.join('\n')}\n</>` : body.join('\n'), findings: sorted };
}

const EDITOR_NS = /^(inkscape|sodipodi|sketch|serif|figma|illustrator|i|x|a|graph|krita):/;
const EDITOR_ATTR = /^(version|xml:space|enable-background|data-name|style-sheet|xmlns:(inkscape|sodipodi|sketch|serif|figma|illustrator|i|x|a|graph|krita|dc|cc|rdf))$/;

export function cleanSvg(root) {
  if (root?.type !== 'element' || root.name !== 'svg') throw new Error('This is not an SVG: it should start with an <svg> element.');
  const removed = { comments: 0, elements: [], attrs: [], emptyDefs: 0 };
  const danger = [];
  const walk = (n) => {
    if (n.type === 'comment') return (removed.comments++, null);
    if (n.type === 'text') return n.data.trim() ? n : null;
    if (n.name === 'script' || n.name === 'foreignObject') return (danger.push(`<${n.name}>`), null);
    if (n.name === 'metadata' || EDITOR_NS.test(n.name)) return (removed.elements.push(`<${n.name}>`), null);
    const attrs = n.attrs.filter(([k, v]) => {
      if (/^on/i.test(k)) return !danger.push(k.toLowerCase());
      if (/^(xlink:)?href$/.test(k) && /^\s*javascript:/i.test(v)) return !danger.push('a javascript: link');
      if (EDITOR_ATTR.test(k) || EDITOR_NS.test(k)) return !removed.attrs.push(k);
      return true;
    });
    const children = n.children.map(walk).filter(Boolean);
    if (n.name === 'defs' && !children.length) return (removed.emptyDefs++, null);
    return { ...n, attrs, children };
  };
  const tree = walk(root);
  const findings = [];
  if (danger.length) findings.push({ id: 'script', text: `Removed what can run script: ${[...new Set(danger)].join(', ')}. An SVG used as an <img> never runs it, but one put inline in the page does.` });
  const get = (k) => tree.attrs.find(([n]) => n === k)?.[1];
  if (!get('viewBox') && /^\d+(\.\d+)?$/.test(get('width') || '') && /^\d+(\.\d+)?$/.test(get('height') || '')) {
    tree.attrs.push(['viewBox', `0 0 ${get('width')} ${get('height')}`]);
    findings.push({ id: 'viewbox', text: `Added viewBox="0 0 ${get('width')} ${get('height')}", so it can scale with CSS.` });
  }
  const named = tree.children.some((c) => c.type === 'element' && c.name === 'title') || get('aria-label') || get('aria-labelledby');
  if (!named && get('aria-hidden') !== 'true') findings.push({ id: 'no-name', text: 'It has no name. If it means something, add a <title> as its first child and role="img"; if it is decoration, add aria-hidden="true".' });
  const list = [];
  if (removed.comments) list.push(`${removed.comments} ${removed.comments === 1 ? 'comment' : 'comments'}`);
  list.push(...removed.elements);
  if (removed.emptyDefs) list.push(removed.emptyDefs === 1 ? 'an empty <defs>' : `${removed.emptyDefs} empty <defs>`);
  if (removed.attrs.length) list.push(`editor attributes: ${[...new Set(removed.attrs)].join(', ')}`);
  return { tree, findings, removed: list };
}

const esc = (s, attr) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(attr ? /"/g : /$^/, '&quot;');
export function serializeSvg(n) {
  if (n.type === 'text') return esc(n.data, false);
  const a = n.attrs.map(([k, v]) => ` ${k}="${esc(v, true)}"`).join('');
  return n.children.length ? `<${n.name}${a}>${n.children.map(serializeSvg).join('')}</${n.name}>` : `<${n.name}${a}/>`;
}
