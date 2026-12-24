export const ORDER = ['parse-error', 'missing-other', 'missing-category', 'select-other', 'unused-category'];
const CATS = ['zero', 'one', 'two', 'few', 'many', 'other'];
const NUMBERS = [0, 1, 2, 3, 4, 5, 11, 12, 21, 22, 25, 101, 1.5];

class Parser {
  constructor(src) {
    this.s = src;
    this.i = 0;
  }
  fail(msg, at = this.i) {
    throw new Error(`${msg} at character ${at + 1}.`);
  }
  ws() {
    while (/\s/.test(this.s[this.i] || '')) this.i++;
  }
  word() {
    this.ws();
    const m = /^[^\s{},]+/.exec(this.s.slice(this.i));
    if (!m) this.fail('Expected a name');
    this.i += m[0].length;
    return m[0];
  }
  message(inPlural, depth) {
    const out = [];
    let text = '';
    const flush = () => {
      if (text) out.push({ type: 'text', value: text });
      text = '';
    };
    while (this.i < this.s.length) {
      const c = this.s[this.i];
      if (c === "'") {
        const next = this.s[this.i + 1];
        if (next === "'") {
          text += "'";
          this.i += 2;
        } else if (next === '{' || next === '}' || (inPlural && next === '#')) {
          this.i++;
          while (this.i < this.s.length) {
            if (this.s[this.i] === "'") {
              if (this.s[this.i + 1] === "'") {
                text += "'";
                this.i += 2;
                continue;
              }
              this.i++;
              break;
            }
            text += this.s[this.i++];
          }
        } else {
          text += "'";
          this.i++;
        }
      } else if (c === '{') {
        flush();
        out.push(this.argument(depth));
      } else if (c === '}') {
        if (depth === 0) this.fail('A } with no { before it');
        break;
      } else if (c === '#' && inPlural) {
        flush();
        out.push({ type: 'pound' });
        this.i++;
      } else {
        text += c;
        this.i++;
      }
    }
    flush();
    return out;
  }
  argument(depth) {
    const open = this.i;
    this.i++;
    const name = this.word();
    this.ws();
    if (this.s[this.i] === '}') {
      this.i++;
      return { type: 'arg', name };
    }
    if (this.s[this.i] !== ',') this.fail(this.i >= this.s.length ? 'This { is never closed' : 'Expected , or }', this.i >= this.s.length ? open : this.i);
    this.i++;
    const format = this.word();
    this.ws();
    if (format === 'plural' || format === 'selectordinal' || format === 'select') {
      if (this.s[this.i] !== ',') this.fail(`Expected , after ${format}`);
      this.i++;
      this.ws();
      let offset = 0;
      if (format !== 'select' && this.s.startsWith('offset:', this.i)) {
        this.i += 7;
        offset = Number(this.word());
        if (!Number.isFinite(offset)) this.fail('The offset must be a number');
      }
      const options = {};
      for (;;) {
        this.ws();
        if (this.i >= this.s.length) this.fail('This { is never closed', open);
        if (this.s[this.i] === '}') break;
        const key = this.word();
        this.ws();
        if (this.s[this.i] !== '{') this.fail(`Expected { after ${key}`);
        this.i++;
        options[key] = this.message(format !== 'select', depth + 1);
        if (this.s[this.i] !== '}') this.fail(`Expected } to close ${key}`, this.i);
        this.i++;
      }
      this.i++;
      return format === 'select' ? { type: 'select', name, options } : { type: format, name, offset, options };
    }
    let style = null;
    if (this.s[this.i] === ',') {
      this.i++;
      let level = 0;
      const start = this.i;
      while (this.i < this.s.length && (this.s[this.i] !== '}' || level > 0)) {
        if (this.s[this.i] === '{') level++;
        if (this.s[this.i] === '}') level--;
        this.i++;
      }
      style = this.s.slice(start, this.i).trim();
    }
    if (this.s[this.i] !== '}') this.fail('This { is never closed', open);
    this.i++;
    return style ? { type: 'arg', name, format, style } : { type: 'arg', name, format };
  }
}

export function parse(src) {
  return new Parser(String(src)).message(false, 0);
}

