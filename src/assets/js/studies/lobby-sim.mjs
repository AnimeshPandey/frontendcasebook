const WINDOW = 10;
const LATE = 4;
const PLAYERS = ['Tomas', 'Ines', 'Bo', 'Kofi'];

const everyone = (status) => Object.fromEntries(PLAYERS.map((name) => [name, status]));
const fresh = (keep = {}) => ({
  accept: false, requeue: false, deadline: false, hold: false, ...keep,
  away: false, lag: false, drop: false, phase: 'idle', who: everyone('Ready'),
  screen: null, server: null, log: [],
});

export const inMatch = (s) => (s.phase === 'playing' ? PLAYERS.filter((n) => s.who[n] === 'In the match').length : 0);

function say(s, text, kind = 'note') {
  s.log.push({ text, kind });
}

function start(s) {
  s.phase = 'playing';
  for (const name of PLAYERS) s.who[name] = 'In the match';
  if (s.away && !s.accept) {
    s.who.Kofi = 'Not there';
    say(s, 'The match started without asking. Kofi is making tea', 'bad');
  }
  if (s.drop && s.hold) say(s, 'Bo lost signal. The seat was held, and Bo came back to it', 'ok');
  else if (s.drop) {
    s.who.Bo = 'Lost the seat';
    say(s, 'Bo lost signal while it loaded, and the seat was gone', 'bad');
  }
  if (inMatch(s) === PLAYERS.length) say(s, 'All four are in', 'ok');
}

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  if (verb === 'restart') {
    const { accept, requeue, deadline, hold } = state;
    return fresh({ accept, requeue, deadline, hold });
  }
  const s = { ...state, who: { ...state.who }, log: [...state.log] };
  if (arg) {
    if (s.phase !== 'found') s[verb] = arg === 'on';
  } else if (verb === 'away' || verb === 'lag' || verb === 'drop') {
    if (s[verb] || s.phase === 'found' || s.phase === 'playing') return s;
    s[verb] = true;
    say(s, { away: 'Kofi went to make tea', lag: `Tomas’s phone will get the news ${LATE} seconds late`, drop: 'Bo is about to step into a lift' }[verb]);
  } else if (verb === 'find' && s.phase !== 'found' && s.phase !== 'playing') {
    say(s, 'Four players found');
    s.screen = null;
    s.server = null;
    if (!s.accept) start(s);
    else {
      s.phase = 'found';
      for (const name of PLAYERS) s.who[name] = 'Asked';
      s.server = s.lag ? WINDOW - LATE : WINDOW;
      s.screen = s.lag && !s.deadline ? WINDOW : s.server;
    }
  } else if (verb === 'answer' && s.phase === 'found') {
    // Tomas taps when his screen says three seconds are left.
    const late = s.lag && !s.deadline;
    s.screen = 3;
    s.server = late ? 3 - LATE : 3;
    for (const name of PLAYERS) s.who[name] = 'Accepted';
    if (s.away) {
      s.who.Kofi = 'No answer';
      // Nobody refused, so the whole countdown runs out before the offer fails.
      if (!late) s.screen = s.server = 0;
    }
    if (late) {
      s.who.Tomas = 'Tapped at 3 s, too late';
      say(s, 'Tomas tapped with 3 seconds showing. The server had already closed', 'bad');
    }
    if (PLAYERS.every((name) => s.who[name] === 'Accepted')) start(s);
    else {
      say(s, 'Not everyone said yes, so the match is off', 'note');
      for (const name of PLAYERS) if (s.who[name] === 'Accepted') s.who[name] = s.requeue ? 'Back in the queue' : 'Back at the menu';
      s.phase = s.who.Tomas === 'Back in the queue' ? 'queue' : 'menu';
      if (s.requeue) say(s, 'Those who said yes are searching again', 'ok');
      else say(s, 'Those who said yes are back at the menu', 'bad');
    }
  }
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());
