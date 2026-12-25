import { start, send } from 'casebook/agent';

const LIMITS = { parts: 200, depth: 10, text: 2000, list: 100, perFrame: 50, quiet: 5000 };
const ACTIONS = new Set(['book', 'refine', 'dismiss']);

const screen = document.querySelector('#screen');
const go = document.querySelector('#go');
const news = document.querySelector('#news');
const note = document.createElement('p');

const parts = new Map();
const data = new Map();
const entered = new Map();
const views = new Map();
const holes = new Map();
const ids = new Set();
let queue = [];
let planned = 0;
let leftOut = 0;
let ready = false;
let stalled = false;
let quiet = 0;
let run = null;
let busy = false;

const isText = (v) => typeof v === 'string';
const isFlag = (v) => v === undefined || typeof v === 'boolean';
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isBound = (v) => isObject(v) && Object.keys(v).length === 1 && isText(v.$);
const isTexts = (v) => Array.isArray(v) && v.every(isText);
const only = (props, names) => isObject(props) && Object.keys(props).every((name) => names.includes(name));
const clip = (text) => (text.length > LIMITS.text ? `${text.slice(0, LIMITS.text)}…` : text);
const cut = (list) => ({ list: list.slice(0, LIMITS.list), more: Math.max(0, list.length - LIMITS.list) });
const https = (url) => {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
};
const read = (key) => (entered.has(key) ? entered.get(key) : data.get(key));
const say = (v) => {
  const value = isBound(v) ? read(v.$) : v;
  if (isText(value)) return clip(value);
  return Number.isFinite(value) ? String(value) : null;
};
const count = (n) => n.toLocaleString('en');
const GAP = '\u00a0';

function tag(name, text) {
  const el = document.createElement(name);
  if (text !== undefined) el.textContent = text;
  return el;
}

const makers = Object.create(null);

makers.stack = {
  check: (p) => only(p, ['across']) && isFlag(p.across) && { across: p.across === true },
  make: (v) => { v.el = tag('div'); },
  show: (v, p) => { v.el.className = p.across ? 'stack across' : 'stack'; },
};

makers.text = {
  check: (p) => only(p, ['text', 'heading', 'link']) && (isText(p.text) || isBound(p.text)) && isFlag(p.heading)
    && (p.link === undefined || (isText(p.link) && https(p.link)))
    && { text: isText(p.text) ? clip(p.text) : p.text, heading: p.heading === true, link: p.link },
  kind: (p) => (p.heading ? 'h2' : 'p'),
  make: (v, p) => { v.el = tag(p.heading ? 'h2' : 'p'); },
  show(v, p) {
    const words = say(p.text) ?? GAP;
    if (!p.link) return v.el.replaceChildren(words);
    const link = tag('a', words);
    link.href = p.link;
    link.rel = 'noreferrer';
    v.el.replaceChildren(link);
  },
};

makers.metric = {
  check: (p) => only(p, ['label', 'value']) && (isText(p.label) || isBound(p.label))
    && (isText(p.value) || isBound(p.value) || Number.isFinite(p.value))
    && { label: isText(p.label) ? clip(p.label) : p.label, value: isText(p.value) ? clip(p.value) : p.value },
  make: (v) => {
    v.el = tag('div');
    v.el.className = 'metric';
  },
  show: (v, p) => v.el.replaceChildren(tag('span', say(p.label) ?? GAP), tag('b', say(p.value) ?? GAP)),
};

makers.table = {
  check: (p) => only(p, ['head', 'rows']) && isTexts(p.head) && p.head.length > 0 && Array.isArray(p.rows) && p.rows.every(isTexts)
    && { head: p.head.slice(0, LIMITS.list).map(clip), rows: cut(p.rows), width: Math.min(p.head.length, LIMITS.list) },
  make: (v) => { v.el = tag('table'); },
  show(v, p) {
    const row = (cells, kind) => {
      const tr = tag('tr');
      tr.append(...cells.slice(0, p.width).map((cell) => tag(kind, clip(cell))));
      return tr;
    };
    const head = tag('thead');
    head.append(row(p.head, 'th'));
    const body = tag('tbody');
    body.append(...p.rows.list.map((cells) => row(cells, 'td')));
    v.el.replaceChildren(head, body);
    if (!p.rows.more) return;
    const foot = tag('tfoot');
    const cell = tag('td', `${count(p.rows.more)} more rows left out`);
    cell.colSpan = p.width;
    foot.append(tag('tr'));
    foot.firstChild.append(cell);
    v.el.append(foot);
  },
};

const isItem = (item) => isObject(item) && only(item, ['label', 'value']) && isText(item.label) && Number.isFinite(item.value) && item.value >= 0;

