export const SEND = { loaf: 12, slice: 4 };
const WRITING = 6;

const fresh = (fixes) => ({
  early: false, tidy: false, match: false, retry: false, upright: false, ...fixes,
  t: 0, photo: null, caption: false, closed: false, post: null, sends: [], ready: null, wrong: [], log: [],
});

const say = (s, text, kind = '') => s.log.push({ text, kind });

const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

const left = (send) => SEND[send.photo] - send.sent;

const start = (s, photo) => {
  s.sends.push({ photo, from: s.t, sent: 0, end: null, state: 'sending', upright: s.upright });
  say(s, `Upload of the ${photo} starts at ${s.t} s`);
  return s.sends.length - 1;
};

function pass(s, seconds) {
  for (const send of s.sends.filter((x) => x.state === 'sending').sort((a, b) => left(a) - left(b))) {
    if (left(send) > seconds) {
      send.sent += seconds;
      continue;
    }
    send.end = s.t + left(send);
    Object.assign(send, { sent: SEND[send.photo], state: 'arrived' });
    if (!s.match || send.photo === s.photo) s.ready = s.sends.indexOf(send);
    say(s, `The ${send.photo} reaches the server at ${send.end} s`, 'ok');
  }
  s.t += seconds;
}

const drop = (s, send) => {
  if (send.state === 'sending') send.end = s.t;
  send.state = send.state === 'arrived' ? 'deleted' : 'stopped';
  say(s, `The app ${send.state === 'deleted' ? 'deletes' : 'stops sending'} the ${send.photo}`, 'ok');
};

const live = (send) => send.state === 'sending' || send.state === 'arrived';
const open = (s) => !!s.photo && !s.post && !s.closed;
const finish = (s) => pass(s, Math.max(0, ...s.sends.filter((x) => x.state === 'sending').map(left)));

const ACTIONS = {
  pick(s) {
    if (s.photo || s.closed) return;
    s.photo = 'loaf';
    say(s, 'Devi picks the loaf photo');
    if (s.early) start(s, 'loaf');
  },
  write(s) {
    if (!open(s)) return;
    s.caption = true;
    say(s, `She spends ${WRITING} seconds on the caption`);
    pass(s, WRITING);
  },
  swap(s) {
    if (!open(s) || s.photo !== 'loaf') return;
    s.photo = 'slice';
    say(s, 'She swaps to the slice photo');
    if (s.match) s.ready = null;
    if (s.tidy) s.sends.filter(live).forEach((send) => drop(s, send));
    if (s.early) start(s, 'slice');
  },
  tunnel(s) {
    if (s.post || s.closed) return;
    const moving = s.sends.filter((x) => x.state === 'sending');
    if (!moving.length) return say(s, 'The signal drops in a tunnel and returns. Nothing was being sent');
    for (const send of moving) {
      if (s.retry) {
        send.sent = 0;
        say(s, `The signal drops and returns. The app sends the ${send.photo} again`, 'ok');
      } else {
        Object.assign(send, { state: 'lost', end: s.t });
        say(s, `The signal drops. The upload of the ${send.photo} fails, and nothing tries again`);
      }
    }
  },
  share(s) {
    if (!open(s)) return;
    const wrote = s.t > 0;
    s.caption = true;
    say(s, 'She presses Share');
    let i = s.match ? null : s.ready;
    i ??= s.sends.findLastIndex((x) => x.photo === s.photo);
    if (i < 0) i = start(s, s.photo);
    const send = s.sends[i];
    if (send.state === 'lost') {
      s.caption = false;
      s.photo = null;
      s.closed = true;
      return fail(s, 'lost', 'The app says posting failed, and her caption is gone');
    }
    const wait = send.state === 'sending' ? left(send) : 0;
    pass(s, wait);
    s.t += 1;
    s.post = { photo: send.photo, at: s.t, wait: wait + 1, upright: send.upright };
    say(s, `Posted after a ${wait + 1} second wait`, 'ok');
    if (!s.early && wrote && wait > 3) fail(s, 'slow', `She watched a spinner for ${wait + 1} seconds`);
    if (send.photo !== s.photo) fail(s, 'wrong', send.state === 'deleted' ? 'The post points at a photo that was deleted' : `The post shows the ${send.photo}, not the ${s.photo}`);
    if (!send.upright) fail(s, 'sideways', 'Her followers see the photo lying on its side');
    finish(s);
    const extra = send.photo === s.photo && s.sends.find((x) => x !== send && live(x));
    if (extra) fail(s, 'orphan', `The ${extra.photo} she swapped out is still on the server`);
  },
  close(s) {
    if (!open(s)) return;
    s.closed = true;
    say(s, 'She closes the post without sharing');
    const sent = s.sends.filter(live);
    if (!sent.length) return say(s, 'Nothing is on the server', 'ok');
    if (s.tidy) {
      for (const send of sent) drop(s, send);
      return;
    }
    finish(s);
    fail(s, 'orphan', 'She threw the post away, and the photo went up anyway');
  },
};

const APPLY_AT_ONCE = {
  early(s) {
    if (!s.sends.some((x) => x.photo === s.photo)) start(s, s.photo);
  },
  retry(s) {
    const send = s.sends.findLast((x) => x.photo === s.photo && x.state === 'lost');
    if (!send) return;
    Object.assign(send, { state: 'sending', sent: 0, end: null });
    say(s, `The app sends the ${send.photo} again`, 'ok');
  },
};

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  const { early, tidy, match, retry, upright } = state;
  if (verb === 'restart') return fresh({ early, tidy, match, retry, upright });
  const s = structuredClone(state);
  if (arg && verb in { early, tidy, match, retry, upright }) {
    s[verb] = arg === 'on';
    if (s[verb] && open(s)) APPLY_AT_ONCE[verb]?.(s);
  } else ACTIONS[verb]?.(s);
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());

export const onServer = (s) => [...new Set(s.sends.filter((x) => x.state === 'arrived').map((x) => x.photo))];

export const summary = (s) => ({ posted: s.post?.photo ?? null, wait: s.post?.wait ?? null, server: onServer(s), wrong: s.wrong });
