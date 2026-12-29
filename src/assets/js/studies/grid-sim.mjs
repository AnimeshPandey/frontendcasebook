export const COST = { low: 150, mid: 500, high: 1500, voice: 40 };
const SIZE = { high: '720p', mid: '360p', low: '180p' };
const UP = { off: 'low', low: 'mid', mid: 'high' };
const RANK = ['off', 'low', 'mid', 'high'];
const NAMES = ['Ade', 'Ben', 'Cai', 'Dee', 'Eli', 'Fay', 'Gus', 'Ira', 'Jo', 'Kit', 'Lu', 'Mo', 'Ned', 'Oz', 'Pia'];
const PAGE = 8;

const price = (layer) => (layer === 'off' ? 0 : COST[layer]);
const fresh = (keep = {}) => ({ tile: false, page: false, speaker: false, sound: false, ...keep, join: false, weak: false, worse: false, log: [] });

export const linkOf = (s) => (s.worse ? 600 : s.weak ? 2000 : 8000);

export function call(s) {
  const names = NAMES.slice(0, s.join ? 15 : 3);
  const shown = s.page ? names.slice(0, PAGE) : names;
  const each = shown.length <= 4 ? 'mid' : 'low';
  const people = names.map((name, i) => {
    const speaking = i === 0;
    const visible = shown.includes(name);
    const size = s.speaker ? (speaking ? 'high' : 'low') : each;
    return { name, speaking, visible, size, layer: visible ? (s.tile ? size : 'high') : 'off' };
  });
  const link = linkOf(s);
  if (s.sound) share(people, link);
  const need = people.reduce((sum, p) => sum + price(p.layer), COST.voice);
  return { people, link, need, frozen: need > link };
}

// Voices first, then a picture for each face on screen, then sharper ones.
function share(people, link) {
  const wanted = new Map(people.map((p) => [p, p.layer]));
  let left = link - COST.voice;
  const raise = (p) => {
    const next = UP[p.layer];
    if (!next || RANK.indexOf(next) > RANK.indexOf(wanted.get(p)) || price(next) - price(p.layer) > left) return;
    left -= price(next) - price(p.layer);
    p.layer = next;
  };
  for (const p of people) p.layer = 'off';
  people.forEach(raise);
  for (const p of [...people.filter((x) => x.speaking), ...people]) {
    raise(p);
    raise(p);
  }
}

export const label = (p, frozen) => (!p.visible ? 'Not sent' : p.layer === 'off' ? 'Video paused' : frozen ? 'Frozen' : SIZE[p.layer]);

export function summary(s) {
  const { people, need, frozen } = call(s);
  return { need, videos: people.filter((p) => p.layer !== 'off').length, frozen };
}

function say(s, text) {
  const { need, link, frozen } = call(s);
  s.log.push({ text, kind: 'note' });
  if (frozen) s.log.push({ text: `${need} kbps wanted on a ${link} kbps link. Pictures freeze and voices break up`, kind: 'bad' });
  else s.log.push({ text: `${need} kbps on a ${link} kbps link. Everyone can be heard`, kind: 'ok' });
}

const SAID = {
  join: '12 more people joined',
  weak: 'Hana’s Wi-Fi got weak',
  worse: 'Hana walked into the kitchen',
  tile: ['Each face is asked for at the size of its tile', 'Every face is asked for at full size'],
  page: ['Only the tiles on screen are asked for', 'Every face is asked for, on screen or not'],
  speaker: ['The person talking gets the big tile', 'All tiles are the same size'],
  sound: ['Voices get room first', 'Pictures and voices share the link'],
};

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return fresh();
  if (verb === 'restart') {
    const { tile, page, speaker, sound } = state;
    return fresh({ tile, page, speaker, sound });
  }
  const s = { ...state, log: [...state.log] };
  if (arg) {
    s[verb] = arg === 'on';
    say(s, SAID[verb][arg === 'on' ? 0 : 1]);
  } else if (SAID[verb] && !s[verb] && !(verb === 'weak' && s.worse)) {
    s[verb] = true;
    say(s, SAID[verb]);
  }
  return s;
}

export const run = (actions) => actions.reduce(apply, fresh());