const quoteText = (t, inPlural) => t.replace(/'/g, "''").replace(inPlural ? /[{}#]+/g : /[{}]+/g, (m) => `'${m}'`);

export function serialize(ast, inPlural = false) {
  return ast.map((n) => {
    if (n.type === 'text') return quoteText(n.value, inPlural);
    if (n.type === 'pound') return '#';
    if (n.type === 'arg') return `{${n.name}${n.format ? `, ${n.format}` : ''}${n.style ? `, ${n.style}` : ''}}`;
    const opts = Object.entries(n.options).map(([k, v]) => `${k} {${serialize(v, n.type !== 'select')}}`).join(' ');
    return `{${n.name}, ${n.type}, ${n.offset ? `offset:${n.offset} ` : ''}${opts}}`;
  }).join('');
}

const rulesFor = (locale, type) => new Intl.PluralRules(locale, { type: type === 'selectordinal' ? 'ordinal' : 'cardinal' });

export function format(ast, values, locale, pound = null) {
  const nf = new Intl.NumberFormat(locale);
  return ast.map((n) => {
    if (n.type === 'text') return n.value;
    if (n.type === 'pound') return pound == null ? '#' : nf.format(pound);
    const v = values[n.name];
    if (n.type === 'arg') return v == null ? `{${n.name}}` : n.format === 'number' ? nf.format(Number(v)) : String(v);
    if (n.type === 'select') return format(n.options[v] || n.options.other || [], values, locale, pound);
    const num = Number(v ?? 0);
    const exact = n.options[`=${num}`];
    const cat = rulesFor(locale, n.type).select(num - n.offset);
    return format(exact || n.options[cat] || n.options.other || [], values, locale, num - n.offset);
  }).join('');
}

function walk(ast, fn) {
  for (const n of ast) {
    fn(n);
    if (n.options) for (const v of Object.values(n.options)) walk(v, fn);
  }
}

export function check(ast, locale) {
  const out = [];
  walk(ast, (n) => {
    if (n.type === 'select') {
      if (!n.options.other) out.push({ id: 'select-other', arg: n.name });
      return;
    }
    if (n.type !== 'plural' && n.type !== 'selectordinal') return;
    const type = n.type === 'plural' ? 'cardinal' : 'ordinal';
    const need = rulesFor(locale, n.type).resolvedOptions().pluralCategories;
    const keys = Object.keys(n.options).filter((k) => !k.startsWith('='));
    if (!n.options.other) out.push({ id: 'missing-other', arg: n.name, type });
    const missing = CATS.filter((c) => c !== 'other' && need.includes(c) && !keys.includes(c));
    if (missing.length) out.push({ id: 'missing-category', arg: n.name, type, missing });
    const unused = keys.filter((k) => !need.includes(k));
    if (unused.length) out.push({ id: 'unused-category', arg: n.name, type, unused });
  });
  return out;
}

export function examples(ast, locale) {
  let plural = null;
  walk(ast, (n) => {
    if (!plural && (n.type === 'plural' || n.type === 'selectordinal')) plural = n;
  });
  if (!plural) return null;
  const rules = rulesFor(locale, plural.type);
  return NUMBERS.map((num) => {
    const exact = plural.options[`=${num}`];
    const category = exact ? `=${num}` : rules.select(num - plural.offset);
    return { n: num, category, fallback: !exact && !plural.options[category], text: format(ast, { [plural.name]: num }, locale) };
  });
}

// IBM's averages for English into European languages, as the W3C quotes them; the low end of each range.
export function growth(chars) {
  return chars <= 10 ? 2 : chars <= 20 ? 1.8 : chars <= 30 ? 1.6 : chars <= 50 ? 1.4 : chars <= 70 ? 1.51 : 1.3;
}

const ACCENT = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c, i) => [c, [...'åƀçðéƒĝĥîĵķļɱñöþǫŕšţûṽŵẋýžÅƁÇÐÉƑĜĤÎĴĶĻṀÑÖÞǪŔŠŢÛṼŴẊÝŽ'][i]]));
const PAD = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
// Tags such as <b> and entities such as &amp; keep their letters.
const accent = (t) => t.replace(/<[^>]*>|&[a-z#0-9]+;|[a-zA-Z]/g, (m) => (m.length === 1 ? ACCENT[m] : m));

function textLength(ast) {
  let n = 0;
  walk(ast, (x) => {
    if (x.type === 'text') n += x.value.replace(/<[^>]*>/g, '').length;
  });
  return n;
}

function mapText(ast, fn) {
  return ast.map((n) => (n.type === 'text' ? { ...n, value: fn(n.value) } : n.options ? { ...n, options: Object.fromEntries(Object.entries(n.options).map(([k, v]) => [k, mapText(v, fn)])) } : n));
}

export function pseudo(ast, { mode, factor } = {}) {
  if (mode === 'ar-XB') return serialize(mapText(ast, (t) => `\u202E${t}\u202C`));
  const len = textLength(ast);
  const target = Math.ceil(len * (factor || growth(len)));
  const pad = [];
  for (let i = 0, extra = target - len - 2; extra > 0; i++) {
    const w = PAD[i % PAD.length];
    pad.push(w);
    extra -= w.length + 1;
  }
  const body = mapText(ast, accent);
  return serialize([{ type: 'text', value: '[' }, ...body, { type: 'text', value: `${pad.length ? ` ${pad.join(' ')}` : ''}]` }]);
}

function flatten(obj, prefix, out) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out.push([key, v]);
    else if (v && typeof v === 'object') flatten(v, key, out);
  }
  return out;
}

export function readStrings(text) {
  const t = String(text).trim();
  if (!t) throw new Error('Paste a strings file or a message first.');
  if (t.startsWith('{') && t.includes('"')) {
    try {
      const data = JSON.parse(t);
      if (data && typeof data === 'object' && !Array.isArray(data)) return { kind: 'json', entries: flatten(data, '', []), data };
    } catch {
      // Not JSON: an ICU message can start with { too.
    }
  }
  const lines = t.split(/\r?\n/).filter((l) => l.trim() && !/^\s*[#!]/.test(l));
  if (lines.length && lines.every((l) => /^\s*[\w.-]+\s*=/.test(l))) {
    return { kind: 'lines', entries: lines.map((l) => {
      const at = l.indexOf('=');
      return [l.slice(0, at).trim(), l.slice(at + 1).trim()];
    }) };
  }
  return { kind: 'one', entries: [['message', t]] };
}

function replace(obj, prefix, map) {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') return [k, map.has(key) ? map.get(key) : v];
    if (v && typeof v === 'object' && !Array.isArray(v)) return [k, replace(v, key, map)];
    return [k, v];
  }));
}

export function writeStrings(read, map) {
  if (read.kind === 'json') return JSON.stringify(replace(read.data, '', map), null, 2);
  if (read.kind === 'lines') return read.entries.map(([k, v]) => `${k} = ${map.has(k) ? map.get(k) : v}`).join('\n');
  return map.get('message') ?? read.entries[0][1];
}
