const fresh = (keep = {}) => ({
  route: false, keep: false, direct: false, referrer: false, ...keep,
  installed: true, signedIn: true, moved: false, screen: 'chat', waiting: null, log: [],
});

export const summary = (s) => ({ screen: s.screen, waiting: s.waiting });

export const linkWorks = (s) => !s.moved || s.direct;

function say(s, text, kind = 'note') {
  s.log.push({ text, kind });
}

function open(s, screen) {
  Object.assign(s, { screen, waiting: null });
  if (screen === 'gig') say(s, 'The gig she was sent is on screen', 'ok');
  else say(s, 'She is on the home screen, with no gig', 'bad');
}

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  if (verb === 'restart') {
    const { route, keep, direct, referrer } = state;
    return fresh({ route, keep, direct, referrer });
  }
  const s = { ...state, log: [...state.log] };
  const atChat = s.screen === 'chat';
  if (arg) {
    Object.assign(s, { [verb]: arg === 'on', screen: 'chat' });
    if (!s.route || !s.keep) s.waiting = null;
  } else if (verb === 'back') s.screen = 'chat';
  else if (verb === 'signout' && atChat && s.signedIn) {
    s.signedIn = false;
    say(s, 'Asha is signed out of the app');
  } else if (verb === 'remove' && atChat && s.installed) {
    Object.assign(s, { installed: false, signedIn: false, waiting: null });
    say(s, 'Asha does not have the app');
  } else if (verb === 'moved' && atChat && !s.moved) {
    s.moved = true;
    say(s, 'The site began redirecting the folder that holds the link file');
  } else if (verb === 'tap' && atChat) {
    say(s, 'Asha tapped gigs.example/gig/42');
    if (!s.installed) {
      s.screen = 'web';
      say(s, 'The website opened on the gig', 'ok');
    } else if (!linkWorks(s)) {
      s.screen = 'web';
      say(s, 'The browser opened it. The phone never linked the app to the site', 'bad');
    } else if (s.signedIn) open(s, s.route ? 'gig' : 'home');
    else {
      s.screen = 'signin';
      s.waiting = s.route && s.keep ? 'gig' : null;
      say(s, 'The app asked her to sign in');
    }
  } else if (verb === 'get' && s.screen === 'web' && !s.installed) {
    s.screen = 'store';
    say(s, 'She went to the store');
  } else if (verb === 'install' && s.screen === 'store') {
    Object.assign(s, { installed: true, screen: 'signin', waiting: s.route && s.keep && s.referrer ? 'gig' : null });
    say(s, 'She installed the app and opened it');
  } else if (verb === 'signin' && s.screen === 'signin') {
    s.signedIn = true;
    open(s, s.waiting ?? 'home');
  }
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());