makers.bars = {
  check: (p) => only(p, ['label', 'items']) && isText(p.label) && Array.isArray(p.items)
    && { label: clip(p.label), items: cut(p.items.filter(isItem)), bad: p.items.filter((item) => !isItem(item)).length },
  make: (v) => {
    v.el = tag('div');
    v.el.className = 'bars';
  },
  show(v, p) {
    const most = Math.max(1, ...p.items.list.map((item) => item.value));
    const list = tag('ul');
    for (const item of p.items.list) {
      const bar = tag('div');
      bar.className = 'bar';
      bar.style.width = `${(item.value / most) * 100}%`;
      const li = tag('li', `${clip(item.label)}: ${item.value}`);
      li.append(bar);
      list.append(li);
    }
    v.el.replaceChildren(tag('p', p.label), list);
    if (p.items.more) v.el.append(tag('p', `${count(p.items.more)} more left out`));
  },
};

makers.field = {
  check: (p) => only(p, ['label', 'key', 'options']) && isText(p.label) && p.label.trim() !== '' && isText(p.key) && p.key !== ''
    && p.key.length <= LIMITS.text && (p.options === undefined || isTexts(p.options))
    && { label: clip(p.label), key: p.key, options: p.options && cut(p.options.map(clip)) },
  kind: (p) => (p.options ? 'select' : 'input'),
  make(v, p) {
    v.control = tag(p.options ? 'select' : 'input');
    if (!p.options) v.control.type = 'text';
    v.name = tag('span');
    v.more = tag('small');
    const label = tag('label');
    label.append(v.name, v.control);
    v.el = tag('div');
    v.el.append(label, v.more);
    const keep = () => {
      entered.set(v.key, v.control.value);
      later();
    };
    v.control.addEventListener('input', keep);
    v.control.addEventListener('change', keep);
  },
  show(v, p) {
    v.key = p.key;
    if (v.name.textContent !== p.label) v.name.textContent = p.label;
    if (p.options) {
      const want = ['', ...p.options.list];
      if (JSON.stringify([...v.control.options].map((o) => o.value)) !== JSON.stringify(want)) {
        v.control.replaceChildren(...want.map((value) => {
          const option = tag('option', value || 'Choose one');
          option.value = value;
          return option;
        }));
      }
      const more = p.options.more ? `${count(p.options.more)} more choices left out` : '';
      if (v.more.textContent !== more) v.more.textContent = more;
    }
    const value = say({ $: p.key }) ?? '';
    if (v.control.value !== value) v.control.value = value;
  },
};

makers.button = {
  check: (p) => only(p, ['label', 'action']) && isText(p.label) && ACTIONS.has(p.action) && { label: clip(p.label), action: p.action },
  make(v) {
    v.el = tag('button');
    v.el.type = 'button';
    v.el.addEventListener('click', () => act(v.action, v.el));
  },
  show(v, p) {
    v.action = p.action;
    v.el.textContent = p.label;
  },
};

function skip(why, id) {
  leftOut += 1;
  if (leftOut <= 20) console.warn(`Left out of the screen: ${why}`, String(id).slice(0, 80));
  later();
  return null;
}

function check(m) {
  if (!isObject(m)) return null;
  if (m.op === 'ready') return { op: 'ready' };
  if (m.op === 'data') return isText(m.key) ? { op: 'data', key: m.key, value: isText(m.value) ? clip(m.value) : m.value } : null;
  if (m.op === 'drop') return isText(m.id) ? { op: 'drop', id: m.id } : null;
  if (m.op !== 'put' || !isText(m.id) || !isText(m.type)) return null;
  const children = m.children ?? [];
  if (!isTexts(children)) return null;
  const maker = makers[m.type];
  if (!maker) return isText(m.fallback) ? { op: 'put', id: m.id, type: m.type, use: m.fallback, children: [] } : null;
  const props = maker.check(m.props ?? {});
  if (!props) return null;
  if (props.bad) leftOut += props.bad;
  return { op: 'put', id: m.id, type: m.type, props, children: [...new Set(children)] };
}

function take(message) {
  if (message.op === 'put' && !ids.has(message.id) && ids.size >= LIMITS.parts) return skip('more than 200 parts', message.id);
  if (message.op === 'put') ids.add(message.id);
  queue.push(message);
  planned ||= requestAnimationFrame(work);
}

function later() {
  planned ||= requestAnimationFrame(work);
}

function drop(id, seen = new Set()) {
  const part = parts.get(id);
  if (!part || seen.has(id)) return;
  seen.add(id);
  parts.delete(id);
  ids.delete(id);
  for (const child of part.children) drop(child, seen);
}

