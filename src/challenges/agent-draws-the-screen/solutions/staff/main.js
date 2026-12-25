import { start, send } from 'casebook/agent';

const LIMITS = { parts: 200, depth: 10, text: 2000, list: 100, perFrame: 50, quiet: 5000 };
const ACTIONS = new Set(['book', 'refine', 'dismiss']);
const VERSION = 1;
const GAP = '\u00a0';

const isText = (v) => typeof v === 'string';
const isFlag = (v) => v === undefined || typeof v === 'boolean';
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isBound = (v) => isObject(v) && Object.keys(v).length === 1 && isText(v.$);
const isTexts = (v) => Array.isArray(v) && v.every(isText);
const only = (props, names) => isObject(props) && Object.keys(props).every((name) => names.includes(name));
const clip = (text) => (text.length > LIMITS.text ? `${text.slice(0, LIMITS.text)}…` : text);
const cut = (list) => ({ list: list.slice(0, LIMITS.list), more: Math.max(0, list.length - LIMITS.list) });
const count = (n) => n.toLocaleString('en');
const https = (url) => {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
};
const isItem = (item) => only(item, ['label', 'value']) && isText(item.label) && Number.isFinite(item.value) && item.value >= 0;

function tag(name, text) {
  const el = document.createElement(name);
  if (text !== undefined) el.textContent = text;
  return el;
}

function createMakers({ say, enter, act }) {
  const words = (v) => say(v) ?? GAP;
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
      if (!p.link) return v.el.replaceChildren(words(p.text));
      const link = tag('a', words(p.text));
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
    show: (v, p) => v.el.replaceChildren(tag('span', words(p.label)), tag('b', words(p.value))),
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
      const cell = tag('td', `${count(p.rows.more)} more rows left out`);
      cell.colSpan = p.width;
      const foot = tag('tfoot');
      foot.append(tag('tr'));
      foot.firstChild.append(cell);
      v.el.append(foot);
    },
  };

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
      const keep = () => enter(v.key, v.control.value);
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

  return makers;
}

function createGate(makers) {
  const ids = new Set();
  let refused = 0;
  const shape = (m) => {
    if (!isObject(m)) return null;
    if (m.op === 'ready') return { op: 'ready' };
    if (m.op === 'data') return isText(m.key) ? { op: 'data', key: m.key, value: isText(m.value) ? clip(m.value) : m.value } : null;
    if (m.op === 'drop') return isText(m.id) ? { op: 'drop', id: m.id } : null;
    if (m.op !== 'put' || !isText(m.id) || !isText(m.type) || !isTexts(m.children ?? [])) return null;
    const children = [...new Set(m.children ?? [])];
    const maker = makers[m.type];
    if (!maker) return isText(m.fallback) ? { op: 'put', id: m.id, type: m.type, use: m.fallback, children: [] } : null;
    const props = maker.check(m.props ?? {});
    if (!props) return null;
    refused += props.bad ?? 0;
    return { op: 'put', id: m.id, type: m.type, props, children };
  };
  return {
    get refused() { return refused; },
    has: (id) => ids.has(id),
    roomFor: (id) => ids.has(id) || ids.size < LIMITS.parts,
    forget: (id) => ids.delete(id),
    let(raw) {
      const m = shape(raw);
      if (!m || (m.op === 'put' && !this.roomFor(m.id))) {
        refused += 1;
        if (refused <= 20) console.warn(m ? `Left out: more than ${LIMITS.parts} parts` : 'Left out: a message that does not fit the list', String(raw?.id).slice(0, 80));
        return null;
      }
      if (m.op === 'put') ids.add(m.id);
      return m;
    },
    clear() {
      ids.clear();
      refused = 0;
    },
  };
}

function createStore(gate) {
  const parts = new Map();
  const data = new Map();
  const entered = new Map();
  let ready = false;
  const drop = (id, seen = new Set()) => {
    const part = parts.get(id);
    if (!part || seen.has(id)) return;
    seen.add(id);
    parts.delete(id);
    gate.forget(id);
    for (const child of part.children) drop(child, seen);
  };
  const read = (key) => (entered.has(key) ? entered.get(key) : data.get(key));
  return {
    parts,
    read,
    get ready() { return ready; },
    enter: (key, value) => entered.set(key, value),
    apply(m) {
      if (m.op === 'put') parts.set(m.id, m);
      if (m.op === 'data') data.set(m.key, m.value);
      if (m.op === 'drop') drop(m.id);
      if (m.op !== 'ready' || ready) return false;
      ready = true;
      return true;
    },
    fields() {
      const asked = [...parts.values()].filter((part) => part.type === 'field').map((part) => part.props.key);
      return Object.fromEntries(asked.map((key) => [key, isText(read(key)) ? read(key) : '']));
    },
    clear() {
      for (const map of [parts, data, entered]) map.clear();
      ready = false;
    },
  };
}

