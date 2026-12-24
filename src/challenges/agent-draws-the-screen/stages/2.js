import { start } from 'casebook/agent';

const screen = document.querySelector('#screen');
const news = document.querySelector('#news');
const parts = new Map();
const data = new Map();
let seen = new Set();
let ready = false;

const isText = (v) => typeof v === 'string';
const isFlag = (v) => v === undefined || typeof v === 'boolean';
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isBound = (v) => isObject(v) && Object.keys(v).length === 1 && isText(v.$);
const isTexts = (v) => Array.isArray(v) && v.every(isText);
const only = (props, names) => isObject(props) && Object.keys(props).every((name) => names.includes(name));
const isItem = (item) => only(item, ['label', 'value']) && isText(item.label) && Number.isFinite(item.value) && item.value >= 0;
const https = (url) => isText(url) && URL.canParse(url) && new URL(url).protocol === 'https:';
const say = (v) => {
  const value = isBound(v) ? data.get(v.$) : v;
  if (isText(value)) return value;
  return Number.isFinite(value) ? String(value) : '\u00a0';
};

function tag(name, text, className) {
  const el = document.createElement(name);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}

const makers = Object.create(null);

makers.stack = {
  check: (p) => only(p, ['across']) && isFlag(p.across) && p,
  make: (p) => tag('div', undefined, p.across ? 'stack across' : 'stack'),
};

makers.text = {
  check: (p) => only(p, ['text', 'heading', 'link']) && (isText(p.text) || isBound(p.text)) && isFlag(p.heading)
    && (p.link === undefined || https(p.link)) && p,
  make(p) {
    const el = tag(p.heading ? 'h2' : 'p');
    if (!p.link) el.textContent = say(p.text);
    else {
      const link = tag('a', say(p.text));
      link.href = p.link;
      el.append(link);
    }
    return el;
  },
};

makers.metric = {
  check: (p) => only(p, ['label', 'value']) && (isText(p.label) || isBound(p.label))
    && (isText(p.value) || isBound(p.value) || Number.isFinite(p.value)) && p,
  make(p) {
    const el = tag('div', undefined, 'metric');
    el.append(tag('span', say(p.label)), tag('b', say(p.value)));
    return el;
  },
};

makers.table = {
  check: (p) => only(p, ['head', 'rows']) && isTexts(p.head) && p.head.length > 0 && Array.isArray(p.rows) && p.rows.every(isTexts) && p,
  make(p) {
    const row = (cells, kind) => {
      const tr = tag('tr');
      tr.append(...cells.map((cell) => tag(kind, cell)));
      return tr;
    };
    const head = tag('thead');
    head.append(row(p.head, 'th'));
    const body = tag('tbody');
    body.append(...p.rows.map((cells) => row(cells, 'td')));
    const el = tag('table');
    el.append(head, body);
    return el;
  },
};

makers.bars = {
  check: (p) => only(p, ['label', 'items']) && isText(p.label) && Array.isArray(p.items) && p,
  make(p) {
    const items = p.items.filter(isItem);
    const most = Math.max(1, ...items.map((item) => item.value));
    const list = tag('ul');
    for (const item of items) {
      const bar = tag('div', undefined, 'bar');
      bar.style.width = `${(item.value / most) * 100}%`;
      const li = tag('li', `${item.label}: ${item.value}`);
      li.append(bar);
      list.append(li);
    }
    const el = tag('div', undefined, 'bars');
    el.append(tag('p', p.label), list);
    return el;
  },
};

makers.field = {
  check: (p) => only(p, ['label', 'key', 'options']) && isText(p.label) && p.label.trim() !== '' && isText(p.key)
    && (p.options === undefined || isTexts(p.options)) && p,
  make(p) {
    const control = tag(p.options ? 'select' : 'input');
    if (!p.options) control.type = 'text';
    else {
      control.append(...['', ...p.options].map((value) => {
        const option = tag('option', value || 'Choose one');
        option.value = value;
        return option;
      }));
    }
    const value = data.get(p.key);
    control.value = isText(value) ? value : '';
    const label = tag('label');
    label.append(tag('span', p.label), control);
    return label;
  },
};

makers.button = {
  check: (p) => only(p, ['label', 'action']) && isText(p.label) && ['book', 'refine', 'dismiss'].includes(p.action) && p,
  make(p) {
    const el = tag('button', p.label);
    el.type = 'button';
    return el;
  },
};

function skip(part, why) {
  console.warn(`Left out ${String(part.id).slice(0, 80)}: ${why}`);
  return null;
}

function build(part) {
  const maker = makers[part.type];
  if (!maker) return skip(part, 'a type this page does not know');
  const props = maker.check(part.props ?? {});
  if (!props) return skip(part, 'props that do not fit its type');
  return maker.make(props, part);
}

function waiting() {
  const el = tag('div', undefined, 'waiting');
  el.setAttribute('aria-hidden', 'true');
  return el;
}

function draw(id) {
  if (seen.has(id)) return null;
  const part = parts.get(id);
  if (!part) return ready ? null : waiting();
  seen.add(id);
  const el = build(part);
  if (el && part.type === 'stack') el.append(...(isTexts(part.children) ? part.children : []).map(draw).filter(Boolean));
  return el;
}

function take(message) {
  if (message?.op === 'put') parts.set(message.id, message);
  if (message?.op === 'data') data.set(message.key, message.value);
  if (message?.op === 'ready' && !ready) {
    ready = true;
    news.textContent = 'Screen ready';
  }
  seen = new Set();
  screen.replaceChildren(...[draw('root')].filter(Boolean));
}

document.querySelector('#go').addEventListener('click', async () => {
  parts.clear();
  data.clear();
  ready = false;
  news.textContent = '';
  screen.replaceChildren();
  for await (const event of start({ text: 'Find me a bike' })) {
    if (event.type === 'CUSTOM' && event.name === 'screen') take(event.value);
  }
});