function apply(m) {
  if (m.op === 'put') parts.set(m.id, m);
  if (m.op === 'data') data.set(m.key, m.value);
  if (m.op === 'drop') drop(m.id);
  if (m.op === 'ready' && !ready) {
    ready = true;
    stalled = false;
    clearTimeout(quiet);
    news.textContent = 'Screen ready';
  }
}

function work() {
  planned = 0;
  for (const m of queue.splice(0, LIMITS.perFrame)) apply(m);
  if (queue.length) later();
  draw();
}

function arrange(box, kids) {
  let at = box.firstChild;
  for (const kid of kids) {
    if (kid === at) at = at.nextSibling;
    else box.insertBefore(kid, at);
  }
  while (at) {
    const next = at.nextSibling;
    at.remove();
    at = next;
  }
}

function view(part) {
  const maker = makers[part.type];
  const kind = `${part.type} ${maker.kind?.(part.props) ?? ''}`;
  let v = views.get(part.id);
  if (!v || v.kind !== kind) {
    v = { kind, sig: null };
    maker.make(v, part.props);
    views.set(part.id, v);
  }
  const sig = JSON.stringify([part.props, part.type === 'field' ? read(part.props.key) : null], (_, value) => (isBound(value) ? say(value) : value));
  if (sig !== v.sig) {
    v.sig = sig;
    maker.show(v, part.props);
  }
  return v.el;
}

function hole(id, kept) {
  kept.add(id);
  if (!holes.has(id)) {
    const el = tag('div');
    el.className = 'waiting';
    el.setAttribute('aria-hidden', 'true');
    holes.set(id, el);
  }
  return holes.get(id);
}

function node(id, depth, seen, deep, kept) {
  if (seen.has(id)) return null;
  if (depth > LIMITS.depth) {
    deep.add(id);
    return null;
  }
  const part = parts.get(id);
  if (!part) return !ready && (ids.has(id) || ids.size < LIMITS.parts) ? hole(id, kept) : null;
  seen.add(id);
  if (part.use) return node(part.use, depth, seen, deep, kept);
  const el = view(part);
  if (part.type === 'stack') arrange(el, part.children.map((child) => node(child, depth + 1, seen, deep, kept)).filter(Boolean));
  return el;
}

function draw() {
  const seen = new Set();
  const deep = new Set();
  const kept = new Set();
  const top = parts.has('root') ? node('root', 1, seen, deep, kept) : null;
  for (const id of views.keys()) if (!seen.has(id)) views.delete(id);
  for (const id of holes.keys()) if (!kept.has(id)) holes.delete(id);
  const missing = leftOut + deep.size;
  const words = [
    missing ? `${count(missing)} part${missing === 1 ? '' : 's'} of this answer could not be shown.` : '',
    stalled ? 'This screen is not finished: the assistant stopped sending it. What is here still works.' : '',
  ].filter(Boolean).join(' ');
  if (note.textContent !== words) note.textContent = words;
  arrange(screen, [top, words ? note : null].filter(Boolean));
}

function restart() {
  clearTimeout(quiet);
  if (!ready) {
    quiet = setTimeout(() => {
      stalled = true;
      news.textContent = 'This screen is not finished';
      later();
    }, LIMITS.quiet);
  }
}

function handle(event) {
  if (event.type !== 'CUSTOM' || event.name !== 'screen') return;
  restart();
  const m = check(event.value);
  if (m) take(m);
  else skip('a message that does not fit the list', event.value?.id);
}

function fields() {
  const pairs = [...parts.values()].filter((part) => part.type === 'field').map((part) => [part.props.key, say({ $: part.props.key }) ?? '']);
  return Object.fromEntries(pairs);
}

async function act(action, button) {
  if (action === 'dismiss') return reset(true);
  if (busy) return;
  busy = true;
  button.setAttribute('aria-disabled', 'true');
  try {
    for await (const event of send({ action, fields: fields() }, { signal: run?.signal })) handle(event);
  } catch (error) {
    if (error.name !== 'AbortError') throw error;
  } finally {
    busy = false;
    button.removeAttribute('aria-disabled');
  }
}

function reset(focus) {
  run?.abort();
  run = null;
  for (const store of [parts, data, entered, views, holes, ids]) store.clear();
  queue = [];
  cancelAnimationFrame(planned);
  planned = 0;
  clearTimeout(quiet);
  leftOut = 0;
  ready = false;
  stalled = false;
  busy = false;
  screen.replaceChildren();
  news.textContent = '';
  if (focus) go.focus();
}

go.addEventListener('click', async () => {
  reset(false);
  const controller = new AbortController();
  run = controller;
  try {
    for await (const event of start({ text: 'Find me a bike' }, { signal: controller.signal })) handle(event);
  } catch (error) {
    if (error.name !== 'AbortError') throw error;
  }
});
