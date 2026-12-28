const AWAY = 8;
const next = (id) => String.fromCharCode(id.charCodeAt(0) + 1);

const fresh = (keep = {}) => ({
  aftertap: false, explain: false, sync: false, prune: false, keep: false, ...keep,
  perm: 'default', asking: null, phone: true, sub: null, server: null,
  held: 0, sent: 0, got: 0, lost: 0, log: [],
});

export const dead = (s) => !!s.server && s.server !== s.sub;

function say(s, text, kind = 'note') {
  s.log.push({ text, kind });
}

function register(s) {
  s.server = s.sub;
  say(s, `The shop saved subscription ${s.sub}`, 'ok');
}

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  if (verb === 'again') {
    const { aftertap, explain, sync, prune, keep } = state;
    return fresh({ aftertap, explain, sync, prune, keep });
  }
  const s = { ...state, log: [...state.log] };
  if (arg) s[verb] = arg === 'on';
  else if (verb === 'visit' && s.phone) {
    say(s, 'Nina opened the shop');
    if (s.perm === 'granted' && s.sync && s.server !== s.sub) register(s);
    if (s.perm === 'default' && !s.aftertap) {
      s.asking = 'browser';
      say(s, 'Asked for permission on arrival', 'bad');
    }
  } else if (verb === 'tell') {
    if (s.perm === 'denied') say(s, 'Blocked earlier, so the browser will not ask', 'bad');
    else if (s.perm === 'granted') register(s);
    else s.asking = s.explain ? 'ours' : 'browser';
  } else if (verb === 'yes' && s.asking === 'ours') s.asking = 'browser';
  else if (verb === 'yes' && s.asking === 'browser') {
    Object.assign(s, { asking: null, perm: 'granted', sub: 'A' });
    say(s, 'She allowed notifications', 'ok');
    register(s);
  } else if (verb === 'no' && s.asking === 'ours') {
    s.asking = null;
    say(s, 'Not now. The browser was never asked');
  } else if (verb === 'no' && s.asking === 'browser') {
    Object.assign(s, { asking: null, perm: 'denied' });
    say(s, 'She blocked notifications', 'bad');
  } else if (verb === 'replace') {
    if (!s.sub) say(s, 'There is no subscription to replace yet');
    else {
      s.sub = next(s.sub);
      say(s, `The browser now uses subscription ${s.sub}. The shop was not told`, 'bad');
    }
  } else if (verb === 'away') {
    s.phone = false;
    say(s, 'Her phone went off');
  } else if (verb === 'back' && !s.phone) {
    s.phone = true;
    say(s, `Her phone came back ${AWAY} hours later`);
    if (s.held) {
      s.got += s.held;
      s.held = 0;
      say(s, 'Delivered, hours late', 'ok');
    }
  } else if (verb === 'restock') restock(s);
  return s;
}

function restock(s) {
  if (!s.server) {
    say(s, 'Boots are back. The shop has nobody to tell', 'bad');
    return;
  }
  s.sent += 1;
  say(s, `Boots are back. Sent to subscription ${s.server}`);
  if (dead(s)) {
    s.lost += 1;
    say(s, 'Push service answered 410 Gone', 'bad');
    if (s.prune) {
      s.server = null;
      say(s, 'The shop deleted the dead subscription', 'ok');
    }
  } else if (s.phone) {
    s.got += 1;
    say(s, 'Delivered', 'ok');
  } else if (s.keep) {
    s.held += 1;
    say(s, 'The push service will hold it for a day');
  } else {
    s.lost += 1;
    say(s, 'To be kept one minute only. It expired', 'bad');
  }
}

export const run = (actions) => actions.reduce(apply, fresh());
