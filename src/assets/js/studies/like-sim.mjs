const OTHERS = 1204;

const fresh = (fixes) => ({
  set: false, queue: false, settle: false, count: false, double: false, ...fixes,
  liked: false, server: false, others: OTHERS, base: OTHERS, reqs: [], pending: null, note: '', wrong: [], log: [],
});

const say = (s, text, kind = '') => s.log.push({ text, kind });

const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

export const shown = (s) => s.base + (s.liked ? 1 : 0);
export const busy = (s) => s.reqs.some((r) => r.state === 'way');
export const number = (n) => n.toLocaleString('en-US');

const send = (s, how) => {
  if (s.queue && busy(s)) {
    if (how !== 'clear') s.pending = how;
    return;
  }
  s.pending = null;
  s.reqs.push({ want: s.set ? s.liked : 'flip', liked: s.liked, how, state: 'way' });
};

const tap = (s, how) => {
  s.liked = !s.liked;
  s.note = '';
  say(s, `${s.liked ? 'The heart fills' : 'The heart empties'} at once`);
  send(s, how);
};

const reach = (s, r) => {
  s.server = r.want === 'flip' ? !s.server : r.want;
};

// Lets everything on the way arrive. A newer request overtakes an older one.
const deliver = (s) => {
  const batch = s.reqs.filter((r) => r.state === 'way').reverse();
  for (const r of batch) {
    if (r.how === 'tunnel') {
      r.state = 'lost';
      say(s, 'One request never arrives');
      continue;
    }
    reach(s, r);
    r.state = 'arrived';
    if (r.how !== 'flicker') continue;
    reach(s, r);
    r.state = 'twice';
    say(s, 'The reply is lost, so the app sends the request again');
  }
  return batch;
};

const ACTIONS = {
  tap: (s) => tap(s, 'clear'),
  tunnel: (s) => tap(s, 'tunnel'),
  flicker: (s) => tap(s, 'flicker'),
  double(s) {
    if (!s.liked) return tap(s, 'clear');
    if (s.double) return say(s, 'Already liked, so nothing changes', 'ok');
    fail(s, 'unliked', 'A double tap on a liked photo takes the like away');
    tap(s, 'clear');
  },
  wait(s) {
    if (!busy(s)) return;
    let batch = deliver(s);
    while (s.queue && batch.length && batch[0].liked !== s.liked) {
      send(s, s.pending ?? 'clear');
      batch = [...deliver(s), ...batch];
    }
    s.pending = null;
    if (s.server === s.liked) return say(s, 'The screen and the server agree', 'ok');
    const lost = s.reqs.at(-1).state === 'lost';
    if (lost && s.settle) {
      s.liked = s.server;
      s.note = 'Could not save. Tap to try again';
      return say(s, 'It failed, so the heart goes back to what the server last confirmed', 'ok');
    }
    if (lost) return fail(s, 'ghost', 'The screen shows a change the server never received');
    if (batch.some((r) => r.want === 'flip' && r.state === 'twice')) return fail(s, 'flip', 'The second copy flipped the like back');
    if (s.set && batch.filter((r) => r.state !== 'lost').length > 1) return fail(s, 'stale', 'The older request landed last, so the server has the old choice');
    fail(s, 'drift', '"Flip it" started from the wrong side, so the server is now the opposite');
  },
  reload(s) {
    if (busy(s)) return;
    s.others += 3;
    const total = s.others + (s.server ? 1 : 0);
    s.liked = s.server;
    s.base = s.count && s.server ? total - 1 : total;
    s.note = '';
    say(s, 'They reload the post');
    if (shown(s) !== total) fail(s, 'count', `The post says ${number(shown(s))} likes and has ${number(total)}`);
  },
};

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  const { set, queue, settle, count, double } = state;
  if (verb === 'restart') return fresh({ set, queue, settle, count, double });
  const s = structuredClone(state);
  // The boxes cannot change while a request is on the way.
  if (arg && verb in { set, queue, settle, count, double }) s[verb] = busy(s) ? s[verb] : arg === 'on';
  else ACTIONS[verb]?.(s);
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());

export const summary = (s) => ({ liked: s.liked, server: s.server, count: shown(s), wrong: s.wrong });
