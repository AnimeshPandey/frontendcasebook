const APP = ['batch', 'stale', 'fill', 'once', 'trim'];

const QUIET = [100, 101, 102, 101, 103, 104];

const start = (kept) => ({ batch: false, stale: false, fill: false, once: false, trim: false, ...kept, points: QUIET, price: 104, status: 'Live', volume: 1200, arrived: 6, drawn: 6, held: 6, done: [], wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

const actions = {
  burst(s) {
    say(s, '400 trades arrive in one second');
    Object.assign(s, { points: [...QUIET, 108, 112, 109], price: 109, status: 'Live', arrived: 406, held: 406, volume: 9100 });
    if (s.batch) {
      s.drawn = 66;
      return say(s, 'One drawing for each screen refresh, carrying that moment’s high and low', 'ok');
    }
    s.drawn = 406;
    fail(s, 'busy', 'The chart was redrawn 400 times in a second the screen could show 60 of');
  },
  tunnel(s) {
    say(s, 'Gita’s train goes into a tunnel for five minutes');
    Object.assign(s, { points: QUIET, price: 104, arrived: 6, drawn: 6, held: 6, volume: 1200 });
    if (s.stale) {
      s.status = 'Offline. Last trade 5 minutes ago';
      return say(s, 'The chart says how old its last price is', 'ok');
    }
    s.status = 'Live';
    fail(s, 'stale', '104 still says Live, five minutes after it was true');
  },
  back(s) {
    say(s, 'The train comes out and the feed reconnects. The price fell to 92 meanwhile');
    Object.assign(s, { price: 108, status: 'Live', volume: 4300 });
    if (s.fill) {
      Object.assign(s, { points: [...QUIET, 99, 92, 96, 108], arrived: 10, drawn: 7, held: 10 });
      return say(s, 'The missed trades are fetched by their numbers, dip and all', 'ok');
    }
    Object.assign(s, { points: [...QUIET, 108], arrived: 7, drawn: 7, held: 7 });
    fail(s, 'joined', 'One straight line crosses five minutes, and the fall to 92 never shows');
  },
  replay(s) {
    say(s, 'After reconnecting, the feed sends its last three trades again');
    Object.assign(s, { points: QUIET, price: 104, status: 'Live', drawn: 6 });
    if (s.once) {
      Object.assign(s, { volume: 1200, arrived: 9, held: 6 });
      return say(s, 'Each trade has a number, so a repeat is ignored', 'ok');
    }
    Object.assign(s, { volume: 1800, arrived: 9, drawn: 9, held: 9, points: [...QUIET, 101, 103, 104] });
    fail(s, 'double', 'Today’s volume counts three trades twice, and the line steps back in time');
  },
  day(s) {
    say(s, 'Gita leaves the tab open all day');
    Object.assign(s, { points: [...QUIET, 110, 97, 105, 115, 108], price: 108, status: 'Live', arrived: 180000, drawn: s.batch ? 3000 : 180000, volume: 640000 });
    if (s.trim) {
      s.held = 500;
      return say(s, 'Only the points the chart can show are kept', 'ok');
    }
    s.held = 180000;
    fail(s, 'heavy', 'All 180,000 trades are still in memory, and the list only grows');
  },
};

export const can = (s) => Object.fromEntries(Object.keys(actions).map((a) => [a, !s.done.includes(a)]));

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return start();
  const kept = Object.fromEntries(APP.map((k) => [k, state[k]]));
  if (verb === 'restart') return start(kept);
  const s = { ...state, done: [...state.done], wrong: [...state.wrong], log: [...state.log] };
  // The boxes are chosen before the first press.
  if (arg && APP.includes(verb)) s[verb] = s.done.length ? s[verb] : arg === 'on';
  else if (can(s)[verb]) {
    actions[verb](s);
    s.done.push(verb);
  }
  return s;
}

export const run = (list) => list.reduce(apply, start());

export const summary = (s) => ({ price: s.price, status: s.status, volume: s.volume, drawn: s.drawn, held: s.held, wrong: s.wrong });
