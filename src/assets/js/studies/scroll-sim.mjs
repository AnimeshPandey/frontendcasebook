export const PAGE = 10;
const NEWEST = 1000;
const NEAR = 12;
const BURST = 5;

// Posts are numbered in the order they were written, so the newest is the highest.
const from = (newest, count) => Array.from({ length: count }, (_, i) => newest - i).filter((id) => id > 0);

const fresh = (keep = {}) => ({
  window: false, keep: false, hold: false, cursor: false, ...keep,
  newest: NEWEST, posts: from(NEWEST, PAGE), at: 0, opened: null, screen: 'feed', waiting: [], log: [],
});

export const rows = (s) => (s.window ? Math.min(NEAR, s.posts.length) : s.posts.length);
export const reading = (s) => s.posts[s.at];
export const shownPost = (s) => (s.screen === 'post' ? s.opened : reading(s));
export const twice = (s) => s.posts.length - new Set(s.posts).size;

function say(s, text, kind = 'note') {
  s.log.push({ text, kind });
}

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  if (verb === 'again') {
    const { window, keep, hold, cursor } = state;
    return fresh({ window, keep, hold, cursor });
  }
  const s = { ...state, log: [...state.log] };
  if (arg) s[verb] = arg === 'on';
  else if (verb === 'scroll' && s.screen === 'feed') {
    const before = twice(s);
    for (let page = 0; page < 4; page += 1) {
      const next = s.cursor ? from(s.posts.at(-1) - 1, PAGE) : from(s.newest - s.posts.length, PAGE);
      s.posts = [...s.posts, ...next];
    }
    s.at = s.posts.length - 5;
    say(s, `He scrolled through four more pages to post ${reading(s)}`);
    if (twice(s) > before) say(s, `${twice(s) - before} posts came round a second time`, 'bad');
  } else if (verb === 'open' && s.screen === 'feed') {
    s.screen = 'post';
    s.opened = reading(s);
    say(s, `He opened post ${s.opened}`);
  } else if (verb === 'back' && s.screen === 'post') {
    s.screen = 'feed';
    if (s.keep) {
      s.at = s.posts.indexOf(s.opened);
      say(s, `Back to post ${s.opened}, where he was`, 'ok');
    }
    else {
      s.posts = from(s.newest, PAGE);
      s.waiting = [];
      s.at = 0;
      say(s, 'Back to a feed loaded from the top', 'bad');
    }
  } else if (verb === 'new') {
    const came = from(s.newest + BURST, BURST);
    s.newest += BURST;
    if (s.hold) {
      s.waiting = [...came, ...s.waiting];
      say(s, `${BURST} new posts are waiting behind a button`, 'ok');
    } else {
      const was = reading(s);
      s.posts = [...came, ...s.waiting, ...s.posts];
      s.waiting = [];
      say(s, `${BURST} new posts went in at the top. Post ${was} moved off and ${reading(s)} took its place`, 'bad');
    }
  } else if (verb === 'show' && s.waiting.length) {
    s.posts = [...s.waiting, ...s.posts];
    s.waiting = [];
    s.at = 0;
    say(s, 'He asked for the new posts and went to the top', 'ok');
  }
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());
