export const load = (code) => new Function(`${code}\nreturn createHome;`)();

const POPULAR = ['Ash', 'Bay', 'Cove', 'Dune', 'Elm', 'Fen', 'Glen', 'Heath', 'Isle', 'Jetty', 'Knoll', 'Lake'];
const LISTS = [['Ash', 'Ash', 'Kestrel', 'Lantern', 'Meadow'], ['Ash', 'Kestrel', 'Nettle', 'Orchard', 'Pebble'], ['Nettle', 'Ash', 'Quarry', 'Reed', 'Sable']];

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

// A stand-in page: rows answer when the check says, and the clock moves by hand.
function world(create) {
  let now = 0;
  let timers = [];
  const answers = LISTS.map(() => {
    const answer = {};
    answer.promise = new Promise((yes, no) => Object.assign(answer, { yes, no }));
    return answer;
  });
  const w = { calls: [], shows: [] };
  const home = create({
    size: 3,
    popular: [...POPULAR],
    rows: answers.map((answer, i) => ({ name: `Row ${i}`, load: () => answer.promise })),
    hold: (slot) => w.calls.push(`hold ${slot}`),
    show: (slot, name, titles) => {
      w.calls.push(`show ${slot}`);
      w.shows.push({ slot, name, titles: [...titles] });
    },
    later: (fn, ms) => timers.push({ at: now + ms, fn }),
  });
  w.open = async () => {
    Promise.resolve(home.open()).catch(() => {});
    await settle();
  };
  w.give = async (i, list = LISTS[i]) => {
    answers[i].yes([...list]);
    await settle();
  };
  w.fail = async (i) => {
    answers[i].promise.catch(() => {});
    answers[i].no(new Error('row service is down'));
    await settle();
  };
  w.pass = async (ms) => {
    const end = now + ms;
    for (;;) {
      timers.sort((a, b) => a.at - b.at);
      if (!timers.length || timers[0].at > end) break;
      const next = timers.shift();
      now = next.at;
      next.fn();
      await settle();
    }
    now = end;
  };
  w.row = (slot) => w.shows.find((s) => s.slot === slot)?.titles.join();
  w.titles = () => w.shows.flatMap((s) => s.titles);
  return w;
}

const unique = (list) => new Set(list).size === list.length;

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!(await body(() => world(create)));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('No title appears twice, and a row takes its next best instead', async (make) => {
    const w = make();
    await w.open();
    for (const i of [0, 1, 2]) await w.give(i);
    const right = () => w.row(0) === 'Ash,Kestrel,Lantern' && w.row(1) === 'Nettle,Orchard,Pebble' && w.row(2) === 'Quarry,Reed,Sable';
    if (!right()) return false;
    w.shows.length = 0;
    await w.open();
    return right();
  }),
  check('A row with nothing to say shows popular titles, not an empty heading', async (make) => {
    const w = make();
    await w.open();
    await w.give(2);
    await w.give(0, []);
    await w.give(1, []);
    return w.shows.length === 3 && w.shows.every((s) => s.titles.length === 3) && unique(w.titles())
      && w.shows.filter((s) => s.slot !== 2).every((s) => s.name !== `Row ${s.slot}` && s.titles.every((t) => POPULAR.includes(t)));
  }),
  check('A slow row does not hold back the others', async (make) => {
    const w = make();
    await w.open();
    await w.give(0);
    if (w.row(0) !== 'Ash,Kestrel,Lantern') return false;
    await w.give(2);
    if (w.row(2) !== 'Nettle,Quarry,Reed') return false;
    await w.give(1);
    if (!w.row(1)?.startsWith('Orchard,Pebble') || !unique(w.titles())) return false;
    const stuck = make();
    await stuck.open();
    await stuck.give(2);
    if (stuck.row(2) !== 'Nettle,Ash,Quarry') return false;
    await stuck.give(1);
    return stuck.row(1) === 'Kestrel,Orchard,Pebble';
  }),
  check('Every row has its place held before anything is drawn', async (make) => {
    const w = make();
    await w.open();
    await w.give(2);
    for (const i of [0, 1]) await w.give(i);
    const firstShow = w.calls.findIndex((c) => c.startsWith('show'));
    return w.calls.slice(0, firstShow).sort().join() === 'hold 0,hold 1,hold 2' && w.shows.map((s) => s.slot).sort().join() === '0,1,2';
  }),
  check('A row that fails or takes over 2 seconds gets popular titles', async (make) => {
    const w = make();
    await w.open();
    await w.fail(0);
    await w.pass(1900);
    await w.give(1);
    await w.pass(200);
    if (w.shows.length !== 3 || !['Kestrel,Nettle,Orchard', 'Ash,Kestrel,Nettle'].includes(w.row(1))) return false;
    if (!w.shows.every((s) => s.titles.length === 3) || !unique(w.titles())) return false;
    const silent = make();
    await silent.open();
    await silent.pass(2100);
    return silent.shows.length === 3;
  }),
  check('A row is drawn once and never changes under the viewer', async (make) => {
    const w = make();
    await w.open();
    await w.give(0);
    await w.give(2);
    await w.pass(3000);
    await w.give(1);
    await w.pass(3000);
    const heldAgain = [0, 1, 2].some((i) => w.calls.lastIndexOf(`hold ${i}`) > w.calls.indexOf(`show ${i}`));
    return w.shows.map((s) => s.slot).sort().join() === '0,1,2' && !heldAgain;
  }),
];
