const START = 10;
const BATCH = 4;

const fresh = (keep = {}) => ({
  share: false, forward: false, exact: false, visible: false, ...keep,
  last: START, server: START, saw: START, hidden: false,
  phone: { mark: START, count: 0 }, laptop: { mark: START, count: 0 }, log: [],
});

export const unread = (s, name) => (s.exact ? s.last - s[name].mark : s[name].count);
// Messages some device calls read that she never had in front of her.
export const missed = (s) => Math.max(0, Math.max(s.phone.mark, s.laptop.mark) - s.saw);

function say(s, text, kind = 'note') {
  s.log.push({ text, kind });
}

// A device reports a place. With one kept mark, every device follows it.
function report(s, from, mark) {
  const put = (name, at) => { s[name] = { mark: at, count: s.last - at }; };
  if (!s.share) return put(from, mark);
  s.server = s.forward ? Math.max(s.server, mark) : mark;
  put('phone', s.server);
  put('laptop', s.server);
}

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  if (verb === 'restart') {
    const { share, forward, exact, visible } = state;
    return fresh({ share, forward, exact, visible });
  }
  const s = { ...state, phone: { ...state.phone }, laptop: { ...state.laptop }, log: [...state.log] };
  if (arg) {
    s[verb] = arg === 'on';
    // Sharing starts from the furthest any device has got.
    if (verb === 'share' && s.share) report(s, 'phone', Math.max(s.server, s.phone.mark, s.laptop.mark));
  }
  else if (verb === 'arrive') {
    s.last += BATCH;
    s.phone.count += BATCH;
    s.laptop.count += BATCH;
    say(s, `${BATCH} messages arrived`);
    if (s.hidden && !s.visible) {
      report(s, 'laptop', s.last);
      say(s, 'The background tab marked them read. She has not seen them', 'bad');
    } else if (s.hidden) say(s, 'The laptop tab is in the background, so it marked nothing read', 'ok');
  } else if (verb === 'read') {
    s.saw = s.last;
    report(s, 'phone', s.last);
    say(s, `She read up to message ${s.last} on the phone`);
    if (unread(s, 'laptop')) say(s, `The laptop still shows ${unread(s, 'laptop')} unread`, 'bad');
  } else if (verb === 'wake') {
    if (!s.share) say(s, 'The old report stays on the laptop. The phone never hears of it');
    else {
      const before = unread(s, 'phone');
      report(s, 'laptop', START);
      const back = unread(s, 'phone') - before;
      if (back > 0) say(s, `An old report from the laptop arrived. ${back} read messages are unread again`, 'bad');
      else if (s.forward) say(s, 'The old report was for an earlier place, and nothing moved back', 'ok');
      else say(s, 'The laptop’s report from this morning arrived');
    }
  } else if (verb === 'redeliver' && s.last > START) {
    if (s.exact) say(s, `The same ${BATCH} came again. The number did not change`, 'ok');
    else {
      s.phone.count += BATCH;
      s.laptop.count += BATCH;
      say(s, `The same ${BATCH} came again and were counted twice`, 'bad');
    }
  } else if (verb === 'hide' && !s.hidden) {
    s.hidden = true;
    say(s, 'She left the chat open in a background tab on the laptop');
  }
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());
