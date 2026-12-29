export const DURATION = 480;
export const SHEET = 120;

export const clock = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
const tileTime = (t, every) => Math.floor(Math.min(t, DURATION - 1) / every) * every;
const sheetOf = (t) => Math.floor(Math.min(t, DURATION - 1) / SHEET);

const fresh = (keep = {}) => ({
  sheets: false, coarse: false, match: false, clamp: false, ...keep,
  at: null, playhead: 0, screen: 0, pic: null, pending: [], have: [], video: 0, log: [],
});

// The box is 40% of the bar, so centred it leaves the player in the outer fifths.
export const cut = (s) => s.sheets && !s.clamp && s.at !== null && (s.at < DURATION / 5 || s.at > DURATION * 4 / 5);
export const wrong = (s) => s.at !== null && !!s.pic && s.pic.t !== tileTime(s.at, s.pic.blurry ? 40 : 10);

export const summary = (s) => ({
  picture: s.pic ? `${clock(s.pic.t)}${s.pic.blurry ? ' blurry' : ''}` : 'none',
  video: s.video,
  cut: cut(s),
});

function say(s, text, kind = 'note') {
  s.log.push({ text, kind });
}

function picture(s, t) {
  if (s.have.includes(`s${sheetOf(t)}`)) return { t: tileTime(t, 10), blurry: false };
  if (s.have.includes('c')) return { t: tileTime(t, 40), blurry: true };
  return null;
}

function ask(s, id, t, text, kind) {
  if (s.have.includes(id) || s.pending.some((p) => p.id === id)) return false;
  s.pending.push({ id, t });
  say(s, text, kind);
  return true;
}

function move(s, t) {
  const was = cut(s);
  s.at = t;
  if (!s.sheets) {
    if (ask(s, `v${t}`, t, `Fetching video for ${clock(t)}`, 'bad')) s.video += 1;
    else s.screen = s.have.includes(`v${t}`) ? t : s.screen;
    return;
  }
  if (s.coarse) ask(s, 'c', t, 'Fetching the small sheet of the whole video');
  ask(s, `s${sheetOf(t)}`, t, `Fetching sheet ${sheetOf(t) + 1}`);
  s.pic = picture(s, t) ?? (s.match ? null : s.pic);
  if (!was && cut(s)) say(s, 'The box runs off the edge of the player', 'bad');
}

function arrive(s, id) {
  const i = id ? s.pending.findIndex((p) => p.id === id) : 0;
  if (i < 0 || !s.pending[i]) return;
  const [req] = s.pending.splice(i, 1);
  s.have.push(req.id);
  if (req.id.startsWith('v')) {
    // A newer seek replaces an older one, as in a video element.
    if (req.t === (s.at ?? s.playhead)) s.screen = req.t;
    return;
  }
  say(s, req.id === 'c' ? 'The small sheet is in' : `Sheet ${Number(req.id.slice(1)) + 1} is in`);
  if (s.at === null) return;
  // Unmatched, it draws the spot it was asked for, however late it is.
  s.pic = picture(s, s.match ? s.at : req.t);
  if (wrong(s)) say(s, `The box shows ${clock(s.pic.t)} while her finger is at ${clock(s.at)}`, 'bad');
}

function release(s, keep) {
  if (s.at === null) return;
  s.playhead = s.at;
  if (s.sheets) {
    s.video += 1;
    s.screen = s.playhead;
  }
  say(s, `${keep ? 'The' : 'She let go: the'} video moves to ${clock(s.playhead)}`, 'ok');
  if (!keep) {
    s.at = null;
    s.pic = null;
  }
}

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  const { sheets, coarse, match, clamp } = state;
  const fixes = { sheets, coarse, match, clamp };
  if (verb === 'restart') return fresh(fixes);
  if (arg === 'on' || arg === 'off') return fresh({ ...fixes, [verb]: arg === 'on' });
  const s = { ...state, pending: [...state.pending], have: [...state.have], log: [...state.log] };
  if (verb === 'move') move(s, Number(arg));
  else if (verb === 'arrive') arrive(s, arg);
  else if (verb === 'release') release(s, arg === 'keep');
  else if (verb === 'close') {
    s.at = null;
    s.pic = null;
  }
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());
