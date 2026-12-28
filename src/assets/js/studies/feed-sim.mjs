const SIZE = 3;

export const POSTS = [
  ['cooking', 'Dal in one pot'],
  ['cricket', 'Final over: what a finish'],
  ['repairs', 'Fix a squeaky door'],
  ['cricket', 'The catch everyone is talking about'],
  ['music', 'Street drummer at rush hour'],
  ['cricket', 'Winners lift the trophy'],
  ['cooking', 'Crispy dosa, second try'],
  ['cricket', 'Last ball replay'],
  ['repairs', 'Patch a bike tube'],
  ['music', 'An old song on a new guitar'],
  ['cooking', 'Mango pickle at home'],
  ['repairs', 'Stop a dripping tap'],
].map(([topic, title], i) => ({ id: i + 1, topic, title }));

export const post = (id) => POSTS[id - 1];
const muted = (s) => new Set(s.marked.map((id) => post(id).topic));

export const upcoming = (s) => s.got.filter((id) => !s.shown.includes(id) && !(s.check && muted(s).has(post(id).topic)));

function request(s) {
  if (s.flight) return;
  const off = muted(s);
  const list = POSTS.filter((p) => !off.has(p.topic)).map((p) => p.id);
  const page = s.cursor ? list.filter((id) => id > s.last).slice(0, SIZE) : list.slice(s.pages * SIZE, (s.pages + 1) * SIZE);
  if (!page.length) return;
  s.pages += 1;
  s.flight = page;
  s.log.push(s.cursor ? `Asked for posts after #${s.last}` : `Asked for page ${s.pages}`);
}

function land(s) {
  if (!s.flight) return;
  s.got.push(...s.flight);
  s.last = s.flight.at(-1);
  s.log.push(`Arrived: ${s.flight.map((id) => `#${id}`).join(' ')}`);
  s.flight = null;
}

export function start() {
  const s = { clear: false, check: false, cursor: false, got: [], shown: [], marked: [], pages: 0, last: 0, flight: null, log: [] };
  request(s);
  land(s);
  s.shown.push(s.got[0]);
  return s;
}

export function apply(state, action) {
  if (action === 'reset') return start();
  const s = structuredClone(state);
  const [verb, value] = action.split(':');
  if (['clear', 'check', 'cursor'].includes(verb)) {
    s[verb] = value === 'on';
    return s;
  }
  if (verb === 'next') {
    const id = upcoming(s)[0];
    if (id) s.shown.push(id);
  }
  if (verb === 'arrive') land(s);
  if (verb === 'hide') {
    const id = s.shown.at(-1);
    if (s.marked.includes(id)) return s;
    const { topic } = post(id);
    s.marked.push(id);
    s.log.push(`Said: not interested in ${topic}`);
    if (s.clear) s.got = s.got.filter((g) => s.shown.includes(g) || post(g).topic !== topic);
  }
  if (verb === 'undo' && s.marked.length) {
    const { topic } = post(s.marked.pop());
    s.log.push(muted(s).has(topic) ? `Took back one mark: ${topic} stays off` : `Took back: ${topic}`);
  }
  if (upcoming(s).length < 2) request(s);
  return s;
}

export const run = (actions) => actions.reduce(apply, start());

export function scoresAfter(s) {
  if (!s.marked.length) return 0;
  const off = muted(s);
  return s.shown.slice(s.shown.indexOf(s.marked[0]) + 1).filter((id) => off.has(post(id).topic)).length;
}

export function skipped(s) {
  const off = muted(s);
  return POSTS.filter((p) => p.id < s.last && !s.got.includes(p.id) && !off.has(p.topic)).map((p) => p.id);
}