function createView(screen, { store, gate, makers, say }) {
  const views = new Map();
  const holes = new Map();
  const note = tag('p');

  const arrange = (box, kids) => {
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
  };

  const view = (part) => {
    const maker = makers[part.type];
    const kind = `${part.type} ${maker.kind?.(part.props) ?? ''}`;
    let v = views.get(part.id);
    if (!v || v.kind !== kind) {
      v = { kind, sig: null };
      maker.make(v, part.props);
      views.set(part.id, v);
    }
    const sig = JSON.stringify([part.props, part.type === 'field' ? store.read(part.props.key) : null], (_, value) => (isBound(value) ? say(value) : value));
    if (sig !== v.sig) {
      v.sig = sig;
      maker.show(v, part.props);
    }
    return v.el;
  };

  const hole = (id, walk) => {
    walk.kept.add(id);
    if (!holes.has(id)) {
      const el = tag('div');
      el.className = 'waiting';
      el.setAttribute('aria-hidden', 'true');
      holes.set(id, el);
    }
    return holes.get(id);
  };

  const node = (id, depth, walk) => {
    if (walk.seen.has(id)) return null;
    if (depth > LIMITS.depth) {
      walk.deep.add(id);
      return null;
    }
    const part = store.parts.get(id);
    if (!part) return !store.ready && gate.roomFor(id) ? hole(id, walk) : null;
    walk.seen.add(id);
    if (part.use) return node(part.use, depth, walk);
    const el = view(part);
    if (part.type === 'stack') arrange(el, part.children.map((child) => node(child, depth + 1, walk)).filter(Boolean));
    return el;
  };

  return {
    draw(stalled) {
      const focused = screen.contains(document.activeElement) && document.activeElement !== screen;
      const walk = { seen: new Set(), deep: new Set(), kept: new Set() };
      const top = store.parts.has('root') ? node('root', 1, walk) : null;
      for (const id of views.keys()) if (!walk.seen.has(id)) views.delete(id);
      for (const id of holes.keys()) if (!walk.kept.has(id)) holes.delete(id);
      const missing = gate.refused + walk.deep.size;
      const words = [
        missing ? `${count(missing)} part${missing === 1 ? '' : 's'} of this answer could not be shown.` : '',
        stalled ? 'This screen is not finished: the assistant stopped sending it. What is here still works.' : '',
      ].filter(Boolean).join(' ');
      if (note.textContent !== words) note.textContent = words;
      arrange(screen, [top, words ? note : null].filter(Boolean));
      return focused && !screen.contains(document.activeElement);
    },
    clear() {
      views.clear();
      holes.clear();
      screen.replaceChildren();
    },
  };
}

const screen = document.querySelector('#screen');
const go = document.querySelector('#go');
const news = document.querySelector('#news');
screen.tabIndex = -1;

let queue = [];
let planned = 0;
let stalled = false;
let quiet = 0;
let run = null;
let busy = false;

const later = () => { planned ||= requestAnimationFrame(work); };
const say = (v) => {
  const value = isBound(v) ? store.read(v.$) : v;
  if (isText(value)) return clip(value);
  return Number.isFinite(value) ? String(value) : null;
};
const makers = createMakers({
  say,
  enter: (key, value) => {
    store.enter(key, value);
    later();
  },
  act: (action, button) => act(action, button),
});
const gate = createGate(makers);
const store = createStore(gate);
const view = createView(screen, { store, gate, makers, say });

function work() {
  planned = 0;
  for (const m of queue.splice(0, LIMITS.perFrame)) {
    if (m.op === 'end' && !store.ready) stall();
    if (!store.apply(m)) continue;
    stalled = false;
    clearTimeout(quiet);
    news.textContent = 'Screen ready';
  }
  if (queue.length) later();
  if (store.ready || stalled) screen.removeAttribute('aria-busy');
  if (!view.draw(stalled)) return;
  screen.focus();
  news.textContent = 'The part you were using was taken away by the assistant';
}

function stall() {
  clearTimeout(quiet);
  if (stalled) return;
  stalled = true;
  news.textContent = 'This screen is not finished';
}

function watch() {
  clearTimeout(quiet);
  if (store.ready) return;
  quiet = setTimeout(() => {
    stall();
    later();
  }, LIMITS.quiet);
}

function handle(event) {
  if (event.type === 'RUN_FINISHED' || event.type === 'RUN_ERROR') {
    queue.push({ op: 'end' });
    later();
  }
  if (event.type !== 'CUSTOM' || event.name !== 'screen') return;
  watch();
  const m = gate.let(event.value);
  if (m) queue.push(m);
  later();
}

async function act(action, button) {
  if (action === 'dismiss') return reset(true);
  if (busy) return;
  busy = true;
  button.setAttribute('aria-disabled', 'true');
  try {
    for await (const event of send({ action, fields: store.fields(), screen: { version: VERSION } }, { signal: run?.signal })) handle(event);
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
  queue = [];
  cancelAnimationFrame(planned);
  planned = 0;
  clearTimeout(quiet);
  stalled = false;
  busy = false;
  gate.clear();
  store.clear();
  view.clear();
  news.textContent = '';
  screen.removeAttribute('aria-busy');
  if (focus) go.focus();
}

go.addEventListener('click', async () => {
  reset(false);
  const controller = new AbortController();
  run = controller;
  screen.setAttribute('aria-busy', 'true');
  try {
    const input = { text: 'Find me a bike', screen: { version: VERSION, types: Object.keys(makers), actions: [...ACTIONS] } };
    for await (const event of start(input, { signal: controller.signal })) handle(event);
  } catch (error) {
    if (error.name !== 'AbortError') throw error;
  }
});
