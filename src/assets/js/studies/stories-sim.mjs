export const STORIES = [
  { who: 'Noor', title: 'Cat food', text: 'Top shelf, the green tin.', art: 'tin' },
  { who: 'Noor', title: 'How much', text: 'Half a tin at eight, half at six.', art: 'bowl' },
  { who: 'Noor', title: 'The window', text: 'Please keep the kitchen window shut.', art: 'window' },
  { who: 'Dev', title: 'Bike for sale', text: 'Blue, one careful owner.', art: 'bike' },
];
export const LENGTH = 6;
const NEED = 5;
const WHY = {
  held: 'left while he was still holding it',
  away: 'played while he was in another tab',
  busy: 'moved on while he was still using it',
  blank: 'ran out before its picture arrived',
};

const fresh = (fixes = {}) => ({
  hold: false, hidden: false, wait: false, button: false, ...fixes,
  i: 0, at: 0, seen: 0, gone: false, loading: 0, slow: false,
  held: false, away: false, busy: false, paused: false, lost: [], log: [],
});

const say = (s, text, kind = 'note') => s.log.push({ text, kind });

export const over = (s) => s.i >= STORIES.length;

export function stopped(s) {
  if (s.held && s.hold) return 'held';
  if (s.paused && s.button) return 'paused';
  if (s.away && s.hidden) return 'hidden';
  if (s.loading > 0 && s.wait) return 'loading';
  return null;
}

function next(s) {
  const short = s.seen < NEED ? (s.gone ? 'away' : 'blank') : null;
  const why = s.held ? 'held' : s.away ? 'away' : s.busy ? 'busy' : short;
  const { title } = STORIES[s.i];
  if (why) {
    s.lost.push({ title, why });
    say(s, `“${title}” ${WHY[why]}`, 'bad');
  } else say(s, `“${title}” was read, on to the next`, 'ok');
  Object.assign(s, { i: s.i + 1, at: 0, seen: 0, gone: false, loading: s.slow ? 8 : 0, slow: false });
}

function pass(s, seconds) {
  for (let n = 0; n < seconds && !over(s); n++) {
    const halt = stopped(s);
    if (s.loading > 0) s.loading--;
    else if (!s.away) s.seen++;
    else if (!halt) s.gone = true;
    if (!halt && ++s.at >= LENGTH) next(s);
  }
}

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  const { hold, hidden, wait, button } = state;
  if (verb === 'restart') return fresh({ hold, hidden, wait, button });
  const s = structuredClone(state);
  if (verb in { hold, hidden, wait, button } && arg) {
    s[verb] = arg === 'on';
    if (!s.button) s.paused = false;
    return s;
  }
  if (verb === 'wait') pass(s, 4);
  else if (verb === 'hold') {
    s.held = !s.held;
    say(s, s.held ? 'Farid holds the screen to read' : 'Farid lets go');
  } else if (verb === 'hands') {
    s.busy = !s.busy;
    s.held = false;
    say(s, s.busy ? 'Farid has the tin in one hand and a spoon in the other' : 'His hands are free again');
  } else if (verb === 'pause' && s.button) {
    s.paused = !s.paused;
    say(s, s.paused ? 'He tapped Pause with a knuckle' : 'He pressed Play');
  } else if (verb === 'away') {
    say(s, 'He answers a message in another tab for 30 seconds');
    s.held = false;
    s.away = true;
    pass(s, 30);
    s.away = false;
    say(s, over(s) ? 'He comes back to the end' : `He comes back to “${STORIES[s.i].title}”`);
  } else if (verb === 'weak') {
    s.slow = true;
    say(s, 'The signal drops, and the next picture will take 8 seconds');
  }
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());

export const summary = (s) => ({ story: over(s) ? 'The end' : STORIES[s.i].title, lost: s.lost.length });
