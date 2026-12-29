const SIZE = 3;
const POPULAR = ['Salt Harbour', 'Glass Orchard', 'Paper Kites', 'Dust and Honey', 'Long Way Round', 'Night Market', 'Copper Sky', 'Slow Ferry', 'Open Road'];
const ROWS = [
  { name: 'Continue watching', history: true, titles: ['Salt Harbour', 'Low Tide', 'Ninth Floor', 'Tin Roof'] },
  { name: 'Because you watched Low Tide', history: true, titles: ['Salt Harbour', 'Ninth Floor', 'Quiet Shift', 'Amber Line', 'Paper Kites', 'Winter Post'] },
  { name: 'Top this week', titles: POPULAR },
];
const SPARE = ['Popular now', 'More to try'];
const LATE = 1;

const fresh = (keep = {}) => ({
  once: false, cold: false, stream: false, hold: false, ...keep,
  new: false, slow: false, phase: 'closed', rows: [], ms: null, aimed: null, opened: null, slid: false, log: [],
});

export function summary(s) {
  const drawn = s.rows.filter((r) => !r.held);
  const titles = drawn.flatMap((r) => r.cards);
  return {
    phase: s.phase, cards: titles.length, different: new Set(titles).size,
    empty: drawn.filter((r) => !r.cards.length).length, opened: s.opened,
  };
}

function say(s, text, kind = 'note') {
  s.log.push({ text, kind });
}

function draw(s, slot) {
  const row = ROWS[slot];
  const bare = s.new && row.history;
  let name = bare && slot === LATE ? 'Because you watched' : row.name;
  let list = bare ? [] : row.titles;
  if (!list.length && s.cold) {
    list = POPULAR;
    name = SPARE[slot];
  }
  const used = new Set(s.once ? s.rows.flatMap((r) => r.cards ?? []) : []);
  const cards = list.filter((t) => !used.has(t)).slice(0, SIZE);
  s.rows[slot] = { name, cards };
}

function judge(s) {
  const { cards, different, empty } = summary(s);
  if (empty) say(s, `${empty} ${empty > 1 ? 'rows have' : 'row has'} a heading and nothing under it`, 'bad');
  if (different < cards) say(s, `${cards} cards, but only ${different} different titles`, 'bad');
  else if (!empty) say(s, `${cards} cards, ${different} different titles`, 'ok');
}

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  if (verb === 'restart') {
    const { once, cold, stream, hold } = state;
    return fresh({ once, cold, stream, hold });
  }
  const s = { ...state, rows: [...state.rows], log: [...state.log] };
  const busy = s.phase === 'loading' || s.phase === 'partial';
  if (arg) {
    if (!busy) Object.assign(s, { [verb]: arg === 'on', phase: 'closed', rows: [], ms: null, aimed: null, opened: null, slid: false });
  } else if (verb === 'new' || verb === 'slow') {
    if (s[verb] || busy) return s;
    Object.assign(s, { [verb]: true, phase: 'closed', rows: [], ms: null, aimed: null, opened: null, slid: false });
    say(s, verb === 'new' ? 'Yuki is on a brand new account' : 'The “Because you watched” row now takes 3 seconds');
  } else if (verb === 'open' && !busy) {
    Object.assign(s, { rows: [], aimed: null, opened: null, slid: false });
    if (!s.slow) {
      for (const slot of [0, 1, 2]) draw(s, slot);
      Object.assign(s, { phase: 'ready', ms: 200 });
      judge(s);
    } else if (s.stream) {
      draw(s, 0);
      s.rows[LATE] = { held: true };
      draw(s, 2);
      Object.assign(s, { phase: 'partial', ms: 200 });
      say(s, 'Two rows are on screen. The third is still coming');
    } else {
      if (s.hold) s.rows = [{ held: true }, { held: true }, { held: true }];
      Object.assign(s, { phase: 'loading', ms: null });
      say(s, 'Nothing is drawn until the slowest row answers', 'bad');
    }
  } else if (verb === 'wait' && busy) {
    if (s.phase === 'loading') {
      s.rows = [];
      for (const slot of [0, 1, 2]) draw(s, slot);
      s.ms = 3000;
    } else draw(s, LATE);
    s.phase = 'ready';
    judge(s);
  } else if (verb === 'tap' && (s.phase === 'ready' || s.phase === 'partial')) {
    s.aimed = s.rows[2].cards[1];
    s.opened = s.aimed;
    if (s.phase === 'partial') {
      draw(s, LATE);
      s.phase = 'ready';
      // Without a held place, the late row lands where the tap was heading.
      s.slid = !s.hold;
      if (s.slid) s.opened = s.rows[LATE].cards[1] ?? null;
    }
    if (!s.slid) say(s, `Yuki meant ${s.aimed}, and it opened`, 'ok');
    else say(s, `The late row slid under the tap. Yuki meant ${s.aimed} in the last row and ${s.opened ? `got ${s.opened} from the row above` : 'hit a heading'}`, 'bad');
  }
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());
