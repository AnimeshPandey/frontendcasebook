const APP = ['state', 'single', 'clock', 'order', 'confirm'];

const start = (kept) => ({ state: false, single: false, clock: false, order: false, confirm: false, ...kept, sound: ['phone'], label: 'Playing', at: 60, done: [], wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

// Each thing to try begins with a song one minute in.
const scene = (s, sound, label = 'Playing', at = 60) => Object.assign(s, { sound, label, at });

const actions = {
  both(s) {
    scene(s, ['speaker']);
    say(s, 'Farah presses pause on the phone as Sam presses it on the speaker');
    if (s.state) {
      scene(s, [], 'Paused');
      return say(s, 'Both ask for pause, and the music stops', 'ok');
    }
    say(s, 'Each press says "switch over", so the second switches it back');
    fail(s, 'replay', 'Two pauses, and the music is playing again');
  },
  move(s) {
    scene(s, ['phone']);
    say(s, 'Farah moves the song to the kitchen speaker');
    if (s.single) {
      scene(s, ['speaker']);
      return say(s, 'The speaker takes over, and the phone goes quiet', 'ok');
    }
    s.sound = ['phone', 'speaker'];
    fail(s, 'echo', 'The speaker starts and the phone carries on');
  },
  quiet(s) {
    scene(s, ['speaker']);
    say(s, 'Thirty seconds pass with no message from the speaker');
    if (s.clock) {
      s.at = 90;
      return say(s, 'The phone counts on from the last message: 1:30', 'ok');
    }
    fail(s, 'frozen', 'The bar still says 1:00, thirty seconds behind');
  },
  old(s) {
    scene(s, [], 'Paused');
    say(s, 'The song is paused. An older "playing" message arrives late');
    if (s.order) return say(s, 'Its number is lower, so the phone ignores it', 'ok');
    s.label = 'Playing';
    fail(s, 'stale', 'The phone says Playing over silence');
  },
  lost(s) {
    scene(s, ['speaker']);
    say(s, 'The speaker loses Wi-Fi and keeps playing what it has. Farah presses pause');
    if (s.confirm) {
      s.label = "Can't reach the speaker";
      return say(s, 'No answer comes, and the phone says so', 'ok');
    }
    s.label = 'Paused';
    fail(s, 'lie', 'The phone says Paused while the music plays on');
  },
};

export const can = (s) => Object.fromEntries(Object.keys(actions).map((a) => [a, !s.done.includes(a)]));

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return start();
  const kept = Object.fromEntries(APP.map((k) => [k, state[k]]));
  if (verb === 'restart') return start(kept);
  const s = { ...state, sound: [...state.sound], done: [...state.done], wrong: [...state.wrong], log: [...state.log] };
  // The boxes are chosen before the first press.
  if (arg && APP.includes(verb)) s[verb] = s.done.length ? s[verb] : arg === 'on';
  else if (can(s)[verb]) {
    actions[verb](s);
    s.done.push(verb);
  }
  return s;
}

export const run = (list) => list.reduce(apply, start());

export const summary = (s) => ({ sound: s.sound, label: s.label, wrong: s.wrong });
