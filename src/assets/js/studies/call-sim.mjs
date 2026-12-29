const fresh = (keep = {}) => ({
  carry: false, system: false, lost: false, watch: false, ...keep,
  muted: false, open: true, headset: false, sysMuted: false, revoked: false, stopped: false, own: false, log: [],
});

export const heard = (s) => !s.revoked && !s.sysMuted && s.open;

export function says(s) {
  if (s.revoked && s.lost) return 'No mic';
  if (s.muted) return 'Muted';
  return s.sysMuted && s.system ? 'Muted by your device' : 'Mic on';
}

export const shareButton = (s) => (s.stopped && (s.watch || s.own) ? 'Share screen' : 'Stop sharing');

export const lies = (s) => ({
  mic: (says(s) === 'Mic on' && !heard(s)) || (says(s) === 'Muted' && heard(s)),
  share: s.stopped && shareButton(s) === 'Stop sharing',
});

export const summary = (s) => ({ says: says(s), heard: heard(s), share: shareButton(s) });

function say(s, text, kind = 'note') {
  s.log.push({ text, kind });
}

function report(s) {
  const hears = heard(s) ? 'can hear her' : 'cannot hear her';
  say(s, `The button says "${says(s)}" and the team ${hears}`, lies(s).mic ? 'bad' : 'ok');
}

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  const { carry, system, lost, watch } = state;
  const fixes = { carry, system, lost, watch };
  if (verb === 'restart') return fresh(fixes);
  if (arg) return fresh({ ...fixes, [verb]: arg === 'on' });
  const s = { ...state, log: [...state.log] };
  if (verb === 'mic') {
    s.muted = !s.muted;
    s.open = !s.muted;
    say(s, s.muted ? 'Noor muted herself' : 'Noor unmuted');
    report(s);
  } else if (verb === 'headset' && !s.headset && !s.revoked) {
    s.headset = true;
    s.open = s.carry ? !s.muted : true;
    say(s, 'She plugged in a headset and the app switched to it');
    report(s);
  } else if (verb === 'press' && !s.sysMuted) {
    s.sysMuted = true;
    say(s, 'She pressed the mic key on her keyboard');
    report(s);
  } else if (verb === 'revoke' && !s.revoked) {
    s.revoked = true;
    say(s, 'The browser took the microphone away');
    report(s);
  } else if (verb === 'bar' && !s.stopped) {
    s.stopped = true;
    say(s, "She stopped sharing from the browser's bar");
    say(s, `The share button says "${shareButton(s)}"`, lies(s).share ? 'bad' : 'ok');
  } else if (verb === 'share') {
    const on = shareButton(s) === 'Share screen';
    s.stopped = !on;
    s.own = !on;
    say(s, on ? 'She started sharing again' : 'She stopped sharing from the app');
  }
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());
