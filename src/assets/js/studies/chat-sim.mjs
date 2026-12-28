export const SAYS = { lisbon: 'Plan 3 days in Lisbon.', food: 'Where should we eat?', kyoto: 'Plan 3 days in Kyoto.' };

export const start = () => ({ msgs: [], shown: {}, next: 1, keep: false, pathOnly: false, attach: false, waiting: [], sent: [] });

export const children = (s, parent) => s.msgs.filter((m) => m.parent === parent);

export function path(s) {
  const out = [];
  let kids = children(s, 0);
  while (kids.length) {
    const m = kids.find((k) => k.id === s.shown[out.at(-1)?.id ?? 0]) ?? kids.at(-1);
    out.push(m);
    kids = children(s, m.id);
  }
  return out;
}

function add(s, parent, role, text) {
  const m = { id: s.next, parent, role, text };
  s.next += 1;
  s.msgs.push(m);
  s.shown[parent] = m.id;
  return m;
}

const lineage = (s, m) => (m ? [...lineage(s, s.msgs.find((p) => p.id === m.parent)), m] : []);

// Canned replies that depend only on what was sent, as a model's would.
function answer(sent) {
  const food = sent.at(-1) === SAYS.food;
  const [lisbon, kyoto] = ['Lisbon', 'Kyoto'].map((city) => sent.some((t) => t.includes(city)));
  if (lisbon && kyoto) {
    return food ? 'Breakfast in Alfama, Lisbon, lunch in Arashiyama, Kyoto.' : 'Day 1 Alfama, Lisbon. Day 2 Arashiyama, Kyoto. Day 3 Belém.';
  }
  if (kyoto) return food ? 'Noodles in Arashiyama, sweets in Higashiyama.' : 'Day 1 Higashiyama, day 2 Arashiyama, day 3 Nara.';
  return food ? 'A tasca in Alfama, pastries in Belém.' : 'Day 1 Alfama, day 2 Belém, day 3 Sintra.';
}

function ask(s, parent, text) {
  const q = add(s, parent, 'user', text);
  s.sent = (s.pathOnly ? lineage(s, q) : s.msgs).map((m) => m.text);
  s.waiting.push({ to: q.id, sent: s.sent });
}

function drop(s, id) {
  for (const kid of children(s, id)) drop(s, kid.id);
  s.msgs = s.msgs.filter((m) => m.id !== id);
  s.waiting = s.waiting.filter((w) => w.to !== id);
}

export function apply(state, action) {
  if (action === 'reset') return start();
  const s = structuredClone(state);
  const [verb, value] = action.split(':');
  const on = value === 'on';
  if (verb === 'keep') s.keep = on;
  if (verb === 'path') s.pathOnly = on;
  if (verb === 'attach') s.attach = on;
  if (verb === 'ask' && !s.waiting.length) ask(s, path(s).at(-1)?.id ?? 0, SAYS[value]);
  if (verb === 'edit') {
    const first = path(s)[0];
    if (first && first.text !== SAYS[value]) {
      if (!s.keep) drop(s, first.id);
      ask(s, first.parent, SAYS[value]);
    }
  }
  if (verb === 'reply' && s.waiting.length) {
    const { to, sent } = s.waiting.shift();
    add(s, s.attach ? to : path(s).at(-1)?.id ?? 0, 'bot', answer(sent));
  }
  if (verb === 'version') {
    const m = s.msgs.find((x) => x.id === Number(value));
    if (m) s.shown[m.parent] = m.id;
  }
  return s;
}

export const run = (actions) => actions.reduce(apply, start());
