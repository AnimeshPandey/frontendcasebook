const START = 'Yard sale Sunday';
const WORDS = { type: ' at 10', jonas: 'Big ', both: ', bring bags' };

const letters = (text, by, from) => [...text].map((ch, n) => ({ id: from + n, ch, by, gone: false }));
export const read = (page) => page.filter((c) => !c.gone).map((c) => c.ch).join('');

const fresh = (fixes = {}) => {
  const page = letters(START, 'start', 1);
  return {
    anchor: false, apart: false, own: false, changes: false, ...fixes,
    page, next: page.length + 1, pos: page.length, after: page.length,
    offline: false, theirs: null, queue: [], done: [], wrong: [], log: [],
  };
};

const say = (s, text, kind = 'note') => s.log.push({ text, kind });
const fail = (s, what, text) => {
  s.wrong.push(what);
  say(s, text, 'bad');
};

const rightOf = (page, id) => page.findIndex((c) => c.id === id) + 1;
const shown = (page, end) => page.slice(0, end).filter((c) => !c.gone).length;
const slot = (page, n) => {
  let i = 0;
  for (let seen = 0; i < page.length && seen < n; i++) if (!page[i].gone) seen++;
  return i;
};

export const cursor = (s) => (s.anchor ? shown(s.page, rightOf(s.page, s.after)) : Math.min(s.pos, shown(s.page)));

function make(s, text, by) {
  const added = letters(text, by, s.next);
  s.next += added.length;
  return added;
}

function type(s) {
  const at = cursor(s);
  const meant = shown(s.page, rightOf(s.page, s.after));
  const added = make(s, WORDS.type, 'Meera');
  const full = s.anchor ? rightOf(s.page, s.after) : slot(s.page, at);
  if (s.offline) s.queue.push({ after: s.page[full - 1]?.id, added });
  s.page.splice(full, 0, ...added);
  s.pos = at + added.length;
  s.after = added.at(-1).id;
  s.done.push({ by: 'Meera', added });
  if (at !== meant) fail(s, 'cursor', 'Meera’s cursor was a number, so “ at 10” landed somewhere she never put it');
  else say(s, 'Meera types “ at 10” where she left off', 'ok');
}

function jonas(s) {
  const added = make(s, WORDS.jonas, 'Jonas');
  (s.offline ? s.theirs : s.page).unshift(...added);
  s.done.push({ by: 'Jonas', added });
  say(s, s.offline ? 'Jonas types “Big ” at the start, out of Meera’s sight' : 'Jonas types “Big ” at the start');
}

function both(s) {
  const mine = make(s, WORDS.type, 'Meera');
  const his = make(s, WORDS.both, 'Jonas');
  if (s.apart) s.page.push(...mine, ...his);
  else for (let n = 0; n < Math.max(mine.length, his.length); n++) s.page.push(...[mine[n], his[n]].filter(Boolean));
  s.pos = shown(s.page, rightOf(s.page, mine.at(-1).id));
  s.after = mine.at(-1).id;
  s.done.push({ by: 'Meera', added: mine }, { by: 'Jonas', added: his });
  if (s.apart) say(s, 'They type at the same spot, and each run stays whole', 'ok');
  else fail(s, 'mixed', 'They typed at the same spot, and their letters arrived shuffled together');
}

function undo(s) {
  const live = (change) => change.added.some((c) => !c.gone);
  const last = s.done.findLast((change) => live(change) && (!s.own || change.by === 'Meera'));
  if (!last) return say(s, 'Meera presses Undo, and there is nothing of hers left to undo');
  const words = read(last.added);
  const start = shown(s.page, rightOf(s.page, last.added[0].id) - 1);
  for (const c of last.added) c.gone = true;
  s.done.splice(s.done.indexOf(last), 1);
  if (last.by === 'Meera') {
    s.pos = start;
    s.after = s.page[rightOf(s.page, last.added[0].id) - 2]?.id;
    say(s, `Meera presses Undo, and her “${words}” goes`, 'ok');
  } else fail(s, 'undo', `Meera presses Undo, and Jonas’s “${words}” goes`);
}

function tunnel(s) {
  if (!s.offline) {
    s.offline = true;
    s.theirs = structuredClone(s.page);
    s.queue = [];
    return say(s, 'Meera’s train enters a tunnel');
  }
  s.offline = false;
  if (s.changes) {
    for (const { after, added } of s.queue) s.theirs.splice(rightOf(s.theirs, after), 0, ...added.map((c) => s.page.find((p) => p.id === c.id)));
    const mine = new Map(s.page.map((c) => [c.id, c]));
    s.page = s.theirs.map((c) => mine.get(c.id) ?? c);
    say(s, s.queue.length ? 'Meera is back, and her words join the latest copy' : 'Meera is back, and had nothing to send', 'ok');
  } else {
    const lost = s.theirs.filter((c) => !c.gone && !s.page.some((p) => p.id === c.id));
    s.done = s.done.filter((change) => !lost.some((c) => c.id === change.added[0].id));
    if (lost.length) fail(s, 'overwrite', `Meera is back, her copy replaces the page, and Jonas’s “${read(lost)}” is gone`);
    else say(s, 'Meera is back and saves her copy');
  }
  s.theirs = null;
}

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  const { anchor, apart, own, changes } = state;
  if (verb === 'restart') return fresh({ anchor, apart, own, changes });
  const s = structuredClone(state);
  if (verb in { anchor, apart, own, changes }) s[verb] = arg === 'on';
  else if (verb === 'type') type(s);
  else if (verb === 'jonas') jonas(s);
  else if (verb === 'both' && !s.offline) both(s);
  else if (verb === 'undo' && !s.offline) undo(s);
  else if (verb === 'tunnel') tunnel(s);
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());

export const summary = (s) => ({ page: read(s.page), wrong: s.wrong.length });
