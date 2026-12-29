export const load = (code) => new Function(`${code}\nreturn chooseLayers;`)();

const COST = { low: 150, mid: 500, high: 1500, voice: 40 };
const RANK = ['off', 'low', 'mid', 'high'];

const person = (id, tile = 'mid', extra = {}) => ({ id, speaking: false, visible: true, tile, ...extra });
const talker = (id, tile = 'high') => person(id, tile, { speaking: true });
const hidden = (id) => person(id, 'low', { visible: false });

function choose(code, link, people, cost = COST) {
  const got = code({ link, cost: { ...cost }, people: people.map((p) => ({ ...p })) });
  return people.every((p) => RANK.includes(got[p.id])) ? got : null;
}

const spend = (got, people) => people.reduce((sum, p) => sum + (COST[got[p.id]] ?? 0), COST.voice);
const layersOf = (got, people) => people.map((p) => got[p.id]).join();

const check = (name, body) => ({
  name,
  async passes(code) {
    try {
      return !!body((link, people, cost) => choose(code, link, people, cost));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Nobody off screen is sent', (pick) => {
    const people = [person('a'), hidden('b'), person('c'), hidden('d')];
    const got = pick(9000, people);
    return got.a !== 'off' && got.c !== 'off' && got.b === 'off' && got.d === 'off';
  }),
  check('No picture is sharper than its tile', (pick) => {
    const people = [person('a', 'low'), person('b', 'mid'), talker('c'), person('d', 'low')];
    const got = pick(20000, people);
    return people.every((p) => RANK.indexOf(got[p.id]) <= RANK.indexOf(p.tile));
  }),
  check('It all fits the link, with room kept for the voices', (pick) => {
    const people = [person('a'), person('b'), talker('c'), person('d', 'low'), person('e', 'low')];
    return [0, 180, 190, 340, 640, 800, 1500, 2000, 2440].every((link) => {
      const got = pick(link, people);
      return got && spend(got, people) <= Math.max(link, COST.voice);
    });
  }),
  check('Everyone on screen gets a picture before anyone gets a sharper one', (pick) => {
    const people = [talker('a'), person('b'), person('c'), person('d'), person('e')];
    const tight = pick(800, people);
    if (people.some((p) => tight[p.id] === 'off')) return false;
    const small = pick(500, people);
    const on = people.filter((p) => small[p.id] !== 'off');
    return on.length === 3 && on.every((p) => small[p.id] === 'low');
  }),
  check('The person talking is served first and gets the sharpest picture', (pick) => {
    const people = [person('a'), person('b'), talker('c'), person('d')];
    const one = pick(190, people);
    if (layersOf(one, people) !== 'off,off,low,off') return false;
    const some = pick(1000, people);
    if (layersOf(some, people) !== 'low,low,mid,low') return false;
    const more = pick(2000, people);
    if (more.c !== 'high' || ![more.a, more.b, more.d].every((layer) => layer === 'low')) return false;
    const pair = [person('a'), talker('b', 'mid')];
    return layersOf(pick(700, pair), pair) === 'low,mid';
  }),
  check('The link is used up to the size of each tile, at whatever the prices are', (pick) => {
    const people = [person('a'), person('b', 'low'), talker('c'), { ...hidden('x'), tile: 'high' }];
    if (layersOf(pick(9000, people), people) !== 'mid,low,high,off') return false;
    const wasted = [600, 1300, 2000].some((link) => {
      const got = pick(link, people);
      const spare = link - spend(got, people);
      return people.some((p) => {
        const next = RANK[RANK.indexOf(got[p.id]) + 1];
        return p.visible && next && RANK.indexOf(next) <= RANK.indexOf(p.tile) && COST[next] - (COST[got[p.id]] ?? 0) <= spare;
      });
    });
    if (wasted) return false;
    const dear = pick(700, people, { low: 300, mid: 1000, high: 3000, voice: 80 });
    return layersOf(dear, people) === 'low,off,low,off';
  }),
];
