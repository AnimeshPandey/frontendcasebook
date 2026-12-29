export const STEPS = ['Chop two onions', 'Soften them gently', 'Stir in the rice', 'Pour in the stock', 'Cover and leave it'];
const LAST = STEPS.length;

const fresh = (keep = {}) => ({
  stop: false, truncate: false, patient: false, echo: false, ...keep,
  speaker: false, phase: 'idle', heard: 0, server: 0, repeated: null, log: [],
});

export const summary = (s) => ({ phase: s.phase, heard: s.heard, server: s.server });

function say(s, text, kind = 'note') {
  s.log.push({ text, kind });
}

function cut(s, heard) {
  Object.assign(s, { phase: 'stopped', heard, server: s.truncate ? heard : LAST });
}

function finish(s) {
  Object.assign(s, { phase: 'finished', heard: LAST, server: LAST });
}

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  if (verb === 'restart') {
    const { stop, truncate, patient, echo } = state;
    return fresh({ stop, truncate, patient, echo });
  }
  const s = { ...state, log: [...state.log] };
  const speaking = s.phase === 'speaking';
  if (arg) {
    if (!speaking) Object.assign(s, { [verb]: arg === 'on', phase: 'idle', heard: 0, server: 0, repeated: null });
  } else if (verb === 'speaker' && !speaking && !s.speaker) {
    Object.assign(s, { speaker: true, phase: 'idle', heard: 0, server: 0, repeated: null });
    say(s, 'Leo put the phone on its loudspeaker');
  } else if (verb === 'ask' && !speaking) {
    s.repeated = null;
    say(s, 'Leo asked for the recipe');
    if (s.speaker && !s.echo && s.stop) {
      cut(s, 1);
      say(s, 'The microphone heard the assistant, took it for Leo and stopped it', 'bad');
    } else Object.assign(s, { phase: 'speaking', heard: 2, server: LAST });
  } else if (verb === 'talk' && speaking) {
    if (s.stop) {
      cut(s, 2);
      say(s, 'Leo said wait, and it stopped at step 2', 'ok');
    } else {
      finish(s);
      say(s, 'Leo said wait. It read all five steps over him', 'bad');
    }
  } else if (verb === 'cough' && speaking) {
    if (s.stop && !s.patient) {
      cut(s, 2);
      say(s, 'Leo coughed, and it stopped reading', 'bad');
    } else {
      finish(s);
      say(s, 'Leo coughed, and it carried on', 'ok');
    }
  } else if (verb === 'again' && (s.phase === 'stopped' || s.phase === 'finished')) {
    s.repeated = s.server;
    if (s.server === s.heard) say(s, `It repeated step ${s.server}, the last one Leo heard`, 'ok');
    else say(s, `It repeated step ${s.server}. Leo only got as far as step ${s.heard}`, 'bad');
  }
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());
