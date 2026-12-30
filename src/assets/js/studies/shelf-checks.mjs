export const load = (code) => new Function(`${code}\nreturn createShelf;`)();

// Data is a string, so its length is its size in bytes.
const world = (free = 100) => {
  const disk = {};
  const w = { disk, free, time: 0, refuse: false };
  w.env = {
    saved: (id) => (disk[id] ?? '').length,
    append: (id, data) => {
      if (w.refuse) throw new Error('QuotaExceededError');
      disk[id] = (disk[id] ?? '') + data;
    },
    room: () => w.free,
    now: () => w.time,
  };
  return w;
};

const film = { size: 10, expires: 1000 };

const check = (name, body) => ({
  name,
  passes(createShelf) {
    try {
      return body(createShelf);
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Ready only when every byte is on the device', (create) => {
    const w = world();
    const shelf = create(w.env);
    const unknown = shelf.status('a') === 'unknown' && shelf.next('a') === null;
    const added = shelf.add('a', film) === 'loading';
    const part = shelf.receive('a', 0, '123456789') === 'loading';
    const last = shelf.receive('a', 9, '0') === 'ready';
    return unknown && added && part && last && shelf.status('a') === 'ready' && shelf.next('a') === null;
  }),
  check('After a break it carries on, and saves no byte twice', (create) => {
    const w = world();
    const shelf = create(w.env);
    shelf.add('a', film);
    shelf.receive('a', 0, '1234');
    shelf.receive('a', 0, '1234');
    shelf.receive('a', 6, '78');
    const kept = w.disk.a === '1234' && shelf.next('a') === 4;
    w.disk.a = '123456';
    const again = create(w.env);
    again.add('a', film);
    return kept && again.next('a') === 6;
  }),
  check('No room is said before starting, counting only what is missing', (create) => {
    const w = world(5);
    const shelf = create(w.env);
    const refused = shelf.add('a', film) === 'no room' && shelf.status('a') === 'unknown';
    w.disk.b = '123456';
    const fits = create(world(10).env).add('c', film) === 'loading';
    return refused && fits && shelf.add('b', film) === 'loading';
  }),
  check('A refused write is reported, and a later one can succeed', (create) => {
    const w = world();
    const shelf = create(w.env);
    shelf.add('a', film);
    shelf.receive('a', 0, '12345');
    w.refuse = true;
    const told = shelf.receive('a', 5, '67890') === 'no room' && shelf.status('a') === 'no room' && shelf.next('a') === 5;
    w.refuse = false;
    return told && shelf.receive('a', 5, '67') === 'loading' && shelf.receive('a', 7, '890') === 'ready';
  }),
  check('A file the browser removed is not ready', (create) => {
    const w = world();
    const shelf = create(w.env);
    shelf.add('a', film);
    shelf.receive('a', 0, '1234567890');
    delete w.disk.a;
    return shelf.status('a') === 'loading' && shelf.next('a') === 0;
  }),
  check('An ended licence is said, and renewing needs no download', (create) => {
    const w = world();
    const shelf = create(w.env);
    shelf.add('a', film);
    shelf.receive('a', 0, '1234567890');
    w.time = 999;
    const before = shelf.status('a') === 'ready';
    w.time = 1000;
    const ended = shelf.status('a') === 'expired' && shelf.next('a') === null;
    shelf.renew('a', 5000);
    const renewed = shelf.status('a') === 'ready' && w.disk.a === '1234567890';
    w.time = 5000;
    return before && ended && renewed && shelf.status('a') === 'expired';
  }),
];
